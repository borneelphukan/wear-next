//! Guards that the committed Bruno collection matches the router.
//! Run `cargo run --bin gen_bruno` after changing routes.

use backend::bruno;

#[test]
fn bruno_collection_is_up_to_date() {
    let problems = bruno::check_collection().expect("check bruno collection");
    assert!(
        problems.is_empty(),
        "Bruno collection is out of date; run `cargo run --bin gen_bruno`:\n{}",
        problems.join("\n")
    );
}
