// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef, useState, type ReactNode } from "react";
import LivePreview from "./LivePreview";
import { DATE_LOCALE, useI18n } from "./i18n";
import { loadMastheadFonts } from "./mastheadFonts";
import { faceFamily, mastheadChoice } from "./mastheadView";
import type { EditionChange, EditionStory, NextPaper, Tile } from "./types";

const same = (a: EditionStory | null, b: EditionStory | null) =>
  !!a && !!b && a.section === b.section && a.id === b.id;

interface Props {
  next: NextPaper | null;
  paper?: string | null;
  masthead?: string;
  locked: boolean;
  onChange: (change: EditionChange) => void;
  onSections: () => void;
  children: ReactNode;
}

export default function TomorrowsPaper({ next, paper = null, masthead, locked, onChange, onSections, children }: Props) {
  const { t, locale } = useI18n();
  const [live, setLive] = useState(false);
  const [unlisted, setUnlisted] = useState(false);
  const [selection, select] = useState<EditionStory | null>(null);
  const editor = useRef<HTMLDivElement>(null);
  useEffect(loadMastheadFonts, []);
  const face = mastheadChoice(masthead);
  const stories = next?.tiles.filter((tile) => tile.story) ?? [];
  const late = next?.tiles.filter((tile) => tile.dashed) ?? [];
  const lead = next?.lead;
  const inside = next?.inside ?? [];
  const editable = [lead, ...stories, ...inside].filter((tile): tile is Tile => !!tile?.story);
  const selected = unlisted && live ? null : editable.find((tile) => same(tile.story, selection)) ?? lead;
  const story = selected?.story;
  const edits = next?.edits;
  const changed = edits && (edits.lead || edits.omitted.length > 0 || edits.limit !== null);
  const pinned = same(edits?.lead ?? null, lead?.story ?? null);
  const language = DATE_LOCALE[locale];
  const family = `${faceFamily(face === "file" ? "consent" : face)}, ui-serif, Georgia, serif`;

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
            <div className="proof-mode seg">
              <button className={live ? "" : "on"} aria-pressed={!live} onClick={() => { setLive(false); setUnlisted(false); }}>{t("proof.headlines")}</button>
              <button className={live ? "on" : ""} aria-pressed={live} disabled={locked && !live} onClick={() => setLive(true)}>{t("proof.live")}</button>
            </div>
            {live ? (
              <LivePreview paper={paper} next={next} face={family} onSelect={(item) => {
                setUnlisted(!editable.some((tile) => same(tile.story, item)));
                select(item);
              }} />
            ) : <>
              <article className="front">
                <div className="ears"><span>№ {next.number}</span><span>{next.place}</span></div>
                <div className="masthead-name" style={{ fontFamily: family }}>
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
            </>}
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
              {changed && <button className="link" disabled={locked} onClick={() => { setUnlisted(false); select(null); onChange("reset"); }}>{t("edition.reset")}</button>}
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
                <p className="small muted">{t(live ? "proof.hint" : "edition.hint")}</p>
                {live && editable.length > 0 && (
                  <select className="proof-picker" aria-label={t("proof.story")} value={selected ? editable.indexOf(selected) : -1}
                    onChange={(event) => { setUnlisted(false); select(editable[Number(event.target.value)].story); }}>
                    {unlisted && <option disabled value={-1}>{t("proof.story")}</option>}
                    {editable.map((tile, i) => <option key={i} value={i}>{tile.kicker} · {tile.story?.title}</option>)}
                  </select>
                )}
                {edits.lead && !pinned && <p className="small" role="status">{t("edition.fallback")}</p>}
                {unlisted && live && <p role="status">{t("proof.missing")}</p>}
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
