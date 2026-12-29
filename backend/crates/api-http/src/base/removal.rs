use neocrates::serde::Deserialize;
use validator::Validate;

// The preview body intentionally has no top-level id or ids: an older server
// must reject a preview rather than treating it as a confirmed removal.
#[derive(Deserialize)]
#[serde(untagged)]
pub enum Removal<T> {
    Preview {
        preview: T,
    },
    Confirm {
        #[serde(flatten)]
        target: T,
        confirmation: String,
    },
}

impl<T: Validate> Removal<T> {
    pub fn validated(self) -> Result<(T, Option<String>), validator::ValidationErrors> {
        let (target, token) = match self {
            Self::Preview { preview } => (preview, None),
            Self::Confirm {
                target,
                confirmation,
            } => (target, Some(confirmation)),
        };
        target.validate()?;
        Ok((target, token))
    }
}
