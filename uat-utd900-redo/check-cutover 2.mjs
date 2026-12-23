const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
async function fetchJson(url) { const res = await fetch(url); return res.json(); }
const PID = 'q69zrnleeejrah5';
const [go, node] = await Promise.all([
  fetchJson(GO_BASE + `/api/v2/football/player/${PID}/events/last/1?language=en`),
  fetchJson(NODE_BASE + `/api/v2/football/player/${PID}/events/last/1?language=en`),
]);
console.log('GO tournament:', go.data.events[0].tournament.id, go.data.events[0].tournament.name);
console.log('NODE tournament:', node.data.events[0].tournament.id, node.data.events[0].tournament.name);
async function resolve(base, id) {
  const r = await fetchJson(base + `/api/v2/football/unique-tournament/${id}?language=en`);
  return r.code;
}
console.log('Resolve GO id on GO:', await resolve(GO_BASE, go.data.events[0].tournament.id));
console.log('Resolve NODE id on NODE:', await resolve(NODE_BASE, node.data.events[0].tournament.id));
