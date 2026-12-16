import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDb(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('CREATE TABLE IF NOT EXISTS snapshots (at TEXT PRIMARY KEY, data TEXT NOT NULL)');
  return {
    save(snap) { db.prepare('INSERT OR REPLACE INTO snapshots (at, data) VALUES (?, ?)').run(snap.at, JSON.stringify(snap)); },
    latest() { const r = db.prepare('SELECT data FROM snapshots ORDER BY at DESC LIMIT 1').get(); return r ? JSON.parse(r.data) : null; },
    history(limit = 336) { return db.prepare('SELECT data FROM snapshots ORDER BY at DESC LIMIT ?').all(limit).map((r) => JSON.parse(r.data)).reverse(); },
  };
}
