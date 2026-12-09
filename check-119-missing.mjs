import fs from 'fs';
import 'dotenv/config';
import { Client } from 'pg';

const files = JSON.parse(fs.readFileSync('/tmp/download-v2-files.json', 'utf8'));
const ids = files.map(f => f.id);

const client = new Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});
await client.connect();

const res = await client.query('SELECT thesport_id, opta_id FROM mp_player WHERE opta_id = ANY($1)', [ids]);
const matchedIds = new Set(res.rows.map(r => r.opta_id));
const unmatched = files.filter(f => !matchedIds.has(f.id));
console.log('Unmatched:', unmatched.length);
console.log(unmatched.slice(0, 10).map(f => f.relPath));

// Build id -> thesport_id map, save alongside relPath/team info
const idToThesport = {};
for (const r of res.rows) idToThesport[r.opta_id] = r.thesport_id;

const mapped = files.map(f => ({
  ...f,
  thesport_id: idToThesport[f.id] || null,
}));
fs.writeFileSync('/tmp/download-v2-mapped.json', JSON.stringify(mapped, null, 2));
console.log('Saved mapped file with', mapped.filter(m=>m.thesport_id).length, 'resolved thesport_id');

await client.end();
