const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';

// 3 player mẫu khác giải đấu để tránh sai lệch do 1 mẫu
const PLAYERS = [
  { name: 'Messi', id: 's4luxy1od76rihp', league: 'MLS' },
  { name: 'Tolisso', id: 'q69zrnleeejrah5', league: 'Ligue 1' },
];

async function fetchJson(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const body = await res.json().catch(() => null);
    return { status: res.status, body };
  } catch (e) {
    return { status: 0, error: e.message };
  }
}

function buildEndpoints(pid) {
  return [
    { key: '1-cutover-player', path: `/api/v2/football/player/${pid}?language=en` },
    { key: '2-cutover-events', path: `/api/v2/football/player/${pid}/events/last/1?language=en` },
    { key: '3-transfer-history', path: `/api/v2/football/player/${pid}/transfer-history?language=en` },
    { key: '4-summary', path: `/api/v2/football/player/${pid}/summary?language=en` },
    { key: '5-characteristics', path: `/api/v2/football/player/${pid}/characteristics?language=en` },
    { key: '6-honors', path: `/api/v2/football/player/${pid}/honors?language=en` },
    { key: '7-national-statistics', path: `/api/v2/football/player/${pid}/national/statistics?language=en` },
    { key: '8-team-honors', path: `/api/v2/football/player/${pid}/team-honors?language=en` },
    { key: '9-individual-awards', path: `/api/v2/football/player/${pid}/individual-awards?language=en` },
    { key: '10-injury', path: `/api/v2/football/player/${pid}/injury?language=en` },
    { key: '11-attribute-overviews', path: `/api/v2/football/player/${pid}/attribute-overviews?language=en` },
    { key: '15-summary-career', path: `/api/v2/football/player/${pid}/summary-career?language=en` },
    { key: '16-team-career', path: `/api/v2/football/player/${pid}/team-career?language=en` },
    { key: '17-national-team-career', path: `/api/v2/football/player/${pid}/national-team-career?language=en` },
    { key: '14-statistics-seasons', path: `/api/v2/football/player/${pid}/statistics/seasons?language=en` },
  ];
}

const allResults = [];

for (const player of PLAYERS) {
  console.log(`\n========== PLAYER: ${player.name} (${player.league}) ==========`);
  const endpoints = buildEndpoints(player.id);
  for (const ep of endpoints) {
    const [go, node] = await Promise.all([
      fetchJson(GO_BASE + ep.path),
      fetchJson(NODE_BASE + ep.path),
    ]);
    const statusMatch = go.status === node.status;
    const goData = JSON.stringify(go.body?.data ?? go.body);
    const nodeData = JSON.stringify(node.body?.data ?? node.body);
    const dataMatch = goData === nodeData;
    const result = { player: player.name, endpoint: ep.key, goStatus: go.status, nodeStatus: node.status, statusMatch, dataMatch };
    allResults.push(result);
    console.log(`${ep.key}: GO=${go.status} NODE=${node.status} | statusMatch=${statusMatch} dataMatch=${dataMatch}`);
  }
}

const fs = await import('fs');
fs.writeFileSync('/Users/thanhlieu/Documents/AutomationUnity/uat-utd900-redo/results.json', JSON.stringify(allResults, null, 2));

console.log('\n\n=== TỔNG HỢP ===');
const totalTests = allResults.length;
const statusPass = allResults.filter(r => r.statusMatch).length;
const dataPass = allResults.filter(r => r.dataMatch).length;
console.log(`Tổng test: ${totalTests}`);
console.log(`Status match: ${statusPass}/${totalTests}`);
console.log(`Data match: ${dataPass}/${totalTests}`);
console.log('\nCác endpoint có DATA MISMATCH:');
allResults.filter(r => !r.dataMatch).forEach(r => console.log(`  ${r.player} - ${r.endpoint}`));
