const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 's4luxy1od76rihp'; // Messi
const REF_ID = 's4luxy1od76rihp';

async function fetchStatus(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    let body = null;
    try { body = await res.json(); } catch {}
    return { status: res.status, body };
  } catch (e) {
    return { status: 0, error: e.message };
  }
}

const endpoints = [
  { name: '1. GET player/:ref_id (cutover pending)', path: `/api/v2/football/player/${REF_ID}?language=en` },
  { name: '2. GET events/last/:page (cutover pending)', path: `/api/v2/football/player/${REF_ID}/events/last/1?language=en` },
  { name: '3. GET transfer-history (US-3384)', path: `/api/v2/football/player/${PID}/transfer-history?language=en` },
  { name: '4. GET summary (US-3385)', path: `/api/v2/football/player/${PID}/summary?language=en` },
  { name: '5. GET characteristics (US-3386)', path: `/api/v2/football/player/${REF_ID}/characteristics?language=en` },
  { name: '6. GET honors (US-3388)', path: `/api/v2/football/player/${PID}/honors?language=en` },
  { name: '7. GET national/statistics (US-3387)', path: `/api/v2/football/player/${PID}/national/statistics?language=en` },
  { name: '8. GET team-honors (US-3389)', path: `/api/v2/football/player/${PID}/team-honors?language=en` },
  { name: '9. GET individual-awards (US-3390)', path: `/api/v2/football/player/${PID}/individual-awards?language=en` },
  { name: '10. GET injury (US-3391, PARTIAL)', path: `/api/v2/football/player/${PID}/injury?language=en` },
  { name: '11. GET attribute-overviews (US-3392)', path: `/api/v2/football/player/${REF_ID}/attribute-overviews?language=en` },
  { name: '15. GET summary-career (US-3398)', path: `/api/v2/football/player/${PID}/summary-career?language=en` },
  { name: '16. GET team-career (US-3396)', path: `/api/v2/football/player/${PID}/team-career?language=en` },
  { name: '17. GET national-team-career (US-3397)', path: `/api/v2/football/player/${PID}/national-team-career?language=en` },
  { name: '14. GET statistics/seasons (US-3395)', path: `/api/v2/football/player/${REF_ID}/statistics/seasons?language=en` },
];

for (const ep of endpoints) {
  const [go, node] = await Promise.all([
    fetchStatus(GO_BASE + ep.path),
    fetchStatus(NODE_BASE + ep.path),
  ]);
  const goLen = go.body ? JSON.stringify(go.body).length : 0;
  const nodeLen = node.body ? JSON.stringify(node.body).length : 0;
  const match = go.status === node.status;
  console.log(`${ep.name}`);
  console.log(`  GO:   status=${go.status} len=${goLen}${go.error ? ' err='+go.error : ''}`);
  console.log(`  NODE: status=${node.status} len=${nodeLen}${node.error ? ' err='+node.error : ''}`);
  console.log(`  ${match ? 'OK status match' : '!! STATUS MISMATCH'}`);
  console.log('');
}
