use super::{GetMenuReq, MenusState};
use crate::base::logging;
use domain_base::menu_perm::{MenuLinks, MenuSave, MenuScope};
use neocrates::{
    axum::{Extension, Json, extract::State},
    helper::core::{axum_extractor::DetailedJson, serde_helpers},
    middlewares::{RequestTraceContext, models::AuthModel},
    response::error::{AppError, AppResult},
    serde::{Deserialize, Serialize},
    serde_json::json,
};

#[derive(Serialize)]
pub(super) struct Catalog {
    #[serde(serialize_with = "serde_helpers::serialize_option_i64")]
    directory_id: Option<i64>,
    actions: Vec<Action>,
}

#[derive(Serialize)]
struct Action {
    #[serde(serialize_with = "serde_helpers::serialize_i64")]
    directory_id: i64,
    #[serde(serialize_with = "serde_helpers::serialize_i64")]
    id: i64,
    group: String,
    name: String,
    code: String,
    method: String,
    action: String,
    is_required: Option<bool>,
}

#[derive(Deserialize, Serialize)]
struct Link {
    #[serde(
        deserialize_with = "serde_helpers::deserialize_i64",
        serialize_with = "serde_helpers::serialize_i64"
    )]
    perm_id: i64,
    is_required: bool,
}

#[derive(Deserialize)]
pub(super) struct SaveReq {
    #[serde(deserialize_with = "serde_helpers::deserialize_i64")]
    id: i64,
    expected: Selection,
    selection: Selection,
    #[serde(default)]
    preview: bool,
    confirmation: Option<String>,
}

#[derive(Deserialize, Serialize)]
struct Selection {
    #[serde(
        deserialize_with = "serde_helpers::deserialize_option_i64",
        serialize_with = "serde_helpers::serialize_option_i64"
    )]
    directory_id: Option<i64>,
    items: Vec<Link>,
}

fn scope(user: AuthModel, menu: i64) -> MenuScope {
    MenuScope {
        operator: user.uid,
        tenant: user.tid,
        menu,
    }
}

fn links(selection: &Selection) -> AppResult<MenuLinks> {
    let result: std::collections::BTreeMap<_, _> = selection
        .items
        .iter()
        .map(|i| (i.perm_id, i.is_required))
        .collect();
    if result.len() != selection.items.len() {
        return Err(AppError::ValidationError("duplicate permission".into()));
    }
    Ok(MenuLinks {
        directory_id: selection.directory_id,
        items: result,
    })
}

pub(super) async fn get(
    State(state): State<MenusState>,
    Extension(user): Extension<AuthModel>,
    DetailedJson(req): DetailedJson<GetMenuReq>,
) -> AppResult<Json<Catalog>> {
    let rows = state.menu_perm_service.catalog(scope(user, req.id)).await?;
    Ok(Json(Catalog {
        directory_id: rows.directory_id,
        actions: rows
            .actions
            .into_iter()
            .map(|a| Action {
                id: a.id,
                directory_id: a.directory_id,
                group: a.group,
                name: a.name,
                code: a.code,
                method: a.method,
                action: a.action,
                is_required: a.required,
            })
            .collect(),
    }))
}

pub(super) async fn save(
    State(state): State<MenusState>,
    Extension(user): Extension<AuthModel>,
    Extension(trace): Extension<RequestTraceContext>,
    DetailedJson(req): DetailedJson<SaveReq>,
) -> AppResult<Json<neocrates::serde_json::Value>> {
    let impact = state
        .menu_perm_service
        .replace(
            scope(user, req.id),
            links(&req.expected)?,
            links(&req.selection)?,
            if req.preview {
                MenuSave::Preview
            } else {
                MenuSave::Confirm(req.confirmation)
            },
        )
        .await?;
    if req.preview {
        return Ok(Json(json!({
            "roles": impact.role_ids.len(), "added": impact.added,
            "removed": impact.removed, "confirmation": impact.confirmation,
        })));
    }
    let mut after = json!(req.selection);
    after["role_sync"] = json!({
        "roles": impact.role_ids.len(), "added": impact.added, "removed": impact.removed,
        "role_ids": impact.role_ids.iter().take(100).map(i64::to_string).collect::<Vec<_>>()
    });
    logging::write_mutation_logs(
        &state,
        &trace,
        "menus",
        "menu",
        Some(req.id),
        req.id.to_string(),
        "update",
        "update menu permission links".into(),
        Some(json!(req.expected)),
        Some(after),
    )
    .await;
    state
        .role_service
        .refresh_menu_grants(&impact.role_ids)
        .await?;
    Ok(Json(json!(null)))
}
