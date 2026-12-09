import fs from 'fs';

const data = JSON.parse(fs.readFileSync('/tmp/team-search-results-v2.json', 'utf8'));
const { results, teamLeague, LEAGUE_COUNTRY } = data;

const YOUTH_PATTERN = /\bU1[0-9]\b|\bU2[0-9]\b|\bII\b|\(Y\)|\(w\)|\(W\)|Women|Reserve|B$|\bB team\b/i;

function pickBest(name, matches, league) {
  const expectedCountry = LEAGUE_COUNTRY[league];
  let pool = matches.filter(m => !YOUTH_PATTERN.test(m.name));
  if (expectedCountry) {
    const filtered = pool.filter(m => m.country === expectedCountry);
    if (filtered.length) pool = filtered;
  }
  if (pool.length === 0) pool = matches; // fallback nếu lọc quá tay
  // Ưu tiên tên khớp gần nhất với folder name (so khớp chuỗi con)
  const exactish = pool.filter(m => m.name.toLowerCase().includes(name.toLowerCase().split(' ')[0].toLowerCase()));
  const finalPool = exactish.length ? exactish : pool;
  return finalPool[0] || null;
}

const resolved = {};
const noMatch = [];
for (const [name, matches] of Object.entries(results)) {
  const league = teamLeague[name];
  const best = pickBest(name, matches, league);
  if (best) {
    resolved[name] = { ...best, league };
  } else {
    noMatch.push(name);
    resolved[name] = null;
  }
}

console.log('Resolved:', Object.values(resolved).filter(Boolean).length, '/', Object.keys(resolved).length);
console.log('No match:', noMatch);

fs.writeFileSync('/tmp/team-resolved.json', JSON.stringify(resolved, null, 2));

// In ra để review nhanh các trường hợp nghi ngờ (nhiều candidates)
for (const [name, matches] of Object.entries(results)) {
  if (matches.length > 5) {
    console.log(`\n${name} [${teamLeague[name]}] -> chosen: ${resolved[name]?.name} (${resolved[name]?.id})`);
    console.log('  candidates:', matches.slice(0,8).map(m=>`${m.name}(${m.country})`).join(', '));
  }
}
