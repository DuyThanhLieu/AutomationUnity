const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 's4luxy1od76rihp';

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const path = `/api/v2/football/player/${PID}/summary?language=en`;
const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);

const goSum = go.data.summary;
const nodeSum = node.data.summary;
console.log('month | go_matches | node_matches | go_rating | node_rating | match?');
for (let i = 0; i < goSum.length; i++) {
  const g = goSum[i], n = nodeSum[i];
  const same = g.total_matches === n.total_matches && g.total_rating === n.total_rating;
  console.log(`${g.date} | ${g.total_matches} | ${n.total_matches} | ${g.total_rating} | ${n.total_rating} | ${same ? 'OK' : 'DIFF'}`);
}
