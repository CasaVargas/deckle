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
    guide: { recap: string; cards: { name: string; part: number; quote: string }[] };
    date: string;
    heading: string;
    opening: string;
    minutes: number;
  }[];
}

export type SerialAction =
  | { kind: "read" }
  | { kind: "stop"; revision: number }
  | { kind: "aids"; revision: number; previous: boolean; recap: boolean; cards: boolean }
  | {
      kind: "prepare";
      diary: boolean;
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
