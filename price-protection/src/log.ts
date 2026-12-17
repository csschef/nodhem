import { pool } from './db.js';

type LogLinks = { batchId?: number; protectionId?: number; data?: unknown };

export async function writeLog(type: string, message: string, { batchId, protectionId, data }: LogLinks = {}) {
  await pool.query(
    'insert into log_entries (type, message, batch_id, protection_id, data) values ($1, $2, $3, $4, $5)',
    [type, message, batchId ?? null, protectionId ?? null, data === undefined ? null : JSON.stringify(data)],
  );
}

export async function readLog(limit: number) {
  const { rows } = await pool.query(
    `select id, type, message, batch_id as "batchId", protection_id as "protectionId", data, created_at as "createdAt"
     from log_entries
     order by created_at desc, id desc
     limit $1`,
    [limit],
  );
  return rows;
}
