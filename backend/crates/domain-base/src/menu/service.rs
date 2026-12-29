use neocrates::{async_trait::async_trait, response::error::AppResult};

use crate::{
    CreateMenuCmd, Menu, PageMenuCmd, UpdateMenuCmd,
    menu::{ChildrenMenuCmd, DeleteMenus, MenuDeletion, TreeByCodeMenuCmd, TreeMenuCmd},
};

#[async_trait]
pub trait MenuService: Send + Sync {
    /// Create a new menu.
    ///
    /// # Arguments
    /// * `cmd` - The command containing the menu details to create.
    ///
    /// # Returns
    /// * `AppResult<Menu>` - The result of the create operation.
    async fn create(&self, cmd: CreateMenuCmd) -> AppResult<Menu>;

    /// Get a menu by its ID.
    ///
    /// # Arguments
    /// * `id` - The ID of the menu to retrieve.
    ///
    /// # Returns
    /// * `AppResult<Menu>` - The result of the get operation.
    async fn get(&self, id: i64) -> AppResult<Menu>;

    /// Get a paginated list of menus.
    ///
    /// # Arguments
    /// * `cmd` - The command containing pagination and filtering details.
    ///
    /// # Returns
    /// * `AppResult<(Vec<Menu>, i64)>` - The result of the page operation.
    async fn page(&self, cmd: PageMenuCmd) -> AppResult<(Vec<Menu>, i64)>;

    /// Load the menu tree.
    ///
    /// # Arguments
    /// * `cmd` - The command containing tree filter details.
    ///
    /// # Returns
    /// * `AppResult<Vec<Menu>>` - The menu tree as a flat list.
    async fn tree(&self, cmd: TreeMenuCmd) -> AppResult<Vec<Menu>>;

    /// Load direct menu children by parent.
    ///
    /// # Arguments
    /// * `cmd` - The command containing parent and filter details.
    ///
    /// # Returns
    /// * `AppResult<Vec<Menu>>` - Direct child menu items.
    async fn children(&self, cmd: ChildrenMenuCmd) -> AppResult<Vec<Menu>>;

    /// Update an existing menu.
    ///
    /// # Arguments
    /// * `id` - The ID of the menu to update.
    /// * `cmd` - The command containing the updated menu details.
    ///
    /// # Returns
    /// * `AppResult<Menu>` - The result of the update operation.
    async fn update(&self, id: i64, cmd: UpdateMenuCmd) -> AppResult<Menu>;

    /// Load the menu subtree rooted at the given code.
    ///
    /// # Arguments
    /// * `cmd` - The command containing the root code and optional status filter.
    ///
    /// # Returns
    /// * `AppResult<Vec<Menu>>` - The subtree as a flat list, ready for tree building.
    async fn tree_by_code(&self, cmd: TreeByCodeMenuCmd) -> AppResult<Vec<Menu>>;

    /// Preview or confirm removal, including role grants for the whole selection.
    async fn delete(&self, cmd: &DeleteMenus) -> AppResult<MenuDeletion>;
}
