#[cfg(test)]
mod tests;

use common::config::env_config::EnvConfig;
use meridian_client::{Bootstrap, Scope, managed::Profile};
use neocrates::tracing;
use std::path::Path;

pub(super) fn config() -> &'static meridian_client::Meridian<EnvConfig> {
    meridian_client::application!(EnvConfig, EnvConfig::validate)
}

// Display metadata stays outside the SDK's strict profile and never selects a binding.
#[derive(serde::Deserialize)]
struct Identity {
    deployment: String,
    scope: Scope,
    instance: String,
    names: Scope,
}

fn binding_names(client: &Bootstrap, data: &[u8]) -> Option<Scope> {
    let identity: Identity = serde_json::from_slice(data).ok()?;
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
        && identity.instance == client.instance)
        .then_some(names)
}

pub(super) fn log_binding(path: &Path) {
    let Ok(Profile { client, .. }) = Profile::read(path) else {
        // Enrolled instances use a shared profile with no static instance ID.
        tracing::info!("Connected to Meridian and validated initial configuration");
        return;
    };
    let names = std::fs::read(path.with_extension("identity"))
        .ok()
        .and_then(|data| binding_names(&client, &data));
    tracing::info!(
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
