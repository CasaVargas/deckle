// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, test } from "vitest";
import { calendarMonths, validDates } from "./serialPlan";

test("diary entries can share a day but cannot run backwards", () => {
  const day = "2027-05-03";
  expect(validDates([day, day, "2027-05-06"], day)).toBe(true);
  for (const dates of [[], [""], ["2027-05-02"], ["2027-05-06", day]]) {
    expect(validDates(dates, day)).toBe(false);
  }
});

test("calendar retains all installments across repeated dates and years", () => {
  const m = calendarMonths(["2027-05-03", "2027-05-03", "2027-06-01", "2028-05-03"]);
  expect([...m.keys()]).toEqual(["2027-05", "2027-06", "2028-05"]);
  expect(m.get("2027-05")?.get(3)).toEqual([0, 1]);
  expect(m.get("2028-05")?.get(3)).toEqual([3]);
});
