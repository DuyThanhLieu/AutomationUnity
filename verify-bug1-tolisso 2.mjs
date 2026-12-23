const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 'q69zrnleeejrah5'; // Tolisso

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const path = `/api/v2/football/player/${PID}/events/last/1?language=en`;
const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);

console.log('GO events count:', go.data?.events?.length);
console.log('NODE events count:', node.data?.events?.length);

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
console.log('\nResolve GO id trên GO domain:', await checkResolve(GO_BASE, goId));
console.log('Resolve GO id trên NODE domain:', await checkResolve(NODE_BASE, goId));
console.log('Resolve NODE id trên GO domain:', await checkResolve(GO_BASE, nodeId));
console.log('Resolve NODE id trên NODE domain:', await checkResolve(NODE_BASE, nodeId));
