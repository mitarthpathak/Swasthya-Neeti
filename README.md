# Swasthya-Neeti

Health guidance for rural India, by voice or text, in ten languages. It explains problems in simple words, spots danger signs, and keeps first aid on the phone for when there is no internet.

> **It is not a doctor.** It gives general information and can be wrong. In an emergency in India, call **112** or **108**.

| Home | Emergency warning | Readings |
| --- | --- | --- |
| ![Home page](docs/screenshots/home.jpg) | ![Chat showing an emergency warning with call buttons](docs/screenshots/emergency.jpg) | ![Blood pressure chart](docs/screenshots/readings.jpg) |

## What it does

- **Chat** in English, Hindi, Bengali, Marathi, Tamil, Telugu, Gujarati, Kannada, Punjabi and Malayalam. Type or speak, and have the answer read aloud. No account needed.
- **Danger signs first.** Fixed rules check every message, on the phone and on the server, for signs such as chest pain, snake bite or thoughts of self-harm. The right number to call shows at once, even offline.
- **First aid** for 17 situations in English and Hindi. Works without internet after one visit.
- **My health** (with an account): medicine reminders with phone alarms, health readings with charts, and lab reports explained in plain words.
- **Simple version** for slow phones: about 115 kB on the first visit, plain colours, system fonts.
- **WHO outbreak alerts**, with India first.
- **Privacy**: people can download everything held about them, or delete it.

## Try it without any keys

```bash
npm install
npm run demo
```

Open http://localhost:3000. The demo uses canned answers and a temporary database. Everything is erased when you stop it. The first run downloads MongoDB, which can take a few minutes.

If it says port 3000 is already in use, close the other program using it and try again.

## Run it for real

You need a current Node.js 22 or 24.

1. Copy the settings file:

   ```bash
   cp .env.example .env
   ```

2. Fill in `.env`:

   | Setting | Needed for | Where to get it |
   | --- | --- | --- |
   | `GEMINI_API_KEY` | Chat, reports, photos of reports | [Google AI Studio](https://aistudio.google.com/apikey) |
   | `GROQ_API_KEY` | Voice typing, and backup for chat | [Groq console](https://console.groq.com/keys) |
   | `MONGO_URI` | Accounts and saved records | [MongoDB Atlas](https://www.mongodb.com/atlas) |

   One AI key is enough for chat. Without `MONGO_URI`, guests can still chat.

3. Start it:

   ```bash
   npm run dev
   ```

`http://localhost:3000/api/health` shows which parts are set up.

## If the chat does not answer

Open `/api/health/ai` on your site. It asks every AI model for one word and shows which ones work, and why the others do not:

| It says | What to do |
| --- | --- |
| `missing` next to a key | Add the key in Vercel under **Settings > Environment Variables**. Tick **Preview** as well as **Production**, then redeploy |
| the key was refused | Make a new key and replace the old one, then redeploy |
| the free limit is used up for now | Wait, or add the second key so the other service can take over |

Everywhere except the live site, the chat also shows these reasons under its error message.

## Put it online with Vercel

1. Import this repository in Vercel. `vercel.json` has the build settings.
2. Add the same settings under **Project Settings → Environment Variables**.
3. In MongoDB Atlas, allow connections from Vercel under **Network Access**.
4. Deploy, then open `/api/health`.

## How it is built

```
src/        Website: React and TypeScript
  pages/      One file per screen, loaded only when opened
  i18n/       Interface text, one file per language
  content/    First aid text in Hindi
shared/     Used by the website and the server
  triage.js   Danger-sign rules
  firstAid.js First aid text in English, also given to the AI
server/     API: Express and MongoDB
api/        Entry point for Vercel; runs the same server code
scripts/    Demo mode and the offline service worker
tests/      Vitest
docs/archive/ Early planning notes
```

How a question is answered: the phone checks it for danger signs and shows a warning at once. The server checks it again, adds the matching first aid steps to the AI's instructions, and streams the answer back. Two Gemini models are tried, then two Groq models, so one refused model or used-up free limit does not stop the chat. The most serious result from the rules or the AI wins, so the AI can raise a warning but never remove one. With its answer the AI also sends up to five possible causes, each with a rough chance, the reason it fits and the sign that means "see a doctor". The "Possible Causes" card shows them as people out of ten. It is marked as an estimate and not a diagnosis, and stays closed in an emergency.

Security in short: sessions are HttpOnly cookies stored hashed, passwords use scrypt, every record query is limited to its owner, sign-in and AI calls are rate limited, and nothing private is saved by the offline cache.

## Work on it

| Command | What it does |
| --- | --- |
| `npm run dev` | Website and API with live reload |
| `npm run demo` | The same, with no keys |
| `npm test` | All tests |
| `npm run format` | Fix the formatting |
| `npm run check` | Formatting, lint, types, tests and build. CI runs this too |

**Changing medical text or danger-sign rules:** ask a clinician to review it, update English and Hindi together, and run the tests. They check that both languages have the same steps and numbers.

**Changing translations:** edit `src/i18n/<code>.ts`. A native speaker should check them.

## Contributing

Pick a [good first issue](https://github.com/mitarthpathak/Swasthya-Neeti/labels/good%20first%20issue) and read [CONTRIBUTING.md](CONTRIBUTING.md). The [developer guide](docs/development.md) explains the code. Clinicians and native speakers can help without coding: [report a problem in the text](https://github.com/mitarthpathak/Swasthya-Neeti/issues/new?template=medical_text.yml).

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md). Report security problems [privately](SECURITY.md).

## License

[ISC License](LICENSE). See the [third-party notices](THIRD_PARTY_NOTICES.md) for the fonts.
