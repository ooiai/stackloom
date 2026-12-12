use super::*;
use domain_system::SystemSnapshot;
use neocrates::{rediscache::RedisConfig, uuid::Uuid};

fn identity(run: &str) -> NodeIdentity {
    NodeIdentity {
        node_id: "node-a".into(),
        instance_id: "backend-1".into(),
        run_id: run.into(),
        scope: CollectionScope::Application,
    }
}

#[test]
fn monitor_member_identity_is_bounded_and_round_trips() {
    for value in [
        "",
        "app:a:b",
        "app:a:b:c:extra",
        "host:../a:b:c",
        "unknown:a:b:c",
    ] {
        assert!(parse_member(value).is_none());
    }
    let id = member_id(&identity("boot-1"));
    assert_eq!(member_id(&parse_member(&id).unwrap()), id);
}

#[test]
fn monitor_heartbeat_and_duplicate_identity_are_separate() {
    let now = 100_000;
    let mut nodes: Vec<_> = ["boot-1", "boot-2"]
        .into_iter()
        .map(|run| ClusterNode {
            id: member_id(&identity(run)),
            identity: identity(run),
            last_seen_ms: now,
            online: false,
            conflict: false,
        })
        .collect();
    assert_eq!(refresh_status(&mut nodes, now), (2, 2));
    assert!(nodes.iter().all(|n| n.online && n.conflict));
    nodes[0].last_seen_ms = now - MONITOR_OFFLINE_MS;
    assert_eq!(refresh_status(&mut nodes, now), (1, 0));
    assert!(!nodes[0].online);
    assert!(nodes[1].online && !nodes[1].conflict);
    nodes[1].last_seen_ms = now + 1; // A backwards Redis clock must not make future samples fresh.
    assert_eq!(refresh_status(&mut nodes, now), (0, 0));
    assert!(!nodes[1].online);
}

#[tokio::test]
#[ignore = "requires isolated STACKLOOM_TEST_REDIS_URL; writes only unique expiring monitor keys"]
async fn monitor_redis_lifecycle_isolation_capacity_and_failure() {
    let pool = Arc::new(
        RedisPool::new(RedisConfig {
            url: std::env::var("STACKLOOM_TEST_REDIS_URL").expect("isolated Redis URL"),
            max_size: 2,
            min_idle: Some(1),
            connection_timeout: Duration::from_secs(2),
            idle_timeout: None,
            max_lifetime: None,
        })
        .await
        .unwrap(),
    );
    let prefix = format!("stackloom:test:monitor:{}", Uuid::new_v4());
    let config = ClusterMonitorConfig {
        environment: "test".into(),
        cluster: "one".into(),
        node_id: "node-a".into(),
        instance_id: "backend-1".into(),
    };
    let store = RedisClusterMonitor::new(pool.clone(), &prefix, Some(config.clone()));
    let mut sample = NodeSnapshot {
        schema_version: 1,
        identity: identity("boot-1"),
        sample_age_ms: 0,
        snapshot: SystemSnapshot {
            source_id: "boot-1".into(),
            sampled_at_ms: 1,
            cpu_usage: 12.0,
            ..Default::default()
        },
        redis_pool: None,
    };
    let query = |id: Option<String>| ClusterQuery {
        selected_id: id,
        offset: 0,
        limit: 20,
    };
    let first_id = member_id(&sample.identity);
    let (a, b) = tokio::join!(store.publish(&sample), store.publish(&sample));
    a.unwrap();
    b.unwrap();
    let first = store.read(query(Some(first_id.clone()))).await.unwrap();
    assert!(first.available && first.sample_fresh);
    assert_eq!(first.total, 1);
    assert_eq!(first.sample.unwrap().snapshot.cpu_usage, 12.0);

    let other = RedisClusterMonitor::new(
        pool.clone(),
        &prefix,
        Some(ClusterMonitorConfig {
            cluster: "two".into(),
            ..config.clone()
        }),
    );
    assert_eq!(other.read(query(None)).await.unwrap().total, 0);
    let disabled = RedisClusterMonitor::new(pool.clone(), &prefix, None);
    assert!(!disabled.read(query(None)).await.unwrap().configured);
    assert!(
        store
            .read(query(Some("../../auth:key".into())))
            .await
            .is_err()
    );

    sample.sample_age_ms = MONITOR_OFFLINE_MS;
    store.publish(&sample).await.unwrap();
    let stale = store.read(query(Some(first_id.clone()))).await.unwrap();
    assert!(stale.selected.unwrap().online && !stale.sample_fresh);

    let mut next = sample.clone();
    next.identity.run_id = "boot-2".into();
    next.snapshot.source_id = "boot-2".into();
    next.snapshot.cpu_usage = 77.0;
    next.sample_age_ms = 0;
    store.publish(&next).await.unwrap();
    store.publish(&sample).await.unwrap(); // A delayed old reporter cannot overwrite the new run.
    *store.directory.lock().await = None;
    let second_id = member_id(&next.identity);
    let second_page = || ClusterQuery {
        selected_id: Some(second_id.clone()),
        offset: 1,
        limit: 1,
    };
    let conflict = store.read(second_page()).await.unwrap();
    assert_eq!(conflict.nodes.len(), 1);
    assert_eq!(
        (
            conflict.online_count,
            conflict.offline_count,
            conflict.conflict_count
        ),
        (2, 0, 2)
    );
    assert_eq!(conflict.sample.unwrap().snapshot.cpu_usage, 77.0);
    assert!(conflict.selected.unwrap().conflict && !conflict.sample_fresh);

    let mut conn = pool.get_connection().await.unwrap();
    let snapshot_ttl: i64 = redis::cmd("TTL")
        .arg(store.snapshot_key(&first_id))
        .query_async(&mut *conn)
        .await
        .unwrap();
    let directory_ttl: i64 = redis::cmd("TTL")
        .arg(store.directory_key())
        .query_async(&mut *conn)
        .await
        .unwrap();
    assert!((1..=MONITOR_SNAPSHOT_TTL_SECS as i64).contains(&snapshot_ttl));
    assert!(directory_ttl > snapshot_ttl && directory_ttl <= MONITOR_DIRECTORY_TTL_SECS as i64);
    let _: () = redis::cmd("DEL")
        .arg(store.snapshot_key(&first_id))
        .query_async(&mut *conn)
        .await
        .unwrap();
    let expired = store.read(query(Some(first_id.clone()))).await.unwrap();
    assert!(expired.selected.is_some() && expired.sample.is_none());
    let old = first.observed_at_ms - MONITOR_OFFLINE_MS - 1;
    let _: () = redis::cmd("ZADD")
        .arg(store.directory_key())
        .arg(old)
        .arg(&first_id)
        .query_async(&mut *conn)
        .await
        .unwrap();
    *store.directory.lock().await = None;
    let recovered = store.read(second_page()).await.unwrap();
    assert_eq!(recovered.nodes.len(), 1);
    assert!(recovered.nodes[0].online);
    assert_eq!(
        (
            recovered.online_count,
            recovered.offline_count,
            recovered.conflict_count
        ),
        (1, 1, 0)
    );
    assert!(recovered.sample_fresh && !recovered.selected.unwrap().conflict);
    assert_eq!(recovered.total, 2); // Offline identity is retained after snapshot expiry.

    // Full directories reject new members rather than evicting live identities silently.
    for n in 2..MONITOR_MAX_MEMBERS {
        let _: () = redis::cmd("ZADD")
            .arg(store.directory_key())
            .arg(first.observed_at_ms)
            .arg(format!("app:node-a:replica-{n}:boot"))
            .query_async(&mut *conn)
            .await
            .unwrap();
    }
    let mut overflow = next.clone();
    overflow.identity.run_id = "overflow".into();
    overflow.snapshot.source_id = "overflow".into();
    assert!(store.publish(&overflow).await.is_err());
    store.publish(&next).await.unwrap(); // Existing members can still refresh at capacity.
    *store.directory.lock().await = None;
    let full = store.read(query(None)).await.unwrap();
    assert!(full.capacity_reached && full.total == MONITOR_MAX_MEMBERS && full.nodes.len() == 20);

    // Cleanup cost is bounded to 16 expired entries per publication.
    for n in 2..22 {
        let _: () = redis::cmd("ZADD")
            .arg(store.directory_key())
            .arg(1)
            .arg(format!("app:node-a:replica-{n}:boot"))
            .query_async(&mut *conn)
            .await
            .unwrap();
    }
    store.publish(&next).await.unwrap();
    let remaining: usize = redis::cmd("ZCOUNT")
        .arg(store.directory_key())
        .arg(0)
        .arg(1)
        .query_async(&mut *conn)
        .await
        .unwrap();
    assert_eq!(remaining, 4);

    // Redis-pool contention observes the same total deadline, then recovers.
    let held = pool.get_connection().await.unwrap();
    *store.directory.lock().await = None;
    let started = Instant::now();
    assert!(!store.read(query(None)).await.unwrap().available);
    assert!(started.elapsed() < Duration::from_secs(2));
    drop(held);
    assert!(store.read(query(None)).await.unwrap().available);

    let _: () = redis::cmd("DEL")
        .arg(store.directory_key())
        .query_async(&mut *conn)
        .await
        .unwrap();
    let _: () = redis::cmd("SET")
        .arg(store.directory_key())
        .arg("wrong-type")
        .arg("EX")
        .arg(60)
        .query_async(&mut *conn)
        .await
        .unwrap();
    assert!(store.publish(&next).await.is_err());
    *store.directory.lock().await = None;
    assert!(!store.read(query(None)).await.unwrap().available);
    let _: () = redis::cmd("DEL")
        .arg(store.directory_key())
        .arg(store.snapshot_key(&first_id))
        .arg(store.snapshot_key(&second_id))
        .query_async(&mut *conn)
        .await
        .unwrap();
}
