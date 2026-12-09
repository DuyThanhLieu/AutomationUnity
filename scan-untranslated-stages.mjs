import { Client } from 'pg';
import { readFileSync, writeFileSync } from 'fs';

const locale = JSON.parse(readFileSync('/tmp/locale-en-clean.json', 'utf-8'));
const localeKeys = new Set(Object.keys(locale));

function toKey(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/'/g, '_s')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const client = new Client({ host: process.env.DB_HOST, port: 5432, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, ssl: false });
await client.connect();

const res = await client.query(`SELECT DISTINCT name FROM stages WHERE name IS NOT NULL AND name != ''`);
console.log('Total distinct stage names in DB:', res.rows.length);

const missing = [];
for (const row of res.rows) {
  const key = toKey(row.name);
  if (!localeKeys.has(key)) {
    missing.push({ stageName: row.name, expectedKey: key });
  }
}

console.log('Missing translation count:', missing.length);
writeFileSync('/tmp/missing-stage-translations.json', JSON.stringify(missing, null, 1));
console.log(JSON.stringify(missing.slice(0, 30), null, 1));

await client.end();
