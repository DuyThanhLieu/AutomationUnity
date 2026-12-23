import fs from 'fs';

const OUT = '/Users/thanhlieu/Documents/AutomationUnity/all-team-results.json';

export function loadResults() {
  if (!fs.existsSync(OUT)) return [];
  try {
    return JSON.parse(fs.readFileSync(OUT, 'utf8'));
  } catch {
    return [];
  }
}

export function appendResult(entry) {
  const arr = loadResults();
  // avoid dup by teamName
  const idx = arr.findIndex(x => x.teamName === entry.teamName);
  if (idx >= 0) arr[idx] = entry;
  else arr.push(entry);
  fs.writeFileSync(OUT, JSON.stringify(arr, null, 2));
}

export function alreadyDone(teamName) {
  const arr = loadResults();
  return arr.some(x => x.teamName === teamName);
}
