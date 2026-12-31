# When a report arrives

The player can choose **Save a report** on the stopped clock or in Settings. The game sends nothing. The report omits the player's town and family names and replaces district names. Older reports can contain names. Keep reports private and out of Git.

1. Read `version`, `commit`, `map`, `level`, `tick` and `fault`. Use a separate checkout of that commit. Keep the original file.
2. Run `bun tools/replay.ts /path/to/senate-report.json`. It opens the month’s first good save, or the moment the town opened. It applies the changes between ticks and retries a failed step. A throw at the reported step gives you a source stack. Check the error type and tick.
3. For the page, run `bun run build` and repeat the command with `--page`. This opens a fresh, hidden, offline browser. It tries the operation there. A missing graphics context, a full disk or a particular open panel may need separate reproduction. A matching error type alone does not prove the cause.
4. Read `events` from the end. Look for the last order, tool, tile, notice, save result or job over 200 ms. Each stack lists line and column pairs in the built script. Paths, typed district names and exception messages are private.

The ring holds 200 entries. A report fits 300 KB. One browser slot uses at most 500 KB and gives way to town saves. If `omitted` is present, use the events and stack. Never load a report as a town.
