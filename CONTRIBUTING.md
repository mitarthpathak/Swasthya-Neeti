# Contributing to Swasthya-Neeti

Thank you for helping. Code is welcome. So are clinicians who can check our medical text, and native speakers of our ten languages. Everyone follows the [code of conduct](CODE_OF_CONDUCT.md).

**Never post real health information**, yours or anyone else's, in an issue, a pull request or a test. Invent the details.

## Your first contribution

1. Pick a [good first issue](https://github.com/mitarthpathak/Swasthya-Neeti/labels/good%20first%20issue). Each one names the files to open and
   how to check the result.
2. Comment on it to say you are working on it. If someone else said so and two weeks have passed
   without news, ask whether you can take over.
3. Fork the repository and set it up. You need Node.js 22 or 24.

   ```bash
   git clone https://github.com/<your-username>/Swasthya-Neeti.git
   cd Swasthya-Neeti
   npm install
   npm run demo
   ```

   The demo needs no keys. Its first run downloads MongoDB, which can take a few minutes. Open http://localhost:3000.
4. Make the change on a new branch and open a pull request. A draft with questions is fine.

The [developer guide](docs/development.md) explains how the code fits together. For an idea without
an issue, [open one](https://github.com/mitarthpathak/Swasthya-Neeti/issues/new/choose) before writing much code. Report security problems
[privately](SECURITY.md).

## Medical text and translations

- **Danger signs and first aid** (`shared/triage.js`, `shared/firstAid.js`, `src/content/firstAid.ts`): name the
  medical source in the pull request. A clinician must review it before it is merged. Change English and Hindi together.
- **Translations** (`src/i18n/`): a native speaker must check them. Do not submit machine translation nobody has read.
- A rule may raise the urgency of a message. It must never lower it.

## Before you open a pull request

1. Keep it to one topic, and branch from `main`.
2. Add or update a test when behaviour changes.
3. Run `npm run format`, then `npm run check`. It covers formatting, lint, types, tests and the build. Lint shows
   3 known warnings; do not add new ones.
4. If you changed the interface, look at it at phone width and add screenshots.
5. Add a line under `## Unreleased` in [CHANGELOG.md](CHANGELOG.md) if users would notice the change.

One commit reformatted all the code. To keep it out of `git blame`, run
`git config blame.ignoreRevsFile .git-blame-ignore-revs` once.

Contributions are published under the project's [ISC License](LICENSE).
