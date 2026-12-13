fn main() {
    // sqlx::migrate! embeds SQL at compile time, including newly added files.
    println!("cargo:rerun-if-changed=../../migrations");
}
