import 'dotenv/config';
import pg from 'pg';
import fs from 'fs';
import https from 'https';

const { Client } = pg;

// Lấy danh sách opta_id từ ảnh đã tải, kèm team/league folder
function scanImages(baseDir, league) {
  const results = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.png')) {
        const optaId = entry.name.replace('.png', '');
        const team = dir.split('/').pop();
        results.push({ optaId, team, league });
      }
    }
  }
  walk(baseDir);
  return results;
}

const home = process.env.HOME;
const mlsImages = scanImages(`${home}/Downloads/2026_MLS_Missing14_Headshots_400x400_OPTA/OPTA`, 'MLS');
const bundImages = scanImages(`${home}/Downloads/2026_BUND_Headshots_400x400_OPTA/OPTA`, 'Bundesliga');
const allImages = [...mlsImages, ...bundImages];
console.log(`Tổng ảnh: MLS=${mlsImages.length}, Bundesliga=${bundImages.length}, tổng=${allImages.length}`);

const client = new Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});
await client.connect();

const optaIds = [...new Set(allImages.map(i => i.optaId))];
const res = await client.query(
  `SELECT thesport_id, opta_id FROM mp_player WHERE opta_id = ANY($1)`,
  [optaIds]
);
await client.end();

const mapping = new Map(res.rows.map(r => [r.opta_id, r.thesport_id]));
console.log(`Map được: ${mapping.size}/${optaIds.length} opta_id -> thesport_id`);

const unmapped = optaIds.filter(id => !mapping.has(id));
if (unmapped.length > 0) {
  console.log(`\nKHÔNG map được (${unmapped.length}):`, unmapped.slice(0, 20));
}

fs.writeFileSync('/tmp/mapping_result.json', JSON.stringify({ allImages, mapping: Object.fromEntries(mapping), unmapped }, null, 2));
console.log('\nĐã lưu /tmp/mapping_result.json');
