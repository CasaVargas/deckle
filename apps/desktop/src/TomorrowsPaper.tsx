// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DATE_LOCALE, useI18n } from "./i18n";
import { loadMastheadFonts } from "./mastheadFonts";
import { faceFamily, mastheadChoice } from "./mastheadView";
import type { EditionChange, EditionStory, NextPaper, Tile } from "./types";

const same = (a: EditionStory | null, b: EditionStory | null) =>
  !!a && !!b && a.section === b.section && a.id === b.id;

interface Props {
  next: NextPaper | null;
  masthead?: string;
  locked: boolean;
  onChange: (change: EditionChange) => void;
  onSections: () => void;
  children: ReactNode;
}

export default function TomorrowsPaper({ next, masthead, locked, onChange, onSections, children }: Props) {
  const { t, locale } = useI18n();
  const [selection, select] = useState<EditionStory | null>(null);
  const editor = useRef<HTMLDivElement>(null);
  useEffect(loadMastheadFonts, []);
  const face = mastheadChoice(masthead);
  const stories = next?.tiles.filter((tile) => tile.story) ?? [];
  const late = next?.tiles.filter((tile) => tile.dashed) ?? [];
  const lead = next?.lead;
  const inside = next?.inside ?? [];
  const selected = [lead, ...stories, ...inside].find((tile) => same(tile?.story ?? null, selection)) ?? lead;
  const story = selected?.story;
  const edits = next?.edits;
  const changed = edits && (edits.lead || edits.omitted.length > 0 || edits.limit !== null);
  const pinned = same(edits?.lead ?? null, lead?.story ?? null);
  const language = DATE_LOCALE[locale];

  function headline(tile: Tile) {
    const item = tile.story;
    if (!item) return null;
    return (
      <button
        className={tile === lead ? "headline lead" : "headline"}
        key={JSON.stringify([item.section, item.id])}
        aria-pressed={tile === selected}
        onClick={() => {
          select(item);
          requestAnimationFrame(() => editor.current?.scrollIntoView({ block: "nearest" }));
        }}
      >
        <span>{tile.kicker}</span>
        {tile.title}
      </button>
    );
  }

  return (
    <div className="edition-desk">
      <section className="tomorrow" id="tomorrows-paper" aria-label={t("edition.next")}>
        {next && (
          <>
            <article className="front">
              <div className="ears"><span>№ {next.number}</span><span>{next.place}</span></div>
              <div className="masthead-name" style={{ fontFamily: `${faceFamily(face === "file" ? "consent" : face)}, ui-serif, Georgia, serif` }}>
                {next.paper}
              </div>
              <div className="dateband">
                {new Date(next.date + "T00:00:00Z").toLocaleDateString(language, { dateStyle: "full", timeZone: "UTC" })}
              </div>
              {lead && headline(lead)}
              <div className="tiles">{stories.map(headline)}</div>
              {(next.weather || late.length > 0) && (
                <div className="late-slots">
                  {next.weather && <span>{t("edition.weather")}</span>}
                  {late.map((tile, i) => <span key={i}>{tile.kicker}</span>)}
                </div>
              )}
            </article>
            {inside.length > 0 && (
              <details className="edition-inside">
                <summary>{t("edition.more", { count: inside.length })}</summary>
                {inside.map(headline)}
              </details>
            )}
            <div className="edition-foot small muted">
              {next.checked ? t("edition.checked", { time: new Date(next.checked).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }) }) : t("edition.unchecked")}
              <button className="link" onClick={onSections}>{t("edition.sections")}</button>
            </div>
          </>
        )}
      </section>
      <div className="daily-side">
        {next && edits && (
          <div className="edition-editor" ref={editor}>
            <div className="edition-foot">
              <h2 className="daily-h2" aria-live="polite">{t("edition.pages", { count: next.pages })}</h2>
              {changed && <button className="link" disabled={locked} onClick={() => { select(null); onChange("reset"); }}>{t("edition.reset")}</button>}
            </div>
            {next.editError ? <p role="alert">{next.editError}</p> : (
              <fieldset disabled={locked}>
                <form
                  key={edits.limit ?? "auto"}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const value = new FormData(event.currentTarget).get("limit");
                    onChange({ limit: value ? Number(value) : null });
                  }}
                >
                  <label>{t("edition.limit")}
                    <input name="limit" type="number" min="1" max="999" defaultValue={edits.limit ?? ""} placeholder="∞" />
                  </label>
                  <button className="ghost">{t("edition.apply")}</button>
                </form>
                <p className="small muted">{t("edition.hint")}</p>
                {edits.lead && !pinned && <p className="small" role="status">{t("edition.fallback")}</p>}
                {story && (
                  <div className="edition-selection">
                    <span className="small muted">{selected === lead ? t("edition.lead") : selected?.kicker}</span>
                    <h3>{story.title}</h3>
                    {(selected !== lead || !pinned) && (
                      <button className="primary" onClick={() => onChange({ lead: story })}>
                        {t(selected === lead ? "edition.keep" : "edition.promote")}
                      </button>
                    )}
                    <button className="ghost" onClick={() => onChange({ omit: story })}>{t("edition.omit")}</button>
                  </div>
                )}
                {edits.lead && <button className="link" onClick={() => onChange("automatic")}>{t("edition.auto")}</button>}
                {edits.omitted.map((item, i) => (
                  <div className="edition-foot omitted small" key={i}>
                    <span>{item.title}</span>
                    <button className="link" onClick={() => onChange({ restore: item })}>{t("edition.restore")}</button>
                  </div>
                ))}
              </fieldset>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
