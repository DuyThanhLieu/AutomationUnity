const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 's4luxy1od76rihp'; // Messi

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const path = `/api/v2/football/player/${PID}/events/last/1?language=en`;
const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);

const goId = go.data.events[0].tournament.id;
const nodeId = node.data.events[0].tournament.id;
console.log('GO tournament.id:', goId);
console.log('NODE tournament.id:', nodeId);

// Verify bằng unique-tournament resolve giống cách test case đã làm
async function checkResolve(base, id) {
  const url = `${base}/api/v2/football/unique-tournament/${id}?language=en`;
  try {
    const r = await fetchJson(url);
    return r.code;
  } catch(e) { return 'ERR:'+e.message; }
}

console.log('Resolve GO id trên GO domain:', await checkResolve(GO_BASE, goId));
console.log('Resolve GO id trên NODE domain:', await checkResolve(NODE_BASE, goId));
console.log('Resolve NODE id trên GO domain:', await checkResolve(GO_BASE, nodeId));
console.log('Resolve NODE id trên NODE domain:', await checkResolve(NODE_BASE, nodeId));
