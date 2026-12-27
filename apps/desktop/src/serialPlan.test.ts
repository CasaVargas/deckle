// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, test } from "vitest";
import { validDates } from "./serialPlan";

test("diary entries can share a day but cannot run backwards", () => {
  const day = "2027-05-03";
  expect(validDates([day, day, "2027-05-06"], day)).toBe(true);
  for (const dates of [[], [""], ["2027-05-02"], ["2027-05-06", day]]) {
    expect(validDates(dates, day)).toBe(false);
  }
});
