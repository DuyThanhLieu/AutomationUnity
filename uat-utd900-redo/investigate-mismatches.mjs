const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

function diffKeys(a, b, path = '', maxDepth = 3, depth = 0) {
  const diffs = [];
  if (depth > maxDepth) return diffs;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) diffs.push(`${path}: array len ${a.length} vs ${b.length}`);
    return diffs;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keysA = new Set(Object.keys(a));
    const keysB = new Set(Object.keys(b));
    for (const k of keysA) if (!keysB.has(k)) diffs.push(`${path}.${k}: only in GO`);
    for (const k of keysB) if (!keysA.has(k)) diffs.push(`${path}.${k}: only in NODE`);
    for (const k of keysA) {
      if (!keysB.has(k)) continue;
      if (typeof a[k] === 'object' && a[k] !== null) {
        diffs.push(...diffKeys(a[k], b[k], `${path}.${k}`, maxDepth, depth+1));
      } else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) {
        diffs.push(`${path}.${k}: GO=${JSON.stringify(a[k]).slice(0,80)} NODE=${JSON.stringify(b[k]).slice(0,80)}`);
      }
    }
  }
  return diffs;
}

const PID_MESSI = 's4luxy1od76rihp';
const PID_TOLISSO = 'q69zrnleeejrah5';

async function inspect(label, pid, path) {
  const [go, node] = await Promise.all([
    fetchJson(GO_BASE + path.replace('{pid}', pid)),
    fetchJson(NODE_BASE + path.replace('{pid}', pid)),
  ]);
  console.log(`\n### ${label} ###`);
  const diffs = diffKeys(go.data, node.data, 'data');
  if (diffs.length === 0) console.log('  (no top-level diffs found within depth limit)');
  else diffs.slice(0, 15).forEach(d => console.log('  ' + d));
}

await inspect('Messi - honors', PID_MESSI, '/api/v2/football/player/{pid}/honors?language=en');
await inspect('Messi - attribute-overviews', PID_MESSI, '/api/v2/football/player/{pid}/attribute-overviews?language=en');
await inspect('Tolisso - individual-awards', PID_TOLISSO, '/api/v2/football/player/{pid}/individual-awards?language=en');
await inspect('Tolisso - summary-career', PID_TOLISSO, '/api/v2/football/player/{pid}/summary-career?language=en');
await inspect('Tolisso - team-career', PID_TOLISSO, '/api/v2/football/player/{pid}/team-career?language=en');
