import './env.js';
import { createApp } from './app.js';
import { connectToDatabase, isDatabaseConfigured } from './db.js';
import { providers } from './lib/llm.js';

const port = Number(process.env.PORT || 3001);

createApp().listen(port, () => {
  const [ai] = providers();
  console.log(`API running on http://localhost:${port}`);
  console.log(
    ai
      ? `Assistant: ${ai.model}`
      : 'Assistant: OFF. Set GEMINI_API_KEY or GROQ_API_KEY in .env, or run "npm run demo".',
  );
  if (!isDatabaseConfigured()) console.log('Accounts: OFF. Set MONGO_URI in .env. Guest chat still works.');
});

if (isDatabaseConfigured()) {
  connectToDatabase().then(
    () => console.log('Accounts: MongoDB connected'),
    (error) => console.error('Accounts: MongoDB connection failed:', error.message),
  );
}
