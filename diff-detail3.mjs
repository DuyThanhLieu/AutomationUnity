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
  const goData = JSON.stringify(go.data);
  const nodeData = JSON.stringify(node.data);
  console.log(`=== ${name} === identical: ${goData === nodeData}`);
  if (goData !== nodeData) {
    console.log('GO:  ', goData.slice(0, 400));
    console.log('NODE:', nodeData.slice(0, 400));
  }
  console.log('');
}

await compare('team-honors', `/api/v2/football/player/${PID}/team-honors?language=en`);
await compare('individual-awards', `/api/v2/football/player/${PID}/individual-awards?language=en`);
await compare('injury', `/api/v2/football/player/${PID}/injury?language=en`);
await compare('summary-career', `/api/v2/football/player/${PID}/summary-career?language=en`);
await compare('team-career', `/api/v2/football/player/${PID}/team-career?language=en`);
await compare('national-team-career', `/api/v2/football/player/${PID}/national-team-career?language=en`);
await compare('statistics/seasons', `/api/v2/football/player/${PID}/statistics/seasons?language=en`);
await compare('player/:ref_id (cutover)', `/api/v2/football/player/${PID}?language=en`);
await compare('events/last (cutover)', `/api/v2/football/player/${PID}/events/last/1?language=en`);
