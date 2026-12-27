// SPDX-License-Identifier: GPL-3.0-or-later
use super::{Datelike, NaiveDate, Part};
use regex::Regex;
use std::sync::LazyLock;

// Match only at a heading or paragraph boundary. A year in the book is
// historical context. The reader's calendar supplies the publication year.
fn detect(line: &str) -> Option<(u32, u32)> {
    static DATE: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
        r"(?ix)^(?:[\p{L}.'’\s-]{1,48}[,;:—]\s*)?(?:\d{4}-(\d{2})-(\d{2})|(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})|([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?)(?:\s*,?\s*\d{4})?(?:$|[.,;:!—–-]|\s+[—–-])"
    ).unwrap()
    });
    let c = DATE.captures(line.trim_start_matches(['“', '"', '[', '(']))?;
    let (m, d) = if let (Some(m), Some(d)) = (c.get(1), c.get(2)) {
        (m.as_str().parse().ok()?, d.as_str().parse().ok()?)
    } else {
        let word = c.get(4).or_else(|| c.get(5))?.as_str().to_ascii_lowercase();
        let months = [
            "january",
            "february",
            "march",
            "april",
            "may",
            "june",
            "july",
            "august",
            "september",
            "october",
            "november",
            "december",
        ];
        let m = months.iter().position(|name| {
            **name == word || name[..3] == word || (*name == "september" && word == "sept")
        })?;
        (
            m as u32 + 1,
            c.get(3).or_else(|| c.get(6))?.as_str().parse().ok()?,
        )
    };
    NaiveDate::from_ymd_opt(2000, m, d).map(|_| (m, d))
}

pub(super) fn entries(
    lines: Vec<(bool, String)>,
    initial: String,
    parts: &mut Vec<Part>,
    start: NaiveDate,
) -> Result<(), String> {
    let mut heading = initial;
    let mut new_part = true;
    let mut marker = None;
    for (is_heading, line) in lines {
        let found = detect(&line);
        if is_heading {
            heading = line;
            marker = found.or(marker);
            new_part = true;
            continue;
        }
        if new_part || found.is_some() {
            if parts.len() >= 1500 {
                return Err("Choose a shorter diary.".into());
            }
            let stamp = found.or(marker.take());
            let label = if found.is_some() {
                crate::print::shorten(line.split(['—', '–']).next().unwrap_or(&line), 72)
            } else {
                crate::print::shorten(&heading, 160)
            };
            parts.push(Part {
                date: start,
                heading: label,
                paragraphs: vec![],
                stamp,
                ..Default::default()
            });
            new_part = false;
        }
        parts.last_mut().unwrap().paragraphs.push(line);
    }
    Ok(())
}

pub(super) fn calendar(parts: &mut [Part], start: NaiveDate) -> Result<(), String> {
    let first = parts
        .iter()
        .find_map(|p| p.stamp)
        .ok_or("No diary dates found. Try one chapter per edition.")?;
    let mut day = start;
    for (i, p) in parts.iter_mut().enumerate() {
        if let Some((m, d)) = p.stamp.or((i == 0).then_some(first)) {
            day = (day.year()..=day.year() + 8)
                .filter_map(|y| NaiveDate::from_ymd_opt(y, m, d))
                .find(|&d| d >= day)
                .ok_or("Date out of range")?;
        }
        p.date = day;
    }
    Ok(())
}

#[test]
fn dates_are_anchored_and_calendar_rolls_forward() {
    for s in [
        "3 May.—Bistritz.",
        "May 3rd, 1897",
        "Friday, 3rd May 1897.",
        "Whitby, May 3.",
        "New York, May 3.",
        "1897-05-03",
    ] {
        assert_eq!(detect(s), Some((5, 3)), "{s}");
    }
    for s in [
        "31 April.",
        "I arrived May 3.",
        "May 3 people enter?",
        "12/03/1897",
    ] {
        assert_eq!(detect(s), None);
    }
    let start = "2026-12-20".parse().unwrap();
    let mut parts = vec![];
    entries(
        ["31 Dec.—A", "31 December. B", "January 1. C", "Feb. 29. D"]
            .map(|s| (false, s.into()))
            .into(),
        "".into(),
        &mut parts,
        start,
    )
    .unwrap();
    calendar(&mut parts, start).unwrap();
    assert_eq!(
        parts.iter().map(|p| p.date.to_string()).collect::<Vec<_>>(),
        ["2026-12-31", "2026-12-31", "2027-01-01", "2028-02-29"]
    );
}
