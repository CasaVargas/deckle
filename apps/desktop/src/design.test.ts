// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, test } from "vitest";
import { isSunday, matches, names, original, presets, styleFor } from "./design";
import type { DailyConfig } from "./types";

test("the issue date chooses Sunday independent of local time", () => {
  expect(isSunday("2026-12-20")).toBe(true);
  expect(isSunday("2026-12-21")).toBe(false);
  expect(isSunday("2026-12-19")).toBe(false);
});

test("Sunday inherits the paper until given its own design", () => {
  const cfg = {} as DailyConfig;
  expect(styleFor(cfg, true)).toEqual(original);
  cfg.design = presets.local;
  expect(styleFor(cfg, true)).toEqual(presets.local);
  cfg.sunday_design = presets.review;
  cfg.design = presets.morning;
  expect(styleFor(cfg, false)).toEqual(presets.morning);
  expect(styleFor(cfg, true)).toEqual(presets.review);
  delete cfg.sunday_design;
  expect(styleFor(cfg, true)).toEqual(presets.morning);
});

test("presets are distinct and a custom treatment clears the selection", () => {
  for (const name of names) {
    expect(names.filter(k => matches(presets[name], presets[k]))).toEqual([name]);
  }
  expect(matches({ ...presets.financial, pictures: "original" }, presets.financial)).toBe(false);
  expect(matches({ ...presets.local, face: undefined }, presets.local)).toBe(false);
});

test("story styles distinguish presets and the original settings stay conservative", () => {
  expect(original).toMatchObject({ opening: "plain", quotes: "ruled", separator: "line" });
  expect(presets.review).toMatchObject({ opening: "dropcap", quotes: "display", separator: "ornament" });
  for (const field of ["opening", "quotes", "separator"] as const) {
    expect(matches({ ...presets.review, [field]: original[field] }, presets.review)).toBe(false);
  }
});
