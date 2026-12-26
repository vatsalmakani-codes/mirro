import 'dotenv/config';
import { pool, runMigrations } from '../db/index.js';

export async function setup() {
  await runMigrations();
  process.env.MIRRO_MIGRATIONS_DONE = 'true';
  await pool.end();
}
