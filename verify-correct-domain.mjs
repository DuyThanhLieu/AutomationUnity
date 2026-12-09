const GO_STAGING = 'https://staging-player-svc.uniscore.vn';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 'q69zrnleeejrah5'; // Tolisso

async function fetchJson(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    return { status: res.status, body: await res.json().catch(()=>null) };
  } catch(e) { return { status: 0, error: e.message }; }
}

const path = `/api/v2/football/player/${PID}/events/last/1?language=en`;
const [go, node] = await Promise.all([
  fetchJson(GO_STAGING+path),
  fetchJson(NODE_BASE+path),
]);

console.log('GO STAGING status:', go.status, go.error||'');
console.log('NODE status:', node.status);

if (go.body?.data?.events?.[0]) {
  console.log('GO tournament:', go.body.data.events[0].tournament.id, go.body.data.events[0].tournament.name);
}
if (node.body?.data?.events?.[0]) {
  console.log('NODE tournament:', node.body.data.events[0].tournament.id, node.body.data.events[0].tournament.name);
}

async function checkResolve(base, id) {
  const url = `${base}/api/v2/football/unique-tournament/${id}?language=en`;
  const r = await fetchJson(url);
  return r.body?.code ?? r.status;
}

if (go.body?.data?.events?.[0] && node.body?.data?.events?.[0]) {
  const goId = go.body.data.events[0].tournament.id;
  const nodeId = node.body.data.events[0].tournament.id;
  console.log('\nResolve GO id trên GO staging:', await checkResolve(GO_STAGING, goId));
  console.log('Resolve GO id trên NODE:', await checkResolve(NODE_BASE, goId));
  console.log('Resolve NODE id trên GO staging:', await checkResolve(GO_STAGING, nodeId));
  console.log('Resolve NODE id trên NODE:', await checkResolve(NODE_BASE, nodeId));
}
