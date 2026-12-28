# Developer guide

## Where things are

| To change | Open |
| --- | --- |
| Danger-sign rules | `shared/triage.js`, tested in `tests/triage.test.js` |
| First aid text | `shared/firstAid.js` (English) and `src/content/firstAid.ts` (Hindi) |
| Interface text | `src/i18n/`, one file per language |
| What the AI is told | `server/lib/healthChat.js` |
| The order of AI models | `server/lib/llm.js` |
| Saved records | `server/routes/records.js` and `server/models.js` |
| A screen | `src/pages/` |

The [README](../README.md#how-it-is-built) explains how a question is answered.

## Commands

| Command | Use |
| --- | --- |
| `npm run demo` | Run everything with canned answers and a temporary database |
| `npm run format` | Fix the formatting |
| `npm run lint` | Find likely mistakes with ESLint |
| `npm run typecheck` | Check the types |
| `npm test` | Run all tests |
| `npx vitest run tests/triage.test.js` | Run one test file |
| `npm run check` | Run everything CI runs, except the package audit |

## Things that surprise people

- **`shared/` runs in the browser and on the server.** Do not use Node or browser features there.
- **The tests start a real MongoDB in memory** and download it on the first run.
- **Rules look for words, not meaning.** They know some negatives, such as "no chest pain", but not every way to say it. When unsure, a rule should warn.
- **Indian scripts have no word boundaries in regular expressions.** Use the `native` lists, not `\b`.
