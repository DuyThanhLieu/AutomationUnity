import { verifyTeam } from './verify-batch.mjs';
import fs from 'fs';
const data = JSON.parse(fs.readFileSync('/tmp/team_avatars.json','utf8'));

const results = [];
for (const [team, urls] of Object.entries(data)) {
  results.push(await verifyTeam(team, urls));
}
fs.writeFileSync('/tmp/results_columbus_stlouis.json', JSON.stringify(results, null, 2));
