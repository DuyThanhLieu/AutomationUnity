const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 'q69zrnleeejrah5'; // Tolisso

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const path = `/api/v2/football/player/${PID}/events/last/1?language=en`;
const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);

const goEv = go.data.events[0];
const nodeEv = node.data.events[0];
console.log('GO event id:', goEv.id, 'tournament:', goEv.tournament.id, goEv.tournament.name);
console.log('NODE event id:', nodeEv.id, 'tournament:', nodeEv.tournament.id, nodeEv.tournament.name);

async function checkResolve(base, id) {
  const url = `${base}/api/v2/football/unique-tournament/${id}?language=en`;
  try {
    const r = await fetchJson(url);
    return r.code;
  } catch(e) { return 'ERR:'+e.message; }
}

const goId = goEv.tournament.id;
const nodeId = nodeEv.tournament.id;
console.log('\nResolve GO id (' + goId + ') trên GO domain:', await checkResolve(GO_BASE, goId));
console.log('Resolve GO id trên NODE domain:', await checkResolve(NODE_BASE, goId));
console.log('Resolve NODE id (' + nodeId + ') trên GO domain:', await checkResolve(GO_BASE, nodeId));
console.log('Resolve NODE id trên NODE domain:', await checkResolve(NODE_BASE, nodeId));

console.log('\n=== Test thêm Messi để chắc chắn ===');
const PID2 = 's4luxy1od76rihp';
const path2 = `/api/v2/football/player/${PID2}/events/last/1?language=en`;
const [go2, node2] = await Promise.all([fetchJson(GO_BASE+path2), fetchJson(NODE_BASE+path2)]);
const goEv2 = go2.data.events[0];
const nodeEv2 = node2.data.events[0];
console.log('GO tournament:', goEv2.tournament.id, goEv2.tournament.name);
console.log('NODE tournament:', nodeEv2.tournament.id, nodeEv2.tournament.name);
console.log('Resolve GO id trên GO domain:', await checkResolve(GO_BASE, goEv2.tournament.id));
console.log('Resolve NODE id trên NODE domain:', await checkResolve(NODE_BASE, nodeEv2.tournament.id));
