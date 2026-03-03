import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { lunarToSolar } from "@fullstackfamily/manseryeok";

export const TIMEZONE = "Asia/Seoul";
export const MAX_END_YEAR = 2050;
export const DEFAULT_CALENDAR_ID = "primary";
export const PRIVATE_PROP_KEY = "openclaw_key";
export const LIBRARY_NAME = "@fullstackfamily/manseryeok";
export const FAMILY_CALENDAR_ID = "family09625211215946104196@group.calendar.google.com";

type LunarDefinitionBase = {
  key: string;
  title: string;
  lunarMonth: number;
  lunarDay: number;
  isLeapMonth?: boolean;
  calendarId?: string;
};

export type BirthdayDefinition = LunarDefinitionBase & {
  name: string;
  birthYear: number;
};

export type AnniversaryDefinition = LunarDefinitionBase;

export type GeneratedItem = {
  kind: "birthday" | "anniversary";
  key: string;
  calendarId: string;
  year: number;
  lunar: {
    month: number;
    day: number;
    isLeapMonth: boolean;
  };
  solar: {
    date: string;
  };
  summary: string;
  privateProp: {
    key: typeof PRIVATE_PROP_KEY;
    value: string;
  };
  allDay: {
    start: string;
    end: string;
  };
};

export type ExportPayload = {
  meta: {
    generatedAt: string;
    account: string;
    startYear: number;
    endYear: number;
    library: typeof LIBRARY_NAME;
    timezone: typeof TIMEZONE;
    note: "all-day endDate is exclusive (end = start + 1 day)";
  };
  items: GeneratedItem[];
};

export const BIRTHDAYS: BirthdayDefinition[] = [
  {
    key: "mom",
    name: "엄마",
    title: "엄마 생신",
    birthYear: 1960,
    lunarMonth: 1,
    lunarDay: 4,
    calendarId: FAMILY_CALENDAR_ID,
  },
  {
    key: "dad",
    name: "아빠",
    title: "아빠 생신",
    birthYear: 1955,
    lunarMonth: 5,
    lunarDay: 22,
    calendarId: FAMILY_CALENDAR_ID,
  },
  {
    key: "dad_in_law",
    name: "장인어른",
    title: "장인어른 생신",
    birthYear: 1958,
    lunarMonth: 1,
    lunarDay: 28,
    calendarId: FAMILY_CALENDAR_ID,
  },
  {
    key: "mom_in_law",
    name: "장모님",
    title: "장모님 생신",
    birthYear: 1963,
    lunarMonth: 2,
    lunarDay: 27,
    calendarId: FAMILY_CALENDAR_ID,
  },
  {
    key: "grandma_in_law",
    name: "할머니",
    title: "할머니 생신",
    birthYear: 1937,
    lunarMonth: 1,
    lunarDay: 22,
    calendarId: FAMILY_CALENDAR_ID,
  },
];

export const ANNIVERSARIES: AnniversaryDefinition[] = [
  {
    key: "grandpa_memorial",
    title: "외할아버지 기일",
    lunarMonth: 4,
    lunarDay: 3,
    calendarId: FAMILY_CALENDAR_ID,
  },
  {
    key: "grandma_memorial",
    title: "외할머니 기일",
    lunarMonth: 10,
    lunarDay: 11,
    calendarId: FAMILY_CALENDAR_ID,
  },
];

type ParsedCliArgs = {
  startYear: number;
  endYear: number;
  exportPath?: string;
};

type GogEventsResponse = {
  events?: Array<Record<string, unknown>>;
};

export function parseCliArgs(argv: string[], now = new Date()): ParsedCliArgs {
  const positional: string[] = [];
  let exportPath: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--export") {
      const next = argv[index + 1];
      if (!next) {
        throw new Error("Missing value for --export");
      }
      exportPath = next;
      index += 1;
      continue;
    }

    positional.push(arg);
  }

  const currentYear = now.getUTCFullYear();
  const startYear = positional[0]
    ? parseYear(positional[0], "startYear")
    : currentYear;
  const endYear = positional[1]
    ? parseYear(positional[1], "endYear")
    : MAX_END_YEAR;

  validateYearRange(startYear, endYear);

  return { startYear, endYear, exportPath };
}

function parseYear(raw: string, label: string): number {
  const year = Number.parseInt(raw, 10);

  if (!Number.isInteger(year)) {
    throw new Error(`Invalid ${label}: ${raw}`);
  }

  return year;
}

function validateYearRange(startYear: number, endYear: number): void {
  if (startYear < 1900) {
    throw new Error("startYear must be 1900 or later");
  }

  if (endYear > MAX_END_YEAR) {
    throw new Error(`endYear must not exceed ${MAX_END_YEAR}`);
  }

  if (startYear > endYear) {
    throw new Error("startYear must be less than or equal to endYear");
  }
}

export function buildPrivatePropValue(
  kind: GeneratedItem["kind"],
  key: string,
  year: number,
): string {
  return kind === "birthday"
    ? `lunar_bday.${key}.${year}`
    : `lunar_anniv.${key}.${year}`;
}

export function buildBirthdayItem(
  definition: BirthdayDefinition,
  targetYear: number,
): GeneratedItem {
  const solarDate = convertLunarToSolarDate(
    targetYear,
    definition.lunarMonth,
    definition.lunarDay,
    definition.isLeapMonth ?? false,
  );
  const nth = targetYear - definition.birthYear;
  const summary =
    nth > 0 ? `${definition.name} ${nth}번째 생일` : `${definition.name} 생일`;

  return buildGeneratedItem(
    "birthday",
    definition,
    targetYear,
    solarDate,
    summary,
  );
}

export function buildAnniversaryItem(
  definition: AnniversaryDefinition,
  targetYear: number,
): GeneratedItem {
  const solarDate = convertLunarToSolarDate(
    targetYear,
    definition.lunarMonth,
    definition.lunarDay,
    definition.isLeapMonth ?? false,
  );

  return buildGeneratedItem(
    "anniversary",
    definition,
    targetYear,
    solarDate,
    definition.title,
  );
}

function buildGeneratedItem(
  kind: GeneratedItem["kind"],
  definition: LunarDefinitionBase,
  targetYear: number,
  solarDate: string,
  summary: string,
): GeneratedItem {
  return {
    kind,
    key: definition.key,
    calendarId: definition.calendarId ?? DEFAULT_CALENDAR_ID,
    year: targetYear,
    lunar: {
      month: definition.lunarMonth,
      day: definition.lunarDay,
      isLeapMonth: definition.isLeapMonth ?? false,
    },
    solar: {
      date: solarDate,
    },
    summary,
    privateProp: {
      key: PRIVATE_PROP_KEY,
      value: buildPrivatePropValue(kind, definition.key, targetYear),
    },
    allDay: {
      start: solarDate,
      end: addDays(solarDate, 1),
    },
  };
}

function convertLunarToSolarDate(
  lunarYear: number,
  lunarMonth: number,
  lunarDay: number,
  isLeapMonth: boolean,
): string {
  const result = lunarToSolar(lunarYear, lunarMonth, lunarDay, isLeapMonth);

  return formatDateParts(
    result.solar.year,
    result.solar.month,
    result.solar.day,
  );
}

function formatDateParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date
    .split("-")
    .map((value) => Number.parseInt(value, 10));
  const utcDate = new Date(Date.UTC(year, month - 1, day + days));

  return formatDateParts(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate(),
  );
}

export function buildExportPayload(
  startYear: number,
  endYear: number,
  birthdays: BirthdayDefinition[],
  anniversaries: AnniversaryDefinition[],
  account = process.env.GOG_ACCOUNT ?? "",
): ExportPayload {
  const items: GeneratedItem[] = [];

  for (let year = startYear; year <= endYear; year += 1) {
    for (const definition of birthdays) {
      items.push(buildBirthdayItem(definition, year));
    }

    for (const definition of anniversaries) {
      items.push(buildAnniversaryItem(definition, year));
    }
  }

  return {
    meta: {
      generatedAt: new Date().toISOString(),
      account,
      startYear,
      endYear,
      library: LIBRARY_NAME,
      timezone: TIMEZONE,
      note: "all-day endDate is exclusive (end = start + 1 day)",
    },
    items,
  };
}

export function buildExistsCheckArgs(
  item: GeneratedItem,
  account: string,
): string[] {
  return [
    ...buildCommonGogArgs(account),
    "calendar",
    "events",
    item.calendarId,
    "--from",
    item.allDay.start,
    "--to",
    item.allDay.end,
    "--private-prop-filter",
    `${item.privateProp.key}=${item.privateProp.value}`,
    "--max",
    "1",
  ];
}

export function buildCreateArgs(
  item: GeneratedItem,
  account: string,
): string[] {
  return [
    ...buildCommonGogArgs(account),
    "calendar",
    "create",
    item.calendarId,
    "--summary",
    item.summary,
    "--from",
    item.allDay.start,
    "--to",
    item.allDay.end,
    "--all-day",
    "--private-prop",
    `${item.privateProp.key}=${item.privateProp.value}`,
  ];
}

function buildCommonGogArgs(account: string): string[] {
  const args = ["--json", "--no-input"];

  if (account) {
    args.push("--account", account);
  }

  return args;
}

function execGog(args: string[]): string {
  try {
    return execFileSync("gog", args, {
      encoding: "utf8",
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const execError = error as NodeJS.ErrnoException & {
      stdout?: string | Buffer;
      stderr?: string | Buffer;
    };
    const stdout =
      typeof execError.stdout === "string" ? execError.stdout.trim() : "";
    const stderr =
      typeof execError.stderr === "string" ? execError.stderr.trim() : "";
    const parts = [`gog ${args.join(" ")} failed`];

    if (stderr) {
      parts.push(stderr);
    }

    if (stdout) {
      parts.push(stdout);
    }

    throw new Error(parts.join("\n"));
  }
}

function eventExists(item: GeneratedItem, account: string): boolean {
  const raw = execGog(buildExistsCheckArgs(item, account));
  const parsed = JSON.parse(raw) as GogEventsResponse;

  return Array.isArray(parsed.events) && parsed.events.length > 0;
}

function createEvent(item: GeneratedItem, account: string): void {
  execGog(buildCreateArgs(item, account));
}

function ensureAccountForCreate(): string {
  const account = process.env.GOG_ACCOUNT ?? "";

  if (!account) {
    throw new Error("GOG_ACCOUNT is required when creating calendar events");
  }

  return account;
}

function writeExportFile(pathname: string, payload: ExportPayload): void {
  const absolutePath = resolve(pathname);

  mkdirSync(dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

function logCreated(item: GeneratedItem): void {
  console.log(
    `[OK]   ${item.year} ${item.kind}:${item.key} ${item.summary} @ ${item.allDay.start}`,
  );
}

function logSkipped(item: GeneratedItem): void {
  console.log(`[SKIP] ${item.year} ${item.kind}:${item.key} (exists)`);
}

export async function run(argv: string[]): Promise<void> {
  const { startYear, endYear, exportPath } = parseCliArgs(argv);
  const payload = buildExportPayload(
    startYear,
    endYear,
    BIRTHDAYS,
    ANNIVERSARIES,
  );

  if (exportPath) {
    writeExportFile(exportPath, payload);
    console.log(`Wrote ${exportPath} (${payload.items.length} items)`);
    return;
  }

  const account = ensureAccountForCreate();

  for (const item of payload.items) {
    if (eventExists(item, account)) {
      logSkipped(item);
      continue;
    }

    createEvent(item, account);
    logCreated(item);
  }
}

const isMainModule =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  run(process.argv.slice(2)).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}
