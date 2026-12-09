const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 's4luxy1od76rihp';

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const path = `/api/v2/football/player/${PID}/summary?language=en`;
const [go, node] = await Promise.all([
  fetchJson(GO_BASE + path),
  fetchJson(NODE_BASE + path),
]);
console.log('GO:', JSON.stringify(go, null, 2));
console.log('---');
console.log('NODE:', JSON.stringify(node, null, 2));
