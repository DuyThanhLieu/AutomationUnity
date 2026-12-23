const GO_BASE = 'https://opta-api.uniscore.vn';   // Go / api-football-players (MỚI)
const NODE_BASE = 'https://api.uni-score.com';     // NestJS / opta-api (CŨ)

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

const MESSI = 's4luxy1od76rihp';
const TOLISSO = 'q69zrnleeejrah5';

async function compareSummary(pid, label) {
  const path = `/api/v2/football/player/${pid}/summary?language=en`;
  const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);
  console.log(`\n### SUMMARY - ${label} ###`);
  console.log('month | GO(mới) matches/rating | NODE(cũ) matches/rating | match?');
  const g = go.data.summary, n = node.data.summary;
  for (let i=0;i<g.length;i++){
    const same = g[i].total_matches===n[i].total_matches && g[i].total_rating===n[i].total_rating;
    console.log(`${g[i].date} | ${g[i].total_matches}/${g[i].total_rating} | ${n[i].total_matches}/${n[i].total_rating} | ${same?'OK':'DIFF'}`);
  }
}

async function compareHonors(pid, label) {
  const path = `/api/v2/football/player/${pid}/honors?language=en`;
  const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);
  console.log(`\n### HONORS - ${label} ###`);
  const gNames = new Set((go.data||[]).map(h=>h.honor_name+h.last_season));
  const nNames = new Set((node.data||[]).map(h=>h.honor_name+h.last_season));
  console.log('GO(mới) count:', go.data?.length, '| NODE(cũ) count:', node.data?.length);
  for (const h of nNames) if (!gNames.has(h)) console.log('  Chỉ có ở NODE(cũ), thiếu ở GO(mới):', h);
  for (const h of gNames) if (!nNames.has(h)) console.log('  Chỉ có ở GO(mới), thiếu ở NODE(cũ):', h);
}

async function compareAttrOverview(pid, label) {
  const path = `/api/v2/football/player/${pid}/attribute-overviews?language=en`;
  const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);
  console.log(`\n### ATTRIBUTE-OVERVIEWS - ${label} ###`);
  console.log('GO(mới) keys:', Object.keys(go.data||{}));
  console.log('NODE(cũ) keys:', Object.keys(node.data||{}));
}

async function compareTransferHistory(pid, label) {
  const path = `/api/v2/football/player/${pid}/transfer-history?language=en`;
  const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);
  console.log(`\n### TRANSFER-HISTORY - ${label} ###`);
  const g0 = go.data?.transferHistory?.[0];
  const n0 = node.data?.transferHistory?.[0];
  console.log('GO(mới) first entry transferFeeDescription:', g0?.transferFeeDescription);
  console.log('NODE(cũ) first entry transferFeeDescription:', n0?.transferFeeDescription);
}

async function compareCareer(pid, label, endpoint) {
  const path = `/api/v2/football/player/${pid}/${endpoint}?language=en`;
  const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);
  console.log(`\n### ${endpoint.toUpperCase()} - ${label} ###`);
  const g0 = go.data?.[0];
  const n0 = node.data?.[0];
  console.log('GO(mới) first season:', JSON.stringify(g0));
  console.log('NODE(cũ) first season:', JSON.stringify(n0));
}

async function compareIndividualAwards(pid, label) {
  const path = `/api/v2/football/player/${pid}/individual-awards?language=en`;
  const [go, node] = await Promise.all([fetchJson(GO_BASE+path), fetchJson(NODE_BASE+path)]);
  console.log(`\n### INDIVIDUAL-AWARDS - ${label} ###`);
  console.log('GO(mới):', JSON.stringify(go.data).slice(0,200));
  console.log('NODE(cũ):', JSON.stringify(node.data).slice(0,200));
}

await compareSummary(MESSI, 'Messi');
await compareHonors(MESSI, 'Messi');
await compareAttrOverview(MESSI, 'Messi');
await compareTransferHistory(MESSI, 'Messi');
await compareIndividualAwards(TOLISSO, 'Tolisso');
await compareCareer(TOLISSO, 'Tolisso', 'summary-career');
await compareCareer(TOLISSO, 'Tolisso', 'team-career');
