// SPDX-License-Identifier: GPL-3.0-or-later
//! A frozen, per-paper calendar. Reading an issue never consumes a part.
use crate::{Article, Config, Section, config::Day, esc};
use chrono::{Datelike, NaiveDate};
use deckle_core::{epub::EpubReader, inspect::inspect, state_file};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::Path;

#[derive(Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Run {
    revision: u64,
    title: String,
    author: String,
    previous: bool,
    parts: Vec<Part>,
}

#[derive(Serialize, Deserialize)]
struct Part {
    date: NaiveDate,
    heading: String,
    paragraphs: Vec<String>,
}

#[derive(Serialize)]
pub struct View {
    revision: u64,
    title: String,
    author: String,
    previous: bool,
    fingerprint: String,
    parts: Vec<Row>,
}

#[derive(Serialize)]
struct Row {
    date: NaiveDate,
    heading: String,
    opening: String,
    minutes: usize,
}

#[derive(Deserialize)]
pub struct Selection {
    pub revision: u64,
    pub fingerprint: String,
    pub first: usize,
    pub dates: Vec<NaiveDate>,
    pub previous: bool,
}

fn path(cfg: &Config) -> std::path::PathBuf {
    super::edits::path(cfg).with_file_name("serial.json")
}

fn load(cfg: &Config) -> Result<Run, String> {
    Ok(state_file::read_secret(&path(cfg))?.unwrap_or_default())
}

pub fn revision(cfg: &Config) -> Result<u64, String> {
    Ok(load(cfg)?.revision)
}

impl Run {
    fn view(&self) -> View {
        let parts = self
            .parts
            .iter()
            .map(|p| Row {
                date: p.date,
                heading: p.heading.clone(),
                opening: p
                    .paragraphs
                    .first()
                    .map(|s| crate::print::shorten(s, 280))
                    .unwrap_or_default(),
                minutes: p
                    .paragraphs
                    .iter()
                    .map(|s| s.split_whitespace().count())
                    .sum::<usize>()
                    .div_ceil(200),
            })
            .collect();
        View {
            revision: self.revision,
            title: self.title.clone(),
            author: self.author.clone(),
            previous: self.previous,
            fingerprint: base64::Engine::encode(
                &base64::engine::general_purpose::STANDARD,
                Sha256::digest(serde_json::to_vec(self).unwrap()),
            ),
            parts,
        }
    }
    fn save(mut self, cfg: &Config, expected: u64) -> Result<View, String> {
        if revision(cfg)? != expected {
            return Err("The serial changed. Reopen The Serial.".into());
        }
        self.revision = expected.checked_add(1).ok_or("Invalid serial revision")?;
        state_file::save_owner::<Self>(
            &path(cfg),
            &serde_json::to_vec(&self).map_err(|e| e.to_string())?,
            true,
        )?;
        Ok(self.view())
    }
}

pub fn current(cfg: &Config) -> Result<View, String> {
    Ok(load(cfg)?.view())
}
pub fn stop(cfg: &Config, expected: u64) -> Result<View, String> {
    Run::default().save(cfg, expected)
}

// Walk text once, keeping inline words together and flushing at block boundaries.
fn blocks(node: roxmltree::Node<'_, '_>, text: &mut String, out: &mut Vec<(bool, String)>) {
    fn flush(text: &mut String, out: &mut Vec<(bool, String)>, heading: bool) {
        let line = text.split_whitespace().collect::<Vec<_>>().join(" ");
        if !line.is_empty() {
            out.push((heading, line));
        }
        text.clear();
    }
    if node.is_text() {
        text.push_str(node.text().unwrap_or_default());
        return;
    }
    let tag = node.tag_name().name();
    if matches!(
        tag,
        "head" | "script" | "style" | "nav" | "svg" | "noscript"
    ) || node.has_attribute("hidden")
    {
        return;
    }
    let heading = matches!(tag, "h1" | "h2" | "h3");
    let block = heading
        || matches!(
            tag,
            "p" | "div"
                | "li"
                | "blockquote"
                | "section"
                | "body"
                | "tr"
                | "article"
                | "pre"
                | "h4"
                | "h5"
                | "h6"
        );
    if block {
        flush(text, out, false);
    }
    if matches!(tag, "br" | "td" | "th") {
        text.push(' ');
    }
    for child in node.children() {
        blocks(child, text, out);
    }
    if block {
        flush(text, out, heading);
    }
}

fn split(
    lines: Vec<(bool, String)>,
    initial: String,
    budget: usize,
    parts: &mut Vec<Part>,
    date: NaiveDate,
) -> Result<(), String> {
    let mut heading = initial;
    let mut words = 0;
    for (is_heading, line) in lines {
        if is_heading {
            heading = line;
            words = 0;
            continue;
        }
        let n = line.split_whitespace().count();
        if words == 0 || words + n > budget {
            if parts.len() >= 1500 {
                return Err("Choose a shorter book or longer installments.".into());
            }
            parts.push(Part {
                date,
                heading: crate::print::shorten(&heading, 160),
                paragraphs: vec![],
            });
            words = 0;
        }
        parts.last_mut().unwrap().paragraphs.push(line);
        words += n;
    }
    Ok(())
}

fn scheduled(mut date: NaiveDate, days: &[Day]) -> Result<NaiveDate, String> {
    while !days.is_empty()
        && !days.contains(&Day::ALL[date.weekday().num_days_from_monday() as usize])
    {
        date = date.succ_opt().ok_or("Date out of range")?;
    }
    Ok(date)
}

pub fn prepare(
    cfg: &Config,
    path: &Path,
    start: NaiveDate,
    minutes: u16,
    selection: Option<Selection>,
) -> Result<View, String> {
    let info = inspect(path).map_err(|e| e.to_string())?;
    if info.fixed_layout {
        return Err("Choose a reflowable EPUB.".into());
    }
    let mut book = EpubReader::open(path).map_err(|e| e.to_string())?;
    let mut run = Run {
        revision: revision(cfg)?,
        title: crate::print::shorten(&info.title, 160),
        author: crate::print::shorten(
            &info
                .creators
                .iter()
                .map(|c| c.name.as_str())
                .collect::<Vec<_>>()
                .join(", "),
            160,
        ),
        previous: true,
        parts: vec![],
    };
    let budget = if minutes == 0 {
        usize::MAX
    } else {
        usize::from(minutes) * 200
    };
    let mut bytes = 0;
    for (i, href) in info.spine.iter().enumerate() {
        let name = book.resolve(href);
        let xml = book.read_string(&name).map_err(|e| e.to_string())?;
        bytes += xml.len();
        if bytes > 16_000_000 {
            return Err("This book is too long for The Serial.".into());
        }
        let doc = deckle_limits::parse_xml(
            &xml,
            roxmltree::ParsingOptions {
                allow_dtd: true,
                ..Default::default()
            },
        )
        .map_err(|_| "Could not read the chapter markup.")?;
        let mut lines = vec![];
        if let Some(body) = doc.descendants().find(|n| n.tag_name().name() == "body") {
            blocks(body, &mut String::new(), &mut lines);
        }
        let heading = info
            .toc
            .iter()
            .find(|e| book.resolve(&e.href) == name)
            .map(|e| e.title.clone())
            .unwrap_or_else(|| format!("Chapter {}", i + 1));
        split(lines, heading, budget, &mut run.parts, start)?;
    }
    if run.parts.is_empty() {
        return Err("No readable chapters in this EPUB.".into());
    }
    let mut day = start;
    for p in &mut run.parts {
        p.date = scheduled(day, &cfg.schedule.days)?;
        day = p.date.succ_opt().ok_or("Date out of range")?;
    }
    let Some(s) = selection else {
        return Ok(run.view());
    };
    if s.fingerprint != run.view().fingerprint {
        return Err("The book or schedule changed. Preview again.".into());
    }
    if s.dates.is_empty()
        || s.dates[0] < start
        || !s.dates.is_sorted()
        || s.first.saturating_add(s.dates.len()) > run.parts.len()
    {
        return Err("Check the selected parts and dates.".into());
    }
    run.parts = run
        .parts
        .into_iter()
        .skip(s.first)
        .take(s.dates.len())
        .collect();
    for (p, date) in run.parts.iter_mut().zip(s.dates) {
        if super::approval::exists(cfg, date) {
            return Err("Choose an unlocked date for each part.".into());
        }
        p.date = date;
    }
    run.previous = s.previous;
    run.save(cfg, s.revision)
}

pub(crate) fn section(cfg: &Config, date: NaiveDate) -> Result<Option<Section>, String> {
    let run = load(cfg)?;
    let mut articles = vec![];
    for (i, p) in run.parts.iter().enumerate().filter(|(_, p)| p.date == date) {
        let mut body = String::new();
        if run.previous
            && i > 0
            && run.parts[i - 1].date != date
            && let Some(last) = run.parts[i - 1].paragraphs.last()
        {
            let mut tail = last.chars().rev().take(240).collect::<Vec<_>>();
            tail.reverse();
            let excerpt = tail.into_iter().collect::<String>();
            let prefix = if excerpt.len() < last.len() {
                "…"
            } else {
                ""
            };
            body.push_str(&format!(
                "<p class=\"serial-recap\"><em>Previously · {prefix}{}</em></p>",
                esc(&excerpt)
            ));
        }
        for line in &p.paragraphs {
            body.push_str(&format!("<p>{}</p>", esc(line)));
        }
        let end = match run.parts.get(i + 1) {
            Some(next) if next.date == date => String::new(),
            Some(next) => format!("To be continued · {}", next.date.format("%B %-d")),
            None => "The End".to_string(),
        };
        if !end.is_empty() {
            body.push_str(&format!("<p><strong>•  {end}  •</strong></p>"));
        }
        articles.push(Article {
            title: p.heading.clone(),
            meta: Some(
                format!("Part {} of {} · {}", i + 1, run.parts.len(), run.author)
                    .trim_end_matches(" · ")
                    .into(),
            ),
            body,
            ..Default::default()
        });
    }
    Ok((!articles.is_empty()).then(|| Section {
        key: "serial".into(),
        title: format!("The Serial · {}", run.title),
        articles,
        ..Default::default()
    }))
}
