// SPDX-License-Identifier: GPL-3.0-or-later
export interface Run {
  revision: number;
  fingerprint: string;
  title: string;
  author: string;
  previous: boolean;
  recap: boolean;
  cards: boolean;
  complete: boolean;
  parts: {
    detected: boolean;
    source: string;
    guide: { ai: boolean; fallback: boolean; recap: string; cards: { name: string; part: number; quote: string }[] };
    date: string;
    heading: string;
    opening: string;
    minutes: number;
  }[];
}

export type SerialAction =
  | { kind: "read" }
  | { kind: "summary"; revision: number; index: number; restore: boolean }
  | { kind: "stop"; revision: number }
  | { kind: "aids"; revision: number; previous: boolean; recap: boolean; cards: boolean }
  | {
      kind: "prepare";
      diary: boolean;
      book_order: boolean;
      path: string;
      start: string;
      minutes: number;
      selection?: {
        revision: number;
        fingerprint: string;
        first: number;
        dates: string[];
        previous: boolean;
        recap: boolean;
        cards: boolean;
      };
    };

export function validDates(dates: string[], start: string) {
  return dates.length > 0 && dates.every((d, i) => d >= (dates[i - 1] ?? start) && d.length === 10);
}

export function calendarMonths(dates: string[]) {
  const months = new Map<string, Map<number, number[]>>();
  dates.forEach((date, index) => {
    const key = date.slice(0, 7);
    if (!months.has(key)) months.set(key, new Map());
    const days = months.get(key)!;
    const day = Number(date.slice(8));
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push(index);
  });
  return months;
}
