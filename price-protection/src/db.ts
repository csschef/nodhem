import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 5000,
});

attachDatabasePool(pool);

pool.on('error', (err) => console.error('Idle database client failed', err));

export async function databaseIsUp() {
  try {
    await pool.query('select 1');
    return true;
  } catch (err) {
    console.error(err);
    return false;
  }
}
