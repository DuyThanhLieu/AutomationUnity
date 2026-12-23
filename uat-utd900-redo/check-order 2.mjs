const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const PID = 'q69zrnleeejrah5'; // Tolisso

async function check(label, path) {
  const [go, node] = await Promise.all([
    fetchJson(GO_BASE + path),
    fetchJson(NODE_BASE + path),
  ]);
  const goStr = JSON.stringify(go.data);
  const nodeStr = JSON.stringify(node.data);
  console.log(`\n### ${label} ###`);
  console.log('GO length:', goStr.length, '| NODE length:', nodeStr.length);
  console.log('GO  :', goStr.slice(0, 300));
  console.log('NODE:', nodeStr.slice(0, 300));
}

await check('individual-awards', `/api/v2/football/player/${PID}/individual-awards?language=en`);
await check('summary-career', `/api/v2/football/player/${PID}/summary-career?language=en`);
await check('team-career', `/api/v2/football/player/${PID}/team-career?language=en`);
