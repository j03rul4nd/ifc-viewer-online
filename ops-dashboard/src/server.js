import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectAll } from './sources.js';
import { fixtureSnapshot } from './fixtures.js';
import { openDb } from './db.js';
import { buildView } from './view.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = process.argv.includes('--fixtures');

function loadEnv() {
  const env = { ...process.env };
  const f = join(ROOT, '.env');
  if (existsSync(f)) {
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (m && !(m[1] in process.env)) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return env;
}
const env = loadEnv();
const db = openDb(FIXTURES ? ':memory:' : join(ROOT, 'data', 'ops.db'));

async function collect() {
  const snap = FIXTURES ? fixtureSnapshot() : await collectAll(env);
  db.save(snap);
  return snap;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/state') {
      const snap = db.latest() || (await collect());
      const readiness = JSON.parse(await readFile(join(ROOT, 'readiness.json'), 'utf8'));
      const history = db.history().map((h) => ({ at: h.at, kv: h.sources.kv?.kvWritesToday ?? null, ram: h.sources.host?.availableMb ?? null }));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ...buildView(snap, readiness), fixtures: FIXTURES, history }));
    }
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!/^[a-z0-9_-]+\.(html|js|css)$/i.test(file)) { res.writeHead(404); return res.end(); }
    const body = await readFile(join(ROOT, 'public', file));
    res.writeHead(200, { 'Content-Type': TYPES[file.slice(file.lastIndexOf('.'))] });
    res.end(body);
  } catch (e) {
    res.writeHead(500);
    res.end(String(e.message));
  }
});

const HOST = env.HOST || '127.0.0.1';
const PORT = Number(env.PORT || 3201);
await collect();
setInterval(() => collect().catch((e) => console.error('collect failed', e.message)), Number(env.COLLECT_EVERY_MIN || 30) * 60000);
server.listen(PORT, HOST, () => console.log(`ops-dashboard on http://${HOST}:${PORT}${FIXTURES ? ' (fixtures)' : ''}`));
