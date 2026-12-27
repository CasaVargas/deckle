// SPDX-License-Identifier: GPL-3.0-or-later
//! Build the guide forward once, from the selected text only.
use super::{Part, Run, esc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Default, Clone, Serialize, Deserialize)]
pub(super) struct Guide {
    pub recap: String,
    pub cards: Vec<Card>,
}
#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Card {
    name: String,
    part: usize,
    quote: String,
}

impl Guide {
    pub fn html(&self) -> String {
        let mut out = String::new();
        if !self.recap.is_empty() {
            out.push_str(&format!(
                "<p class=\"serial-recap\"><strong>Previously</strong> · <em>{}</em></p>",
                esc(&self.recap)
            ));
        }
        if !self.cards.is_empty() {
            out.push_str("<p class=\"serial-cast\"><strong>Characters so far</strong></p>");
            for card in &self.cards {
                out.push_str(&format!(
                    "<p class=\"serial-card\"><strong>{}</strong> · Part {}<br/><em>{}</em></p>",
                    esc(&card.name),
                    card.part,
                    esc(&card.quote)
                ));
            }
        }
        out
    }
}

// Score sentences by recurring content words and retain narrative order.
// Select one from each half so a setup never crowds out the outcome.
fn recap(parts: &[Part]) -> String {
    let mut counts = HashMap::new();
    let sentences: Vec<_> = parts
        .iter()
        .flat_map(|p| &p.paragraphs)
        .flat_map(|line| line.split_inclusive(['.', '!', '?', '。', '！', '？']))
        .map(str::trim)
        .filter(|s| s.chars().count() >= 12)
        .take(4096)
        .collect();
    let words = |s: &str| {
        s.split(|c: char| !c.is_alphabetic())
            .filter(|w| w.len() > 4)
            .map(str::to_lowercase)
            .collect::<Vec<_>>()
    };
    for s in &sentences {
        for w in words(s) {
            *counts.entry(w).or_insert(0usize) += 1;
        }
    }
    let mut chosen = vec![];
    for group in sentences.chunks(sentences.len().div_ceil(2).max(1)) {
        if let Some(s) = group.iter().max_by_key(|s| {
            let tokens = words(s);
            tokens.iter().map(|w| counts[w].min(6)).sum::<usize>() * 100 / (tokens.len() + 4)
        }) {
            chosen.push(crate::print::shorten(s, 185));
        }
    }
    if chosen.is_empty()
        && let Some(s) = parts.last().and_then(|p| p.paragraphs.last())
    {
        chosen.push(crate::print::shorten(s, 185));
    }
    chosen.dedup();
    chosen.join(" … ")
}

fn characters(part: &Part, number: usize) -> Vec<Card> {
    let mut pid = 0;
    let runs = part
        .paragraphs
        .iter()
        .map(|s| {
            let run = deckle_kfx::text::Run {
                pid,
                text: s.clone(),
            };
            pid += s.chars().count() as i64 + 1;
            run
        })
        .collect::<Vec<_>>();
    deckle_xray::extract::heuristic(&runs, "en")
        .into_iter()
        .filter(|c| c.kind == deckle_xray::asc::EntityKind::Person && !c.quote.is_empty())
        .take(3)
        .map(|c| Card {
            name: crate::print::shorten(&c.label, 80),
            part: number,
            quote: crate::print::shorten(&c.quote, 160),
        })
        .collect()
}

pub(super) fn rebuild(run: &mut Run) {
    for p in &mut run.parts {
        p.guide = Guide::default();
    }
    let mut cards = Vec::<Card>::new();
    let mut start = 0;
    while start < run.parts.len() {
        let end = start + run.parts[start..].partition_point(|p| p.date == run.parts[start].date);
        if end == run.parts.len() {
            break;
        }
        let prior = &run.parts[start..end];
        if run.cards {
            for (i, p) in prior.iter().enumerate() {
                let mut fresh = characters(p, start + i + 1);
                cards.retain(|old| !fresh.iter().any(|new| new.name == old.name));
                fresh.append(&mut cards);
                fresh.truncate(3);
                cards = fresh;
            }
        }
        run.parts[end].guide = Guide {
            recap: if run.recap {
                recap(prior)
            } else {
                String::new()
            },
            cards: cards.clone(),
        };
        start = end;
    }
}
