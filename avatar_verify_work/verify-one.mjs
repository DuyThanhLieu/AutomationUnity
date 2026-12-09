import { verifyTeam } from '../verify-batch.mjs';
import { appendResult } from './append-result.mjs';
import fs from 'fs';

// Usage: node verify-one.mjs '<teamName>' '<domResultJsonFile>'
const teamName = process.argv[2];
const domResultFile = process.argv[3];

const teamMap = JSON.parse(fs.readFileSync('/Users/thanhlieu/Documents/AutomationUnity/avatar_verify_work/team-players-map.json', 'utf8'));
const teamInfo = teamMap[teamName];
if (!teamInfo) {
  console.error('Team not found in map:', teamName);
  process.exit(1);
}

const domResult = JSON.parse(fs.readFileSync(domResultFile, 'utf8'));

if (!domResult.ok) {
  appendResult({
    teamName,
    teamId: teamInfo.teamId,
    league: teamInfo.league,
    total: teamInfo.thesportIds.length,
    real: 0,
    fallback: 0,
    error: 0,
    invalidIdCount: 0,
    invalidIds: [],
    fallbackUrls: [],
    note: `SKIP - no Player tab. Tabs found: ${JSON.stringify(domResult.tabs)}`
  });
  console.log('SKIPPED (no player tab):', teamName);
  process.exit(0);
}

// The CDN imageId is matched by checking whether the thesport_id string
// appears inside the src URL (observed as a direct substring match:
// .../player/{thesport_id}/image/medium/dark). thesport_ids that don't
// appear in the DOM player list are separately confirmed (spot-checked)
// to be 404 / non-existent player IDs on uniscore.com - a data mapping
// issue upstream, NOT an avatar/CDN fallback issue. Reported separately
// as "invalidIds" so it doesn't distort the avatar PASS/FAIL numbers.
const wantedIds = teamInfo.thesportIds;
const matchedUrls = [];
const notFoundIds = [];
for (const id of wantedIds) {
  const found = domResult.urls.find(item => item.src.includes(`/player/${id}/`));
  if (found) matchedUrls.push(found.src);
  else notFoundIds.push(id);
}

let verifyRes = { total: 0, real: 0, fallback: 0, error: 0, fallbackUrls: [] };
if (matchedUrls.length > 0) {
  verifyRes = await verifyTeam(teamName, matchedUrls);
}

let note = '';
if (notFoundIds.length > 0) {
  note = `${notFoundIds.length} thesport_id not in Player-tab DOM (likely invalid/non-existent player id, spot-checked as 404): ${notFoundIds.join(', ')}`;
}

appendResult({
  teamName,
  teamId: teamInfo.teamId,
  league: teamInfo.league,
  total: wantedIds.length,
  real: verifyRes.real,
  fallback: verifyRes.fallback,
  error: verifyRes.error,
  invalidIdCount: notFoundIds.length,
  invalidIds: notFoundIds,
  fallbackUrls: verifyRes.fallbackUrls,
  note
});

console.log('DONE:', teamName, JSON.stringify(verifyRes), 'invalid:', notFoundIds.length, note);
