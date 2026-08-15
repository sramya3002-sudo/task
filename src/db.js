import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Allow tests to point at a separate throwaway database file via env var.
const DB_PATH = process.env.TASKFLOW_DB_PATH || path.join(__dirname, '..', 'db', 'taskflow.db');
const SCHEMA_PATH = path.join(__dirname, '..', 'db', 'schema.sql');

export function createDb(dbPath = DB_PATH) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON');
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schema);
  return db;
}

// Default shared connection used by the running server.
const db = createDb();

export default db;
