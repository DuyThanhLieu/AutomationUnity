import fs from 'fs';

const mapped = JSON.parse(fs.readFileSync('/tmp/download-v2-mapped.json', 'utf8'));
const teamLeague = {};
for (const f of mapped) {
  const parts = f.relPath.split('/');
  teamLeague[parts[2]] = parts[0];
}
const teamNames = Object.keys(teamLeague).sort();

const LEAGUE_COUNTRY = {
  'Belgian_Pro_League_2026': 'Belgium',
  'Brazil_Serie_A_2025': 'Brazil',
  'Germany_2_Bundesliga_2025': 'Germany',
  'Germany_Bundesliga_missing': 'Germany',
  'MLS_2026': 'United States',
  'Switzerland_Super_League': 'Switzerland',
  'UEFA_Champions_League_2025': null,
};

// Tên rút gọn cho các đội search thất bại với tên đầy đủ
const SEARCH_OVERRIDE = {
  'Bayer 04 Leverkusen': 'Bayer Leverkusen',
  'Chicago Fire FC': 'Chicago Fire',
  'FC Schalke 04': 'Schalke',
  'Houston Dynamo FC': 'Houston Dynamo',
  'Los Angeles Football Club': 'LAFC',
  'Seattle Sounders FC': 'Seattle Sounders',
  'Vancouver Whitecaps FC': 'Vancouver Whitecaps',
};

async function searchTeam(q) {
  const url = `https://api.uni-score.com/api/v2/search/all?q=${encodeURIComponent(q)}&page=1&sport=football&lang=VN&language=en`;
  const res = await fetch(url);
  const j = await res.json();
  return (j.results || []).filter(r => r.type === 'competitor' && !r.entity.national)
    .map(r => ({ id: r.entity.id, name: r.entity.name, country: r.entity.country?.name, market_value: r.entity.market_value||0, user_count: r.entity.user_count||0 }));
}

function pickBest(matches, league) {
  if (!matches.length) return null;
  const expectedCountry = LEAGUE_COUNTRY[league];
  let pool = matches;
  if (expectedCountry) {
    const filtered = pool.filter(m => m.country === expectedCountry);
    if (filtered.length) pool = filtered;
  }
  // Ưu tiên user_count cao nhất (đội chính luôn có nhiều follower hơn đội trẻ/dự bị)
  pool = [...pool].sort((a,b) => b.user_count - a.user_count);
  return pool[0];
}

const results = {};
const resolved = {};
for (const name of teamNames) {
  const q = SEARCH_OVERRIDE[name] || name;
  const matches = await searchTeam(q);
  results[name] = matches;
  const best = pickBest(matches, teamLeague[name]);
  resolved[name] = best ? { ...best, league: teamLeague[name] } : null;
  console.log(`${name} [${teamLeague[name]}] => ${best ? `${best.name} (${best.id}, uc=${best.user_count})` : 'NO MATCH'}`);
  await new Promise(r => setTimeout(r, 120));
}

const noMatch = Object.entries(resolved).filter(([,v]) => !v).map(([k])=>k);
console.log('\nResolved:', Object.values(resolved).filter(Boolean).length, '/', teamNames.length);
console.log('Still no match:', noMatch);

fs.writeFileSync('/tmp/team-resolved-final.json', JSON.stringify(resolved, null, 2));
