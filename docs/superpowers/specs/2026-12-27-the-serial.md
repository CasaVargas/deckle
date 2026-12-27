# The Serial · 0.18

A reader picks one reflowable DRM-free EPUB from Books for each paper. In Daily
they preview a numbered run, choose the first and last parts to skip front and
back matter, and schedule or replace the run. Stop removes the local run.
Never change the source book or send it to a model.

Use spine order and chapter headings. Preserve paragraph text, discard markup
and images, and escape the result. Offer whole chapters or a soft time budget
at 200 words/minute, breaking between paragraphs and never merging chapters.
Show the opening, title, word estimate and dates before committing. Refuse a
changed source between preview and save. A reader can assign individual dates
to match a diary or letters, including several installments on one date.

Default dates follow the paper's selected weekdays at scheduling time. Freeze
dates and text in private per-paper state. Missing a delivery, changing the
weekdays, previewing or rebuilding never shifts the run. A locked edition keeps
its snapshot. Reject stale writes and invalidate stale proofs. Keep the serial
out of news ranking, AI briefs and headline puzzles. Include its length in the
next edition estimate. Both PDF and EPUB carry a section opening, book and author,
part number, optional closing lines from the preceding installment, and a
continuation or final signoff.

Check real EPUB extraction, safe text, time splits, date selection, stale writes,
stop, repeat builds and both outputs. Capture the running UI with fictional data
and a rendered issue.

## Completing 0.18

- Diary mode detects English day–month, month–day and ISO dates in headings
  and paragraph openings, including letters with a place or weekday prefix.
  Keep inline prose intact. Split at entries, preserve book order and group
  repeated dates. Map month and day to the first possible year from the chosen
  start, rolling through December and leap days. Ignore historical years for
  scheduling. Keep undated material with its entry or available for trimming.
  Show matches and let readers adjust them before saving. No silent fallback
  when nothing matches. Diary dates override normal weekdays.
- Offer an extractive recap, the existing closing lines, or neither. Select
  representative sentences in source order from the preceding scheduled day.
  Optional character cards remember recurring names, a supporting quote and
  the installment where the evidence came from. Only earlier scheduled days
  in the selected run can inform either feature. No outside lookup or model.
  Show these aids once per issue, in the saved schedule, EPUB and PDF. Existing
  runs retain their previous behavior. Allow changing the aids on a saved run.
- On the last scheduled day, offer a standalone commemorative EPUB for the
  current run. Include a custom cover, paper name, author, dates, linked contents,
  all selected installments in order and a closing imprint. Omit repeated
  reminders. Use the frozen text even when the original is gone. Check revision
  and eligibility on the backend. Never overwrite the original. Support desktop
  Save As and a download on the web. Export before stopping or replacing a run.
- Test ambiguous dates, year boundaries, same-day grouping, skipped parts,
  future-only information, legacy runs, locked editions, early and stale exports,
  EPUB structure and web path restrictions. Capture each new surface in PR 393.
