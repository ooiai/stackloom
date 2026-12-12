use std::{
    collections::HashMap,
    sync::Arc,
    time::{Duration, Instant},
};

use common::{
    config::cluster_monitor::{ClusterMonitorConfig, valid_identifier},
    core::constants::*,
};
use domain_system::monitor::cluster::{
    ClusterMetrics, ClusterMonitorService, ClusterNode, ClusterQuery, CollectionScope,
    NodeIdentity, NodeSnapshot,
};
use neocrates::{
    async_trait::async_trait,
    redis,
    rediscache::RedisPool,
    response::error::{AppError, AppResult},
    tokio::{self, sync::Mutex},
};

// All keys belong to one monitor namespace. Cleanup is bounded even after downtime.
const PUBLISH: &str = r#"
local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)
local kind = redis.call('TYPE', KEYS[1]).ok
if kind ~= 'none' and kind ~= 'zset' then return redis.error_reply('invalid monitor directory') end
local old = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', now - ARGV[4] * 1000, 'LIMIT', 0, 16)
if #old > 0 then redis.call('ZREM', KEYS[1], unpack(old)) end
if not redis.call('ZSCORE', KEYS[1], ARGV[1]) and redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[5]) then return 0 end
redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3])
redis.call('ZADD', KEYS[1], now, ARGV[1])
redis.call('EXPIRE', KEYS[1], ARGV[4])
return 1
"#;

const DIRECTORY: &str = r#"
local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)
local rows = redis.call('ZRANGEBYSCORE', KEYS[1], now - ARGV[1] * 1000, '+inf', 'WITHSCORES', 'LIMIT', 0, ARGV[2])
local result = {tostring(now)}
for _, value in ipairs(rows) do table.insert(result, value) end
return result
"#;

const SNAPSHOT: &str = r#"
if redis.call('STRLEN', KEYS[1]) > tonumber(ARGV[1]) then return redis.error_reply('monitor snapshot too large') end
return redis.call('GET', KEYS[1])
"#;

#[derive(Clone)]
struct Directory {
    fetched: Instant,
    now_ms: u64,
    nodes: Vec<ClusterNode>,
}

/// Read/write only monitoring keys. No SQL, INFO, process scans or remote HTTP.
pub struct RedisClusterMonitor {
    pool: Arc<RedisPool>,
    config: Option<ClusterMonitorConfig>,
    namespace: String,
    directory: Mutex<Option<Directory>>,
}

fn unavailable() -> AppError {
    AppError::data_here("Cluster monitoring storage unavailable".to_owned())
}

pub fn member_id(identity: &NodeIdentity) -> String {
    format!(
        "{}:{}:{}:{}",
        match identity.scope {
            CollectionScope::Application => "app",
            CollectionScope::Host => "host",
        },
        identity.node_id,
        identity.instance_id,
        identity.run_id
    )
}

fn parse_member(value: &str) -> Option<NodeIdentity> {
    let fields: Vec<_> = value.split(':').collect();
    if fields.len() != 4 || !fields[1..].iter().all(|id| valid_identifier(id)) {
        return None;
    }
    let scope = match fields[0] {
        "app" => CollectionScope::Application,
        "host" => CollectionScope::Host,
        _ => return None,
    };
    Some(NodeIdentity {
        scope,
        node_id: fields[1].into(),
        instance_id: fields[2].into(),
        run_id: fields[3].into(),
    })
}

impl RedisClusterMonitor {
    pub fn new(pool: Arc<RedisPool>, prefix: &str, config: Option<ClusterMonitorConfig>) -> Self {
        let config = config.filter(ClusterMonitorConfig::validate);
        let namespace = config
            .as_ref()
            .map(|c| {
                format!(
                    "{prefix}{CACHE_MONITOR_PREFIX}{}:{}",
                    c.environment, c.cluster
                )
            })
            .unwrap_or_default();
        Self {
            pool,
            config,
            namespace,
            directory: Mutex::new(None),
        }
    }

    pub fn configured(&self) -> bool {
        self.config.is_some()
    }

    fn directory_key(&self) -> String {
        format!("{}:members", self.namespace)
    }
    fn snapshot_key(&self, id: &str) -> String {
        format!("{}:snapshot:{id}", self.namespace)
    }

    pub async fn publish(&self, sample: &NodeSnapshot) -> AppResult<()> {
        let config = self.config.as_ref().ok_or_else(unavailable)?;
        let id = member_id(&sample.identity);
        if parse_member(&id).is_none()
            || sample.identity.node_id != config.node_id
            || sample.identity.instance_id != config.instance_id
            || sample.schema_version != 1
            || sample.snapshot.source_id != sample.identity.run_id
        {
            return Err(AppError::ValidationError("Invalid monitor identity".into()));
        }
        let data = serde_json::to_string(sample).map_err(|_| unavailable())?;
        if data.len() > MONITOR_MAX_PAYLOAD_BYTES {
            return Err(unavailable());
        }
        tokio::time::timeout(Duration::from_millis(MONITOR_IO_TIMEOUT_MS), async {
            let mut conn = self
                .pool
                .get_connection()
                .await
                .map_err(|_| unavailable())?;
            let result: i32 = redis::Script::new(PUBLISH)
                .key(self.directory_key())
                .key(self.snapshot_key(&id))
                .arg(&id)
                .arg(data)
                .arg(MONITOR_SNAPSHOT_TTL_SECS)
                .arg(MONITOR_DIRECTORY_TTL_SECS)
                .arg(MONITOR_MAX_MEMBERS)
                .invoke_async(&mut *conn)
                .await
                .map_err(|_| unavailable())?;
            if result == 1 {
                Ok(())
            } else {
                Err(unavailable())
            }
        })
        .await
        .map_err(|_| unavailable())?
    }

    async fn directory(&self) -> AppResult<Directory> {
        // Deadline includes this lock: concurrent readers cannot accumulate unbounded waits.
        let mut cache = self.directory.lock().await;
        if let Some(value) = cache
            .as_ref()
            .filter(|v| v.fetched.elapsed().as_millis() < MONITOR_DIRECTORY_CACHE_MS as u128)
        {
            return Ok(value.clone());
        }
        let mut conn = self
            .pool
            .get_connection()
            .await
            .map_err(|_| unavailable())?;
        let rows: Vec<String> = redis::Script::new(DIRECTORY)
            .key(self.directory_key())
            .arg(MONITOR_DIRECTORY_TTL_SECS)
            .arg(MONITOR_MAX_MEMBERS + 1)
            .invoke_async(&mut *conn)
            .await
            .map_err(|_| unavailable())?;
        let now_ms = rows
            .first()
            .and_then(|v| v.parse().ok())
            .ok_or_else(unavailable)?;
        if rows.len() % 2 != 1 || rows.len() > 1 + MONITOR_MAX_MEMBERS * 2 {
            return Err(unavailable());
        }
        let mut nodes = Vec::new();
        for pair in rows[1..].chunks_exact(2) {
            nodes.push(ClusterNode {
                id: pair[0].clone(),
                identity: parse_member(&pair[0]).ok_or_else(unavailable)?,
                last_seen_ms: pair[1].parse().map_err(|_| unavailable())?,
                online: false,
                conflict: false,
            });
        }
        nodes.sort_by(|a, b| {
            (&a.identity.node_id, &a.identity.instance_id, &a.id).cmp(&(
                &b.identity.node_id,
                &b.identity.instance_id,
                &b.id,
            ))
        });
        let directory = Directory {
            fetched: Instant::now(),
            now_ms,
            nodes,
        };
        *cache = Some(directory.clone());
        Ok(directory)
    }

    async fn sample(&self, node: &ClusterNode) -> AppResult<Option<NodeSnapshot>> {
        let mut conn = self
            .pool
            .get_connection()
            .await
            .map_err(|_| unavailable())?;
        let data: Option<String> = redis::Script::new(SNAPSHOT)
            .key(self.snapshot_key(&node.id))
            .arg(MONITOR_MAX_PAYLOAD_BYTES)
            .invoke_async(&mut *conn)
            .await
            .map_err(|_| unavailable())?;
        data.map(|data| {
            let sample: NodeSnapshot = serde_json::from_str(&data).map_err(|_| unavailable())?;
            if sample.schema_version != 1
                || member_id(&sample.identity) != node.id
                || sample.snapshot.source_id != sample.identity.run_id
            {
                return Err(unavailable());
            }
            Ok(sample)
        })
        .transpose()
    }

    fn empty(&self) -> ClusterMetrics {
        ClusterMetrics {
            configured: self.configured(),
            available: false,
            environment: self.config.as_ref().map(|c| c.environment.clone()),
            cluster: self.config.as_ref().map(|c| c.cluster.clone()),
            nodes: vec![],
            total: 0,
            online_count: 0,
            offline_count: 0,
            conflict_count: 0,
            capacity_reached: false,
            selected: None,
            sample: None,
            sample_fresh: false,
            observed_at_ms: 0,
        }
    }
}

fn refresh_status(nodes: &mut [ClusterNode], now_ms: u64) -> (usize, usize) {
    let mut counts = HashMap::new();
    let mut online_count = 0;
    for node in nodes.iter_mut() {
        node.online =
            now_ms >= node.last_seen_ms && now_ms - node.last_seen_ms < MONITOR_OFFLINE_MS;
        let logical = match node.identity.scope {
            CollectionScope::Host => format!("host:{}", node.identity.node_id),
            CollectionScope::Application => format!(
                "app:{}:{}",
                node.identity.node_id, node.identity.instance_id
            ),
        };
        if node.online {
            online_count += 1;
            *counts.entry(logical).or_insert(0) += 1;
        }
    }
    let mut conflict_count = 0;
    for node in nodes {
        let logical = match node.identity.scope {
            CollectionScope::Host => format!("host:{}", node.identity.node_id),
            CollectionScope::Application => format!(
                "app:{}:{}",
                node.identity.node_id, node.identity.instance_id
            ),
        };
        node.conflict = node.online && counts.get(&logical).is_some_and(|n| *n > 1);
        conflict_count += usize::from(node.conflict);
    }
    (online_count, conflict_count)
}

#[async_trait]
impl ClusterMonitorService for RedisClusterMonitor {
    async fn read(&self, query: ClusterQuery) -> AppResult<ClusterMetrics> {
        if query.limit == 0
            || query.limit > MONITOR_PAGE_SIZE
            || query.offset > MONITOR_MAX_MEMBERS
            || query
                .selected_id
                .as_ref()
                .is_some_and(|id| parse_member(id).is_none())
        {
            return Err(AppError::ValidationError(
                "Invalid monitor selection or page".into(),
            ));
        }
        let mut result = self.empty();
        if !self.configured() {
            return Ok(result);
        }
        let read = tokio::time::timeout(Duration::from_millis(MONITOR_IO_TIMEOUT_MS), async {
            let mut directory = self.directory().await?;
            let now_ms = directory
                .now_ms
                .saturating_add(directory.fetched.elapsed().as_millis() as u64);
            let counts = refresh_status(&mut directory.nodes, now_ms);
            let selected = query
                .selected_id
                .as_ref()
                .and_then(|id| directory.nodes.iter().find(|n| &n.id == id))
                .cloned();
            let sample = match &selected {
                Some(node) => self.sample(node).await?,
                None => None,
            };
            Ok::<_, AppError>((directory.nodes, now_ms, counts, selected, sample))
        })
        .await;
        // The frontend distinguishes unavailable storage from an empty, healthy directory.
        if let Ok(Ok((nodes, now_ms, (online_count, conflict_count), selected, sample))) = read {
            result.available = true;
            result.observed_at_ms = now_ms;
            result.total = nodes.len();
            result.online_count = online_count;
            result.offline_count = result.total - online_count;
            result.conflict_count = conflict_count;
            result.capacity_reached = nodes.len() >= MONITOR_MAX_MEMBERS;
            result.nodes = nodes
                .into_iter()
                .skip(query.offset)
                .take(query.limit)
                .collect();
            result.sample_fresh =
                selected
                    .as_ref()
                    .zip(sample.as_ref())
                    .is_some_and(|(node, sample)| {
                        node.online
                            && !node.conflict
                            && sample.snapshot.sampled_at_ms > 0
                            && sample
                                .sample_age_ms
                                .saturating_add(now_ms.saturating_sub(node.last_seen_ms))
                                < MONITOR_OFFLINE_MS
                    });
            result.selected = selected;
            result.sample = sample;
        }
        Ok(result)
    }
}

#[cfg(test)]
mod tests;
