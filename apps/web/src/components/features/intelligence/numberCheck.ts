/**
 * Deterministic critical-fact check for Furrow AI rewrites (blueprint §6.5).
 *
 * Extracts money (₹ / INR / Rs / $ / € with Indian or western grouping and
 * lakh / crore / k / million multipliers), percentages, durations, dates and
 * plain numbers from two passages and reports what was preserved, reformatted,
 * changed, dropped or introduced.
 *
 * This is a number-preserving check only. It cannot prove semantic
 * equivalence, so the UI always pairs it with human review.
 */

export type FactKind = "money" | "number" | "percent" | "duration" | "date";

export interface Fact {
  kind: FactKind;
  /** Exact text as written. */
  raw: string;
  /** Start offset in the passage. */
  index: number;
  /** Numeric value (money / number / percent / duration). Dates use NaN. */
  value: number;
  /** ISO currency code for money, otherwise null. */
  currency: string | null;
  /** Duration unit (day / week / month / year / hour / minute). */
  unit: string | null;
  /** Canonical key used for comparison, e.g. "INR:450000", "date:2026-04-01". */
  key: string;
  /** Human-readable normalised form, e.g. "INR 4,50,000". */
  normalized: string;
}

export type FactStatus = "preserved" | "reformatted" | "changed" | "missing" | "added";

export interface FactComparison {
  status: FactStatus;
  before: Fact | null;
  after: Fact | null;
  /** Short explanation for anything that is not "preserved". */
  note: string | null;
}

export interface NumberCheckResult {
  /** True when every source fact survives (exactly or reformatted) and nothing new is introduced. */
  ok: boolean;
  items: FactComparison[];
  counts: Record<FactStatus, number>;
}

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;
const MONTH_RE =
  "(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const AMOUNT = "(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)";
const MULT = "([Ll]akhs?|[Ll]acs?|[Cc]rores?|[Cc]r|mn|[Mm]illion|[Bb]illion|bn|[Tt]housand|k|K|L|M|B)";
const CURRENCY = "(₹|INR|Rs\\.?|\\$|USD|€|EUR|£|GBP)";

const MULTIPLIERS: Record<string, number> = {
  lakh: 1e5,
  lakhs: 1e5,
  lac: 1e5,
  lacs: 1e5,
  l: 1e5,
  crore: 1e7,
  crores: 1e7,
  cr: 1e7,
  thousand: 1e3,
  k: 1e3,
  million: 1e6,
  mn: 1e6,
  m: 1e6,
  billion: 1e9,
  bn: 1e9,
  b: 1e9,
};

const CURRENCY_CODE: Record<string, string> = {
  "₹": "INR",
  inr: "INR",
  rs: "INR",
  "rs.": "INR",
  rupees: "INR",
  $: "USD",
  usd: "USD",
  "€": "EUR",
  eur: "EUR",
  "£": "GBP",
  gbp: "GBP",
};

const DURATION_UNITS: Record<string, string> = {
  day: "day",
  days: "day",
  "business day": "business day",
  "business days": "business day",
  "working day": "business day",
  "working days": "business day",
  "business hour": "business hour",
  "business hours": "business hour",
  second: "second",
  seconds: "second",
  sec: "second",
  secs: "second",
  week: "week",
  weeks: "week",
  month: "month",
  months: "month",
  year: "year",
  years: "year",
  hour: "hour",
  hours: "hour",
  hr: "hour",
  hrs: "hour",
  minute: "minute",
  minutes: "minute",
  min: "minute",
  mins: "minute",
};

const DURATION_RE =
  "business days?|working days?|business hours?|days?|weeks?|months?|years?|hours?|hrs?|minutes?|mins?|seconds?|secs?";

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  eighteen: 18,
  twenty: 20,
  thirty: 30,
  sixty: 60,
  ninety: 90,
};

/** Parse "4,50,000" / "450,000" / "4.5" → number. Indian and western grouping both strip cleanly. */
export function parseAmount(s: string): number {
  return Number(s.replace(/,/g, ""));
}

/** Format with Indian digit grouping (4,50,000). */
export function formatIndian(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function mult(token: string | undefined): number {
  if (!token) return 1;
  return MULTIPLIERS[token.toLowerCase()] ?? 1;
}

function currencyCode(token: string | undefined): string | null {
  if (!token) return null;
  return CURRENCY_CODE[token.toLowerCase()] ?? CURRENCY_CODE[token] ?? null;
}

function monthIndex(token: string): number {
  return MONTHS.indexOf(token.slice(0, 3).toLowerCase() as (typeof MONTHS)[number]) + 1;
}

const pad = (n: number) => String(n).padStart(2, "0");

function fyYear(y: string): string {
  return y.length === 2 ? `20${y}` : y;
}

interface Pattern {
  kind: FactKind;
  re: RegExp;
  build: (m: RegExpMatchArray) => Omit<Fact, "raw" | "index" | "kind"> | null;
}

const NUM_LOOKBEHIND = "(?<![\\w.,/-])";

const PATTERNS: Pattern[] = [
  // ---- dates (claimed first so "1 April 2026" isn't read as numbers)
  {
    kind: "date",
    re: /\b(\d{4})-(\d{2})-(\d{2})\b/g,
    build: (m) => dateFact(`${m[1]}-${m[2]}-${m[3]}`),
  },
  {
    kind: "date",
    re: new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}\\.?,?\\s+(\\d{4})\\b`, "gi"),
    build: (m) => dateFact(`${m[3]}-${pad(monthIndex(m[2]!))}-${pad(Number(m[1]))}`),
  },
  {
    kind: "date",
    re: new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "gi"),
    build: (m) => dateFact(`${m[3]}-${pad(monthIndex(m[1]!))}-${pad(Number(m[2]))}`),
  },
  {
    // Day-first numeric dates (Indian convention): 01/04/2026, 1.4.2026
    kind: "date",
    re: /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/g,
    build: (m) => {
      const d = Number(m[1]);
      const mo = Number(m[2]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
      return dateFact(`${m[3]}-${pad(mo)}-${pad(d)}`);
    },
  },
  {
    kind: "date",
    re: new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{4})\\b`, "gi"),
    build: (m) => dateFact(`${m[2]}-${pad(monthIndex(m[1]!))}`),
  },
  {
    kind: "date",
    re: /\bQ([1-4])\s*(?:FY\s*'?(\d{2}(?:\d{2})?))?\b/g,
    build: (m) => dateFact(m[2] ? `Q${m[1]} FY${fyYear(m[2]).slice(2)}` : `Q${m[1]}`),
  },
  {
    kind: "date",
    re: /\bFY\s*'?(\d{2}(?:\d{2})?)(?:\s*[-–/]\s*(\d{2}(?:\d{2})?))?\b/g,
    build: (m) => dateFact(m[2] ? `FY${fyYear(m[1]!).slice(2)}-${fyYear(m[2]).slice(2)}` : `FY${fyYear(m[1]!).slice(2)}`),
  },
  // ---- money: currency prefix
  {
    kind: "money",
    re: new RegExp(`${CURRENCY}\\s?${AMOUNT}(?:\\s?${MULT}\\b)?`, "g"),
    build: (m) => moneyFact(parseAmount(m[2]!) * mult(m[3]), currencyCode(m[1])),
  },
  // ---- money: currency suffix ("4.5 lakh INR", "12 crore rupees")
  {
    kind: "money",
    re: new RegExp(`${NUM_LOOKBEHIND}${AMOUNT}(?:\\s?${MULT})?\\s?(INR|USD|EUR|GBP|rupees)\\b`, "gi"),
    build: (m) => moneyFact(parseAmount(m[1]!) * mult(m[2]), currencyCode(m[3])),
  },
  // ---- percent
  {
    kind: "percent",
    re: new RegExp(`${NUM_LOOKBEHIND}(\\d+(?:\\.\\d+)?)\\s?(?:%|per\\s?cent\\b|percent\\b)`, "gi"),
    build: (m) => {
      const v = Number(m[1]);
      return { value: v, currency: null, unit: "%", key: `percent:${v}`, normalized: `${v}%` };
    },
  },
  // ---- durations ("30-day", "4 business hours")
  {
    kind: "duration",
    re: new RegExp(`${NUM_LOOKBEHIND}(\\d+(?:\\.\\d+)?)[\\s-]?(${DURATION_RE})\\b`, "gi"),
    build: (m) => durationFact(Number(m[1]), m[2]!),
  },
  // ---- durations written as words, optionally with digits in brackets ("twelve (12) months", "three months")
  {
    kind: "duration",
    re: new RegExp(
      `\\b(${Object.keys(WORD_NUMBERS).join("|")})(?:\\s*\\((\\d+)\\))?[\\s-](${DURATION_RE})\\b`,
      "gi",
    ),
    build: (m) => durationFact(m[2] ? Number(m[2]) : WORD_NUMBERS[m[1]!.toLowerCase()]!, m[3]!),
  },
  // ---- bare years ("in 2025", "second half of 2027")
  {
    kind: "date",
    re: /(?<![\w.,/-])((?:19|20)\d{2})(?![\d,%]|\.\d)/g,
    build: (m) => dateFact(m[1]!),
  },
  // ---- plain numbers, optionally scaled ("4.5 lakh", "142").
  // Skips version / standard identifiers (SAML 2.0, TLS 1.2, ISO/IEC 27001, AES-256) and "24×7".
  {
    kind: "number",
    re: new RegExp(
      `${NUM_LOOKBEHIND}(?<!\\b(?:[A-Z]{2,}|OAuth|ISO/IEC)[\\s-])(?<!\\d[×x])${AMOUNT}(?![×x]\\d)(?:\\s?${MULT}\\b)?`,
      "g",
    ),
    build: (m) => {
      const v = parseAmount(m[1]!) * mult(m[2]);
      if (!Number.isFinite(v)) return null;
      return { value: v, currency: null, unit: null, key: `amount:${round(v)}`, normalized: formatIndian(v) };
    },
  },
];

function durationFact(v: number, unitRaw: string): Omit<Fact, "raw" | "index" | "kind"> {
  const unit = DURATION_UNITS[unitRaw.toLowerCase().replace(/\s+/g, " ")] ?? unitRaw.toLowerCase();
  return {
    value: v,
    currency: null,
    unit,
    key: `duration:${v}:${unit}`,
    normalized: `${v} ${unit}${v === 1 ? "" : "s"}`,
  };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function dateFact(norm: string): Omit<Fact, "raw" | "index" | "kind"> {
  return { value: Number.NaN, currency: null, unit: null, key: `date:${norm}`, normalized: norm };
}

function moneyFact(v: number, currency: string | null): Omit<Fact, "raw" | "index" | "kind"> | null {
  if (!Number.isFinite(v)) return null;
  return {
    value: v,
    currency,
    unit: null,
    key: `amount:${round(v)}`,
    normalized: `${currency ?? ""} ${formatIndian(v)}`.trim(),
  };
}

/** Extract every critical fact from a passage, in reading order. */
export function extractFacts(text: string): Fact[] {
  const claimed: Array<[number, number]> = [];
  const out: Fact[] = [];
  const overlaps = (s: number, e: number) => claimed.some(([a, b]) => s < b && e > a);

  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    for (const m of text.matchAll(p.re)) {
      const start = m.index ?? 0;
      const raw = m[0].trim();
      const end = start + m[0].length;
      if (!raw || overlaps(start, end)) continue;
      const built = p.build(m);
      if (!built) continue;
      claimed.push([start, end]);
      out.push({ kind: p.kind, raw, index: start, ...built });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

const family = (k: FactKind) => (k === "money" || k === "number" ? "amount" : k);

function sameValue(a: Fact, b: Fact): boolean {
  return family(a.kind) === family(b.kind) && a.key === b.key;
}

function describeCurrencyDrift(a: Fact, b: Fact): string | null {
  if (a.currency === b.currency) return null;
  if (a.currency && !b.currency) return `Currency dropped (${a.currency} → none)`;
  if (!a.currency && b.currency) return `Currency added (none → ${b.currency})`;
  return `Currency changed (${a.currency} → ${b.currency})`;
}

/**
 * Compare the critical facts of an original passage and its rewrite.
 * Matching is by canonical value, so "₹4,50,000" ↔ "₹4.5 lakh" is a reformat,
 * while "₹4,50,000" ↔ "4.5 lakh" (currency lost) or "₹45 lakh" is a change.
 */
export function compareFacts(before: string, after: string): NumberCheckResult {
  const a = extractFacts(before);
  const b = extractFacts(after);
  const usedB = new Set<number>();
  const items: FactComparison[] = [];
  const pendingA: Fact[] = [];

  // 1) value matches (exact text first, then reformatted)
  for (const fa of a) {
    let j = b.findIndex((fb, i) => !usedB.has(i) && sameValue(fa, fb) && fa.raw === fb.raw);
    if (j < 0) j = b.findIndex((fb, i) => !usedB.has(i) && sameValue(fa, fb));
    if (j < 0) {
      pendingA.push(fa);
      continue;
    }
    usedB.add(j);
    const fb = b[j]!;
    const drift = describeCurrencyDrift(fa, fb);
    if (drift) items.push({ status: "changed", before: fa, after: fb, note: drift });
    else if (fa.raw === fb.raw) items.push({ status: "preserved", before: fa, after: fb, note: null });
    else items.push({ status: "reformatted", before: fa, after: fb, note: `Same value, written as “${fb.raw}”` });
  }

  // 2) pair leftovers of the same family in reading order → changed; else missing
  for (const fa of pendingA) {
    const j = b.findIndex((fb, i) => !usedB.has(i) && family(fb.kind) === family(fa.kind));
    if (j >= 0) {
      usedB.add(j);
      const fb = b[j]!;
      items.push({ status: "changed", before: fa, after: fb, note: `Value changed: ${fa.normalized} → ${fb.normalized}` });
    } else {
      items.push({ status: "missing", before: fa, after: null, note: `“${fa.raw}” is not in the rewrite` });
    }
  }

  // 3) anything else in the rewrite was introduced
  b.forEach((fb, i) => {
    if (!usedB.has(i)) items.push({ status: "added", before: null, after: fb, note: `“${fb.raw}” is new — not in the source` });
  });

  const order = (c: FactComparison) => (c.before ?? c.after)!.index + (c.before ? 0 : 1e6);
  items.sort((x, y) => order(x) - order(y));

  const counts: Record<FactStatus, number> = { preserved: 0, reformatted: 0, changed: 0, missing: 0, added: 0 };
  for (const it of items) counts[it.status] += 1;
  const ok = counts.changed === 0 && counts.missing === 0 && counts.added === 0;
  return { ok, items, counts };
}
