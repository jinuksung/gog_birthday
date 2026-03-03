# Lunar Event Registration

`scripts/register-lunar-events.ts` converts lunar birthdays and anniversaries to solar dates, creates all-day Google Calendar events through `gog`, and can export the conversion results to JSON for manual verification.

Update the `BIRTHDAYS` and `ANNIVERSARIES` arrays at the top of the script, then install dependencies:

```bash
npm i
```

Register events:

```bash
GOG_ACCOUNT=you@example.com npx tsx scripts/register-lunar-events.ts 2026 2050
```

Export preview JSON without creating events:

```bash
npx tsx scripts/register-lunar-events.ts 2026 2050 --export out/lunar-preview-2026-2050.json
```
