//! Regenerate the Bruno API collection from the Axum router.
//!
//! Usage:
//!   cargo run --bin gen_bruno            # write bruno/
//!   cargo run --bin gen_bruno -- --check # fail if bruno/ is out of date

use std::process::ExitCode;

use backend::bruno;

fn main() -> ExitCode {
    let check = std::env::args().skip(1).any(|arg| arg == "--check");

    if check {
        match bruno::check_collection() {
            Ok(problems) if problems.is_empty() => {
                println!("Bruno collection is up to date.");
                ExitCode::SUCCESS
            }
            Ok(problems) => {
                eprintln!("Bruno collection is out of date:");
                for problem in problems {
                    eprintln!("  {problem}");
                }
                eprintln!("Run `cargo run --bin gen_bruno` to regenerate.");
                ExitCode::FAILURE
            }
            Err(err) => {
                eprintln!("Failed to check Bruno collection: {err:#}");
                ExitCode::FAILURE
            }
        }
    } else {
        match bruno::write_collection() {
            Ok(dir) => {
                println!("Wrote Bruno collection to {}", dir.display());
                ExitCode::SUCCESS
            }
            Err(err) => {
                eprintln!("Failed to generate Bruno collection: {err:#}");
                ExitCode::FAILURE
            }
        }
    }
}
