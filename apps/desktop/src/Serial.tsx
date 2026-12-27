// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useState } from "react";
import { api } from "./api";
import type { PenProps } from "./EditorsPen";
import { DATE_LOCALE, useI18n } from "./i18n";
import { validDates, type Run, type SerialAction } from "./serialPlan";
import type { CatalogEntry } from "./types";
import "./serial.css";

export function Serial({ paper, next, disabled, onSaved }: Omit<PenProps, "config">) {
  const { t, locale } = useI18n();
  const [books, setBooks] = useState<CatalogEntry[]>([]);
  const [active, setActive] = useState<Run>();
  const [draft, setDraft] = useState<Run>();
  const [path, setPath] = useState("");
  const [start, setStart] = useState(next.date);
  const [minutes, setMinutes] = useState(0);
  const [first, setFirst] = useState(0);
  const [last, setLast] = useState(0);
  const [dates, setDates] = useState<string[]>([]);
  const [previous, setPrevious] = useState(true);
  const [selected, select] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all([api.dailySerial(paper, {kind:"read"}), api.libraryCatalog(null)]).then(([run, catalog]) => {
      if (!live) return;
      const list = catalog.entries.filter(b => /\.epub$/i.test(b.path));
      setBooks(list);
      setPath(list[0]?.path ?? "");
      show(run);
    }, e => { if (live) setError(String(e)); });
    return () => { live = false; };
  }, [paper]);

  function show(run: Run) {
    setActive(run);
    setDraft(undefined);
    const upcoming = run.parts.findIndex(p => p.date >= next.date);
    select(upcoming < 0 ? Math.max(0, run.parts.length - 1) : upcoming);
    setConfirm(false);
  }

  async function request(change: SerialAction) {
    setBusy(true);
    setError("");
    try {
      const run = await api.dailySerial(paper, change);
      if (change.kind === "prepare" && !change.selection) {
        setDraft(run);
        setDates(run.parts.map(p => p.date));
        setFirst(0);
        setLast(run.parts.length - 1);
        select(0);
        setConfirm(false);
      } else {
        show(run);
        onSaved();
      }
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }

  if (!active) return error ? <p role="alert">{error}</p> : <p role="status">{t("proof.loading")}</p>;
  const prepare = {kind:"prepare", path, start, minutes} as const;
  const run = draft ?? active;
  const rows = draft ? draft.parts.slice(first, last + 1) : active.parts;
  const chosen = dates.slice(0, rows.length);
  const valid = validDates(chosen, start);
  const part = rows[selected];
  const format = (date: string) => date && new Date(date + "T12:00:00").toLocaleDateString(DATE_LOCALE[locale], {month:"short", day:"numeric", year:"numeric"});
  const hasRun = active.parts.length > 0;
  const status = draft ? t("serial.preview") : (rows.at(-1)?.date ?? "") < next.date ? t("serial.finished") : t("serial.scheduled");
  return <section className="pen serial">
    <header className="pen-row"><div><small>{next.date}</small><h2>{t("serial.title")}</h2></div>
      {hasRun && !draft && <button disabled={busy || disabled} onClick={() => confirm ? request({kind:"stop", revision:active.revision}) : setConfirm(true)}>{t(confirm ? "serial.confirm" : "serial.stop")}</button>}
      {(draft || confirm) && <button disabled={busy} onClick={() => {show(active); setError("");}}>{t("serial.cancel")}</button>}
    </header>
    {error && <p role="alert">{error}</p>}
    <fieldset disabled={busy || disabled}>
      {!draft && (books.length ? <div className="serial-form">
        <label>{t("serial.book")}<select value={path} onChange={e => setPath(e.target.value)}>{books.map(b => <option key={b.path} value={b.path}>{b.title} · {b.authors.join(", ")}</option>)}</select></label>
        <label>{t("serial.start")}<input type="date" min={next.date} value={start} onChange={e => setStart(e.target.value)} /></label>
        <label>{t("serial.pace")}<select value={minutes} onChange={e => setMinutes(+e.target.value)}>{[0,5,10,15,20,30].map(n => <option key={n} value={n}>{n ? n+" min" : t("serial.chapter")}</option>)}</select></label>
        <button className="primary" disabled={start < next.date} onClick={() => request(prepare)}>{t("serial.preview")}</button>
      </div> : <p>{t("serial.empty")}</p>)}
      {draft && <div className="serial-form">
        <label>{t("serial.first")}<select value={first} onChange={e => { setFirst(+e.target.value); select(0); }}>{draft.parts.map((p,i) => <option key={i} value={i} disabled={i > last}>{i+1} · {p.heading}</option>)}</select></label>
        <label>{t("serial.last")}<select value={last} onChange={e => { setLast(+e.target.value); select(0); }}>{draft.parts.map((p,i) => <option key={i} value={i} disabled={i < first}>{i+1} · {p.heading}</option>)}</select></label>
        <label><input type="checkbox" checked={previous} onChange={e => setPrevious(e.target.checked)}/> {t("serial.previous")}</label>
        <button className="primary" disabled={!valid} onClick={() => request({...prepare, selection:{first, dates:chosen, previous, revision:draft.revision, fingerprint:draft.fingerprint}})}>{t(hasRun ? "serial.replace" : "serial.save")}</button>
      </div>}
      {draft && <p role="status">{t(valid ? "serial.hint" : "serial.invalid")}</p>}
      {part ? <div className="serial-grid">
        <div className="serial-index"><small>{status} · {rows.length}</small>
          {rows.map((p,i) => <div key={i} className={i === selected ? "current" : ""}>
            <button aria-pressed={i===selected} onClick={() => select(i)}><strong>{i+1}. {p.heading}</strong><span>{draft ? "" : format(p.date)+" · "}{p.minutes} min</span></button>
            {draft && <input aria-label={p.heading+" · "+(i+1)} type="date" min={start} value={dates[i]} onFocus={() => select(i)} onChange={e => setDates(dates.map((d,j) => i===j ? e.target.value : d))}/>}
          </div>)}
        </div>
        <article><small>{format(draft ? dates[selected] : part.date)} · {selected+1} / {rows.length}</small>
          <h3>{run.title}</h3><em>{run.author}</em><div>❦</div>
          <h4>{part.heading}</h4><p>{part.opening}</p>
        </article>
      </div> : <div className="pen-empty"><span>❦</span><h3>{t("serial.chapter")}</h3><p>{t("serial.intro")}</p></div>}
    </fieldset>
  </section>;
}
