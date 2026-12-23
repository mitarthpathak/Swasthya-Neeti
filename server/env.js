/** Load .env files for local runs. Import this before anything that reads process.env. */
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: [path.join(here, '.env'), path.join(here, '..', '.env')], quiet: true });
