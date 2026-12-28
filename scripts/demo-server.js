/**
 * Try the whole app with no accounts or keys: canned AI answers and a
 * throwaway MongoDB that is erased on exit. Start it with "npm run demo".
 */
import { MongoMemoryServer } from 'mongodb-memory-server';
import { startFakeAi } from './fake-ai.js';

console.log(
  'Demo mode: canned AI answers, temporary database. The first run downloads MongoDB, which can take a few minutes.',
);
const [mongo, ai] = await Promise.all([MongoMemoryServer.create(), startFakeAi({ delayMs: 25 })]);

// Set before server/index.js loads .env, so real keys in .env are never used here.
Object.assign(process.env, {
  MONGO_URI: mongo.getUri('swasthya-demo'),
  GEMINI_API_KEY: 'demo',
  GEMINI_BASE_URL: ai.url,
  GROQ_API_KEY: 'demo',
  GROQ_BASE_URL: ai.url,
});
await import('../server/index.js');
