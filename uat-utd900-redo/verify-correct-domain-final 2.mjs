const GO_BASE = 'https://opta-api.uniscore.vn';   // ĐÚNG: Go / api-football-players
const NODE_BASE = 'https://api.uni-score.com';     // ĐÚNG: NestJS / opta-api (cũ)

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const PID = 'q69zrnleeejrah5'; // Tolisso

const path = `/api/v2/football/player/${PID}/events/last/1?language=en`;
const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);

const goEv = go.data.events[0];
const nodeEv = node.data.events[0];
console.log('GO (opta-api.uniscore.vn) tournament:', goEv.tournament.id, goEv.tournament.name);
console.log('NODE (api.uni-score.com) tournament:', nodeEv.tournament.id, nodeEv.tournament.name);

async function checkResolve(base, id) {
  const url = `${base}/api/v2/football/unique-tournament/${id}?language=en`;
  const r = await fetchJson(url);
  return r.code;
}

const goId = goEv.tournament.id;
const nodeId = nodeEv.tournament.id;
console.log('\nResolve GO id trên GO domain:', await checkResolve(GO_BASE, goId));
console.log('Resolve NODE id trên NODE domain:', await checkResolve(NODE_BASE, nodeId));
