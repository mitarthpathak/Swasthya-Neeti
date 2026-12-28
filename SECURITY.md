# Security policy

Fixes go to `main`, which is what [swasthya-neeti.vercel.app](https://swasthya-neeti.vercel.app) runs. Older releases are not patched.

## Reporting a vulnerability

Please do not open a public issue. Use **[Report a vulnerability](https://github.com/mitarthpathak/Swasthya-Neeti/security/advisories/new)**.
If that page is not available, send a private message to
[Mitarth Pathak on LinkedIn](https://www.linkedin.com/in/mitarth-pathak/).

Tell us what is affected, how to reproduce it, and what an attacker could do with it. We are a small
team, so allow a few days for a reply.

**A missed danger sign or wrong first aid step** is not a security problem, but it is urgent: [report it here](https://github.com/mitarthpathak/Swasthya-Neeti/issues/new?template=medical_text.yml).

## What matters most here

- One person reading or changing another person's health records, chats or reports.
- Health information kept where the app says it is not, such as in the offline cache or logs.
- Signing in as someone else, or a session that survives signing out.
- Exposure of `GEMINI_API_KEY`, `GROQ_API_KEY` or `MONGO_URI`, or a way around the rate limits.
- Text that makes the assistant hide an emergency warning.

## Known limits

- Chat messages, reports and voice recordings are sent to Google Gemini or Groq to be answered.
- Without a database, rate limits are counted in memory by each server instance.
