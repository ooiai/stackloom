pub mod repo;
pub mod service;

pub use repo::RoleRepository;
pub use service::{RoleCodeService, RoleService};

use chrono::{DateTime, Utc};

use neocrates::response::error::{AppError, AppResult};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Role {
    pub id: i64,
    pub tenant_id: Option<i64>,
    pub parent_id: Option<i64>,
    pub code: String,
    pub name: String,
    pub description: Option<String>,
    pub status: i16,
    pub is_builtin: bool,
    pub sort: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub deleted_at: Option<DateTime<Utc>>,
}

impl Role {
    pub fn new(cmd: CreateRoleCmd) -> AppResult<Self> {
        cmd.validate()?;

        let now = Utc::now();

        Ok(Self {
            id: cmd.id,
            tenant_id: cmd.tenant_id,
            parent_id: cmd.parent_id,
            code: cmd.code,
            name: cmd.name,
            description: cmd.description,
            status: cmd.status,
            is_builtin: cmd.is_builtin,
            sort: cmd.sort,
            created_at: now,
            updated_at: now,
            deleted_at: None,
        })
    }

    pub fn apply_update(&mut self, cmd: UpdateRoleCmd) -> AppResult<()> {
        cmd.validate()?;

        if let Some(tenant_id) = cmd.tenant_id {
            self.tenant_id = Some(tenant_id);
        }

        if let Some(parent_id) = cmd.parent_id {
            self.parent_id = Some(parent_id);
        }

        if let Some(code) = cmd.code {
            self.code = code;
        }

        if let Some(name) = cmd.name {
            self.name = name;
        }

        if let Some(description) = cmd.description {
            self.description = Some(description);
        }

        if let Some(status) = cmd.status {
            self.status = status;
        }

        if let Some(is_builtin) = cmd.is_builtin {
            self.is_builtin = is_builtin;
        }

        if let Some(sort) = cmd.sort {
            self.sort = sort;
        }

        self.updated_at = Utc::now();
        Ok(())
    }

    pub fn mark_deleted(&mut self) {
        let now = Utc::now();
        self.deleted_at = Some(now);
        self.updated_at = now;
    }

    pub fn validate_required_fields(&self) -> AppResult<()> {
        if self.code.trim().is_empty() {
            return Err(AppError::ValidationError(
                "code cannot be empty".to_string(),
            ));
        }

        if self.name.trim().is_empty() {
            return Err(AppError::ValidationError(
                "name cannot be empty".to_string(),
            ));
        }

        Ok(())
    }
}

#[derive(Debug, Clone)]
pub struct CreateRoleCmd {
    pub id: i64,
    pub tenant_id: Option<i64>,
    pub parent_id: Option<i64>,
    pub code: String,
    pub name: String,
    pub description: Option<String>,
    pub status: i16,
    pub is_builtin: bool,
    pub sort: i32,
}

impl CreateRoleCmd {
    pub fn validate(&self) -> AppResult<()> {
        if self.code.trim().is_empty() {
            return Err(AppError::ValidationError(
                "code cannot be empty".to_string(),
            ));
        }

        if self.name.trim().is_empty() {
            return Err(AppError::ValidationError(
                "name cannot be empty".to_string(),
            ));
        }

        Ok(())
    }
}

#[derive(Debug, Clone, Default)]
pub struct UpdateRoleCmd {
    pub tenant_id: Option<i64>,
    pub parent_id: Option<i64>,
    pub code: Option<String>,
    pub name: Option<String>,
    pub description: Option<String>,
    pub status: Option<i16>,
    pub is_builtin: Option<bool>,
    pub sort: Option<i32>,
}

impl UpdateRoleCmd {
    pub fn validate(&self) -> AppResult<()> {
        if let Some(value) = self.code.as_ref() {
            if value.trim().is_empty() {
                return Err(AppError::ValidationError(
                    "code cannot be empty".to_string(),
                ));
            }
        }

        if let Some(value) = self.name.as_ref() {
            if value.trim().is_empty() {
                return Err(AppError::ValidationError(
                    "name cannot be empty".to_string(),
                ));
            }
        }

        if let Some(value) = self.description.as_ref() {
            if value.trim().is_empty() {
                return Err(AppError::ValidationError(
                    "description cannot be empty".to_string(),
                ));
            }
        }

        Ok(())
    }
}

#[derive(Debug, Clone, Default)]
pub struct PageRoleCmd {
    pub keyword: Option<String>,
    pub status: Option<i16>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Debug, Clone, Default)]
pub struct TreeRoleCmd {
    pub keyword: Option<String>,
    pub status: Option<i16>,
    pub is_builtin: Option<bool>,
}

#[derive(Debug, Clone, Default)]
pub struct ChildrenRoleCmd {
    pub parent_id: Option<i64>,
    pub keyword: Option<String>,
    pub status: Option<i16>,
    pub is_builtin: Option<bool>,
}

#[derive(Debug, Clone)]
pub struct RemoveCascadeRoleCmd {
    pub id: i64,
}

#[derive(Clone, Copy)]
pub struct MenuGrantActor {
    pub user_id: i64,
    pub tenant_id: i64,
}

pub struct RoleMenuAction {
    pub menu_id: i64,
    pub perm_id: i64,
    pub name: String,
    pub code: String,
    pub required: bool,
    pub assigned: bool,
}

pub struct MenuActionChoice {
    pub perm_id: i64,
    pub required: bool,
    pub assigned: bool,
    pub checked: bool,
}

pub struct AssignRoleMenusCmd {
    pub actor: MenuGrantActor,
    pub actions: Option<Vec<MenuActionChoice>>,
    pub role_id: i64,
    pub menu_ids: Vec<i64>,
}

impl AssignRoleMenusCmd {
    pub fn validate(&self) -> AppResult<()> {
        Ok(())
    }
}

pub struct AssignRolePermsCmd {
    pub role_id: i64,
    pub perm_ids: Vec<i64>,
}

impl AssignRolePermsCmd {
    pub fn validate(&self) -> AppResult<()> {
        Ok(())
    }
}

#[derive(Debug, Clone, Default)]
pub struct RolePageQuery {
    pub keyword: Option<String>,
    pub status: Option<i16>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Debug, Clone, Default)]
pub struct RoleTreeQuery {
    pub status: Option<i16>,
    pub is_builtin: Option<bool>,
}

#[derive(Debug, Clone, Default)]
pub struct RoleChildrenQuery {
    pub parent_id: Option<i64>,
    pub keyword: Option<String>,
    pub status: Option<i16>,
    pub is_builtin: Option<bool>,
}

impl Role {
    pub fn matches_keyword(&self, keyword: &str) -> bool {
        let keyword = keyword.trim().to_lowercase();
        if keyword.is_empty() {
            return true;
        }

        self.code.to_lowercase().contains(&keyword)
            || self.name.to_lowercase().contains(&keyword)
            || self
                .description
                .as_deref()
                .unwrap_or_default()
                .to_lowercase()
                .contains(&keyword)
    }
}
