import fs from 'fs';
import https from 'https';

function httpHead(url) {
  return new Promise((resolve) => {
    const req = https.request(url, { method: 'HEAD', timeout: 15000 }, (res) => {
      resolve({ status: res.statusCode });
      res.resume();
    });
    req.on('error', () => resolve({ status: 0 }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 0 }); });
    req.end();
  });
}

// Đội có avatar mới (từ tên thư mục đã tải)
const teamNames = [
  'DC United', 'Columbus Crew', 'St Louis City SC', 'Toronto FC', 'LA Galaxy',
  'Vancouver Whitecaps FC', 'Portland Timbers', 'San Diego FC', 'FC Dallas',
  'Charlotte FC', 'Inter Miami CF', 'Seattle Sounders FC', 'Atlanta United',
];

const results = [];
for (const teamName of teamNames) {
  try {
    const searchRes = await fetch(`https://api.uni-score.com/api/v2/search/all?q=${encodeURIComponent(teamName)}&page=1&sport=football&lang=VN&language=en`);
    const searchJson = await searchRes.json();
    const team = (searchJson.results || []).find(r => r.type === 'competitor' && r.entity?.name?.toLowerCase().includes(teamName.toLowerCase().split(' ')[0]));
    if (!team) { console.log(`[NOT FOUND] ${teamName}`); continue; }

    const teamId = team.entity.id;
    const rosterRes = await fetch(`https://api.uni-score.com/api/v2/football/team/${teamId}/players?language=en`);
    const rosterJson = await rosterRes.json();
    const players = rosterJson?.data?.players || [];

    for (const p of players) {
      const playerId = p.player?.id;
      if (!playerId) continue;
      const cdnRes = await httpHead(`https://img.uniscore.com/football/player/${playerId}/image/medium`);
      results.push({ team: teamName, playerId, playerName: p.player?.name, status: cdnRes.status });
    }
    console.log(`${teamName}: ${players.length} player checked`);
  } catch (e) {
    console.log(`[ERROR] ${teamName}: ${e.message}`);
  }
}

const ok = results.filter(r => r.status === 200);
const missing = results.filter(r => r.status === 404);
const errors = results.filter(r => r.status !== 200 && r.status !== 404);

console.log(`\n=== TỔNG KẾT ===`);
console.log(`Tổng check: ${results.length}`);
console.log(`OK (200): ${ok.length}`);
console.log(`Missing (404): ${missing.length}`);
console.log(`Error: ${errors.length}`);
if (missing.length > 0) {
  console.log('\nMissing players:');
  missing.forEach(m => console.log(`  ${m.team} | ${m.playerName} (${m.playerId})`));
}
fs.writeFileSync('/tmp/cdn_verify_result.json', JSON.stringify(results, null, 2));
