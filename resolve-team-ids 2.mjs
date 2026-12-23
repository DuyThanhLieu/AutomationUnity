import fs from 'fs';

const mapped = JSON.parse(fs.readFileSync('/tmp/download-v2-mapped.json', 'utf8'));

const teams = new Set();
for (const f of mapped) {
  const parts = f.relPath.split('/');
  teams.add(parts[2]); // team name folder
}
const teamNames = Array.from(teams).sort();
console.log('Unique team names:', teamNames.length);

async function searchTeam(name) {
  const url = `https://api.uni-score.com/api/v2/search/all?q=${encodeURIComponent(name)}&page=1&sport=football&lang=VN&language=en`;
  const res = await fetch(url);
  const j = await res.json();
  const teamResults = (j.results || []).filter(r => r.type === 'team');
  return teamResults.map(r => ({ id: r.entity.id, name: r.entity.name, country: r.entity.country?.name }));
}

const results = {};
for (const name of teamNames) {
  const matches = await searchTeam(name);
  results[name] = matches;
  console.log(name, '=>', matches.map(m => `${m.name} (${m.id}, ${m.country})`).join(' | ') || 'NO MATCH');
  await new Promise(r => setTimeout(r, 150));
}

fs.writeFileSync('/tmp/team-search-results.json', JSON.stringify(results, null, 2));
