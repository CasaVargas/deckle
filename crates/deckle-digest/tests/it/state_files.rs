// SPDX-License-Identifier: GPL-3.0-or-later
//! deckle-digest's owner-data files are never saved over when they don't parse (state-file
//! safety design): the file stays byte for byte and the error names it.

use deckle_digest::puzzle::store::Store;

/// The puzzles printed and how each was solved.
#[test]
fn puzzles_json() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("puzzles.json");
    let cut = br#"{"days": {"2026-11-12": {"sudoku": "4"#;
    std::fs::write(&path, cut).unwrap();
    let _ = Store::load(&path);
    let e = Store::default().save(&path).unwrap_err();
    assert!(e.to_string().contains(&path.display().to_string()), "{e}");
    assert_eq!(std::fs::read(&path).unwrap(), cut);
}
