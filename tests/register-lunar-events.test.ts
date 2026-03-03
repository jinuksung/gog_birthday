import assert from "node:assert/strict";

import {
  buildBirthdayItem,
  buildCreateArgs,
  buildExportPayload,
  buildExistsCheckArgs,
  buildPrivatePropValue,
  parseCliArgs,
  type AnniversaryDefinition,
  type BirthdayDefinition
} from "../scripts/register-lunar-events.ts";

function runTest(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    throw error;
  }
}

runTest("parseCliArgs uses current year and default end year", () => {
  const parsed = parseCliArgs([], new Date("2028-05-01T00:00:00Z"));

  assert.equal(parsed.startYear, 2028);
  assert.equal(parsed.endYear, 2050);
  assert.equal(parsed.exportPath, undefined);
});

runTest("parseCliArgs parses export path and rejects end year above 2050", () => {
  const parsed = parseCliArgs(
    ["2026", "2030", "--export", "out/lunar-preview.json"],
    new Date("2028-05-01T00:00:00Z")
  );

  assert.equal(parsed.startYear, 2026);
  assert.equal(parsed.endYear, 2030);
  assert.equal(parsed.exportPath, "out/lunar-preview.json");

  assert.throws(
    () => parseCliArgs(["2026", "2051"], new Date("2028-05-01T00:00:00Z")),
    /2050/
  );
});

runTest("buildBirthdayItem converts lunar date and calculates all-day range", () => {
  const definition: BirthdayDefinition = {
    key: "hong",
    name: "홍길동",
    title: "홍길동 생일",
    birthYear: 2000,
    lunarMonth: 1,
    lunarDay: 1
  };

  const item = buildBirthdayItem(definition, 2026);

  assert.equal(item.kind, "birthday");
  assert.equal(item.key, "hong");
  assert.equal(item.calendarId, "primary");
  assert.deepEqual(item.lunar, { month: 1, day: 1, isLeapMonth: false });
  assert.deepEqual(item.solar, { date: "2026-02-17" });
  assert.equal(item.summary, "홍길동 26번째 생일");
  assert.deepEqual(item.privateProp, {
    key: "openclaw_key",
    value: "lunar_bday.hong.2026"
  });
  assert.deepEqual(item.allDay, { start: "2026-02-17", end: "2026-02-18" });
});

runTest("anniversary items keep a fixed title and use anniversary idempotency keys", () => {
  const definition: AnniversaryDefinition = {
    key: "parents",
    title: "부모님 결혼기념일",
    lunarMonth: 1,
    lunarDay: 1,
    calendarId: "family"
  };

  const payload = buildExportPayload(2026, 2026, [], [definition]);

  assert.equal(payload.items.length, 1);
  assert.equal(payload.items[0]?.kind, "anniversary");
  assert.equal(payload.items[0]?.summary, "부모님 결혼기념일");
  assert.equal(payload.items[0]?.calendarId, "family");
  assert.deepEqual(payload.items[0]?.privateProp, {
    key: "openclaw_key",
    value: "lunar_anniv.parents.2026"
  });
});

runTest("gog argument builders include all-day and private property flags", () => {
  const definition: BirthdayDefinition = {
    key: "mom",
    name: "엄마",
    title: "엄마 생일",
    birthYear: 1961,
    lunarMonth: 8,
    lunarDay: 3,
    calendarId: "primary"
  };

  const item = buildBirthdayItem(definition, 2030);

  assert.deepEqual(buildExistsCheckArgs(item, "sjw0913@gmail.com"), [
    "--json",
    "--no-input",
    "--account",
    "sjw0913@gmail.com",
    "calendar",
    "events",
    "primary",
    "--from",
    item.allDay.start,
    "--to",
    item.allDay.end,
    "--private-prop-filter",
    "openclaw_key=lunar_bday.mom.2030",
    "--max",
    "1"
  ]);

  assert.deepEqual(buildCreateArgs(item, "sjw0913@gmail.com"), [
    "--json",
    "--no-input",
    "--account",
    "sjw0913@gmail.com",
    "calendar",
    "create",
    "primary",
    "--summary",
    item.summary,
    "--from",
    item.allDay.start,
    "--to",
    item.allDay.end,
    "--all-day",
    "--private-prop",
    "openclaw_key=lunar_bday.mom.2030"
  ]);

  assert.equal(buildPrivatePropValue("birthday", "mom", 2030), "lunar_bday.mom.2030");
  assert.equal(buildPrivatePropValue("anniversary", "parents", 2030), "lunar_anniv.parents.2030");
});
