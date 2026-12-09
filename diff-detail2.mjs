const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 's4luxy1od76rihp';

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

async function compare(name, path) {
  const [go, node] = await Promise.all([
    fetchJson(GO_BASE + path),
    fetchJson(NODE_BASE + path),
  ]);
  console.log(`=== ${name} ===`);
  console.log('GO keys:', Object.keys(go));
  console.log('NODE keys:', Object.keys(node));
  const goData = JSON.stringify(go.data);
  const nodeData = JSON.stringify(node.data);
  console.log('data identical:', goData === nodeData);
  if (goData !== nodeData) {
    console.log('GO data:', goData.slice(0, 500));
    console.log('NODE data:', nodeData.slice(0, 500));
  }
  console.log('');
}

await compare('characteristics', `/api/v2/football/player/${PID}/characteristics?language=en`);
await compare('honors', `/api/v2/football/player/${PID}/honors?language=en`);
await compare('national/statistics', `/api/v2/football/player/${PID}/national/statistics?language=en`);
await compare('attribute-overviews', `/api/v2/football/player/${PID}/attribute-overviews?language=en`);
await compare('transfer-history', `/api/v2/football/player/${PID}/transfer-history?language=en`);
