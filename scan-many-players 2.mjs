const GO = 'https://opta-api.uniscore.vn';
const OLD = 'https://api.uni-score.com';

const PLAYERS = [
  { name: 'Tolisso', id: 'q69zrnleeejrah5' },
  { name: 'Messi', id: 's4luxy1od76rihp' },
  { name: 'Saka', id: 'a8qv3rl7657pr1c' },
  { name: 'Gabriel', id: 'a8qv3rlwh11n7fj' },
  { name: 'Ben White', id: '7xdat6lcov8r35v' },
  { name: 'Odegaard', id: '7xdat6lkroqr35v' },
  { name: 'Saliba', id: 'sybadnl6m789whq' },
  { name: 'Neuer', id: 'c467w80oglyrt8p' },
  { name: 'Kimmich', id: 'q69zrnlely9rah5' },
  { name: 'Gnabry', id: 'gk7aeqlfho3r6iv' },
  { name: 'Davies', id: '54cvbml137mrl7t' },
  { name: 'Musiala', id: '6hqac9lq5vmpvme' },
];

async function fetchJson(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    return await res.json();
  } catch (e) { return null; }
}

let totalMonths = 0, matchCount = 0, matchesDiffCount = 0, ratingOnlyDiffCount = 0;
let goHigher = 0, oldHigher = 0, equal = 0;
const detailedDiffs = [];

for (const p of PLAYERS) {
  const path = `/api/v2/football/player/${p.id}/summary?language=en`;
  const [g, o] = await Promise.all([fetchJson(GO+path), fetchJson(OLD+path)]);
  if (!g?.data?.summary || !o?.data?.summary) { console.log(`${p.name}: lỗi lấy dữ liệu`); continue; }
  const gs = g.data.summary, os = o.data.summary;
  for (let i=0;i<gs.length;i++){
    totalMonths++;
    const matchesSame = gs[i].total_matches === os[i].total_matches;
    const ratingSame = gs[i].total_rating === os[i].total_rating;
    if (matchesSame && ratingSame) { matchCount++; continue; }
    if (!matchesSame) {
      matchesDiffCount++;
      if (gs[i].total_matches > os[i].total_matches) goHigher++;
      else if (gs[i].total_matches < os[i].total_matches) oldHigher++;
      else equal++;
    } else if (!ratingSame) {
      ratingOnlyDiffCount++;
    }
    detailedDiffs.push({
      player: p.name, date: gs[i].date,
      go: `${gs[i].total_matches}/${gs[i].total_rating}`,
      old: `${os[i].total_matches}/${os[i].total_rating}`,
    });
  }
}

console.log(`Tổng số tháng đã check: ${totalMonths} (${PLAYERS.length} player x 12 tháng)`);
console.log(`Khớp hoàn toàn: ${matchCount}`);
console.log(`Lệch total_matches: ${matchesDiffCount} (Go cao hơn: ${goHigher}, Old cao hơn: ${oldHigher})`);
console.log(`Chỉ lệch rating (matches giống nhau): ${ratingOnlyDiffCount}`);
console.log('');
console.log('=== CHI TIẾT CÁC THÁNG LỆCH ===');
detailedDiffs.forEach(d => console.log(`${d.player} | ${d.date} | GO=${d.go} | OLD=${d.old}`));
