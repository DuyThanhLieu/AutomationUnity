import { verifyTeam } from './verify-batch.mjs';
import fs from 'fs';

const data = JSON.parse(fs.readFileSync('/tmp/team_avatars.json','utf8'));
const order = [
  'DC United','Columbus Crew','St Louis City','Toronto FC','LA Galaxy','Vancouver Whitecaps',
  'Portland Timbers','San Diego FC','FC Dallas','Charlotte FC','Inter Miami CF','Seattle Sounders','Atlanta United',
  '1 FC Koln','Union Berlin','Mainz 05','Hoffenheim'
];

const results = [];
for (const team of order) {
  if (!data[team]) { console.log(`SKIP (no data): ${team}`); continue; }
  const r = await verifyTeam(team, data[team]);
  results.push(r);
}

const totalPlayers = results.reduce((s,r) => s+r.total, 0);
const totalReal = results.reduce((s,r) => s+r.real, 0);
const totalFallback = results.reduce((s,r) => s+r.fallback, 0);
const totalError = results.reduce((s,r) => s+r.error, 0);

console.log('\n=== TỔNG HỢP ===');
console.log(`Tổng số player check: ${totalPlayers}`);
console.log(`Ảnh thật (PASS): ${totalReal}`);
console.log(`Ảnh fallback (FAIL): ${totalFallback}`);
console.log(`Lỗi HTTP: ${totalError}`);

fs.writeFileSync('/tmp/final_results.json', JSON.stringify(results, null, 2));
