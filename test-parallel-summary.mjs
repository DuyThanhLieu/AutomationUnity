const GO = 'https://opta-api.uniscore.vn';
const OLD = 'https://api.uni-score.com';
const PID = 'q69zrnleeejrah5';

async function fetchJson(url) {
  const start = Date.now();
  const res = await fetch(url);
  const j = await res.json();
  return { j, ms: Date.now() - start };
}

// Gọi THẬT SỰ song song, cùng lúc
const [go, old] = await Promise.all([
  fetchJson(`${GO}/api/v2/football/player/${PID}/summary?language=en`),
  fetchJson(`${OLD}/api/v2/football/player/${PID}/summary?language=en`),
]);

console.log('GO response time:', go.ms, 'ms');
console.log('OLD response time:', old.ms, 'ms');
console.log('');
console.log('month | GO | OLD | match?');
const g = go.j.data.summary, o = old.j.data.summary;
for (let i=0;i<g.length;i++){
  const same = g[i].total_matches===o[i].total_matches && g[i].total_rating===o[i].total_rating;
  console.log(`${g[i].date} | ${g[i].total_matches}/${g[i].total_rating} | ${o[i].total_matches}/${o[i].total_rating} | ${same?'OK':'DIFF'}`);
}
