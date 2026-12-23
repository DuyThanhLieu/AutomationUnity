const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const PID = 's4luxy1od76rihp'; // Messi

async function check(label, path) {
  const [go, node] = await Promise.all([
    fetchJson(GO_BASE + path),
    fetchJson(NODE_BASE + path),
  ]);
  console.log(`\n### ${label} ###`);
  console.log('GO  :', JSON.stringify(go.data).slice(0, 300));
  console.log('NODE:', JSON.stringify(node.data).slice(0, 300));
}

await check('transfer-history', `/api/v2/football/player/${PID}/transfer-history?language=en`);
await check('summary', `/api/v2/football/player/${PID}/summary?language=en`);
