import fs from 'fs';
import path from 'path';
import 'dotenv/config';
import { Client } from 'pg';

const ROOT = '/Users/thanhlieu/Downloads/download-v2';

function walk(dir, base = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      files = files.concat(walk(full, path.join(base, e.name)));
    } else if (/\.(png|jpg)$/i.test(e.name)) {
      const id = path.basename(e.name, path.extname(e.name));
      files.push({ id, relPath: path.join(base, e.name) });
    }
  }
  return files;
}

const files = walk(ROOT);
console.log('Total image files:', files.length);
console.log('Sample IDs:', files.slice(0, 5).map(f => f.id));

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
console.log('Matched in mp_player by opta_id:', res.rows.length, '/', ids.length);
if (res.rows.length > 0) console.log('Sample matches:', res.rows.slice(0, 5));

await client.end();

fs.writeFileSync('/tmp/download-v2-files.json', JSON.stringify(files, null, 2));
