#[cfg(test)]
mod tests;

use common::config::env_config::EnvConfig;
use meridian_client::{Bootstrap, Enrollment, Scope, managed::Profile};
use neocrates::{tracing, url::Url};
use std::path::Path;

pub(super) fn config() -> &'static meridian_client::Meridian<EnvConfig> {
    meridian_client::application!(EnvConfig, EnvConfig::validate)
}

// Display metadata never selects a binding. Only static profiles name an instance.
#[derive(serde::Deserialize)]
struct Identity {
    deployment: String,
    scope: Scope,
    instance: Option<String>,
    names: Scope,
}

fn binding_names(client: &Bootstrap, identity: Identity, instance: Option<&str>) -> Option<Scope> {
    let names = identity.names;
    let valid = [
        &names.project,
        &names.environment,
        &names.application,
        &names.cluster,
    ]
    .iter()
    .all(|s| {
        s.len() <= 63
            && s.as_bytes().first().is_some_and(u8::is_ascii_lowercase)
            && s.bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
    });
    (valid
        && identity.scope == client.scope
        && identity.deployment == client.deployment
        && identity.instance.as_deref() == instance)
        .then_some(names)
}

fn read_binding(
    path: &Path,
    read: impl Fn(&Path) -> Option<Vec<u8>>,
) -> Option<(Bootstrap, Option<Scope>)> {
    let mut doc: serde_json::Value = serde_json::from_slice(&read(path)?).ok()?;
    if let Some(enrollment) = doc.get_mut("enrollment") {
        // The pinned SDK ignores contract display metadata during enrollment.
        let display = enrollment
            .pointer_mut("/contract/display")
            .map(serde_json::Value::take);
        let enrollment: Enrollment = serde_json::from_value(enrollment.take()).ok()?;
        let data = read(&enrollment.state_dir.join("identity.json"))?;
        let client: Bootstrap = serde_json::from_slice(&data).ok()?;
        if client.scope != enrollment.scope
            || client.deployment != enrollment.deployment
            || client.endpoint != enrollment.endpoint
        {
            return None;
        }
        let names = display
            .and_then(|value| serde_json::from_value(value).ok())
            .and_then(|identity| binding_names(&client, identity, None));
        return Some((client, names));
    }
    let client = serde_json::from_value::<Profile>(doc).ok()?.client;
    let names = read(&path.with_extension("identity"))
        .and_then(|data| serde_json::from_slice(&data).ok())
        .and_then(|identity| binding_names(&client, identity, Some(&client.instance)));
    Some((client, names))
}

pub(super) fn log_binding(path: &Path) {
    let Some((client, names)) = read_binding(path, |file| std::fs::read(file).ok()) else {
        tracing::info!("Connected to Meridian and validated initial configuration");
        return;
    };
    let endpoint = Url::parse(&client.endpoint)
        .ok()
        .map(|url| url.origin().ascii_serialization());
    tracing::info!(
        endpoint = endpoint.as_deref(),
        deployment = %client.deployment,
        project = names.as_ref().map(|n| n.project.as_str()),
        project_id = %client.scope.project,
        environment = names.as_ref().map(|n| n.environment.as_str()),
        environment_id = %client.scope.environment,
        application = names.as_ref().map(|n| n.application.as_str()),
        application_id = %client.scope.application,
        cluster = names.as_ref().map(|n| n.cluster.as_str()),
        cluster_id = %client.scope.cluster,
        instance = %client.instance,
        "Connected to Meridian and validated initial configuration"
    );
}
