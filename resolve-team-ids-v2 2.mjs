import fs from 'fs';

const mapped = JSON.parse(fs.readFileSync('/tmp/download-v2-mapped.json', 'utf8'));

// Build league context per team so we can pick the right country/competitor match
const teamLeague = {};
for (const f of mapped) {
  const parts = f.relPath.split('/');
  const league = parts[0];
  const team = parts[2];
  teamLeague[team] = league;
}
const teamNames = Object.keys(teamLeague).sort();
console.log('Unique team names:', teamNames.length);

const LEAGUE_COUNTRY = {
  'Belgian_Pro_League_2026': 'Belgium',
  'Brazil_Serie_A_2025': 'Brazil',
  'Germany_2_Bundesliga_2025': 'Germany',
  'Germany_Bundesliga_missing': 'Germany',
  'MLS_2026': 'USA',
  'Switzerland_Super_League': 'Switzerland',
  'UEFA_Champions_League_2025': null, // multi-country, can't filter
};

async function searchTeam(name) {
  const url = `https://api.uni-score.com/api/v2/search/all?q=${encodeURIComponent(name)}&page=1&sport=football&lang=VN&language=en`;
  const res = await fetch(url);
  const j = await res.json();
  const teamResults = (j.results || []).filter(r => r.type === 'competitor' && !r.entity.national);
  return teamResults.map(r => ({ id: r.entity.id, name: r.entity.name, country: r.entity.country?.name, gender: r.entity.gender }));
}

const results = {};
for (const name of teamNames) {
  const matches = await searchTeam(name);
  results[name] = matches;
  const league = teamLeague[name];
  const expectedCountry = LEAGUE_COUNTRY[league];
  let best = matches[0];
  if (expectedCountry) {
    const filtered = matches.filter(m => m.country === expectedCountry);
    if (filtered.length) best = filtered[0];
  }
  console.log(`${name} [${league}] => ${best ? `${best.name} (${best.id}, ${best.country})` : 'NO MATCH'} ${matches.length > 1 ? `(${matches.length} candidates)` : ''}`);
  await new Promise(r => setTimeout(r, 120));
}

fs.writeFileSync('/tmp/team-search-results-v2.json', JSON.stringify({ results, teamLeague, LEAGUE_COUNTRY }, null, 2));
