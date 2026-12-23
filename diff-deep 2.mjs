const GO_BASE = 'https://api.uni-score.com';
const NODE_BASE = 'https://opta-api.uniscore.vn';
const PID = 's4luxy1od76rihp';

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

function diffKeys(a, b, path = '') {
  const diffs = [];
  if (typeof a !== typeof b) {
    diffs.push(`${path}: type ${typeof a} vs ${typeof b}`);
    return diffs;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) diffs.push(`${path}: array length ${a.length} vs ${b.length}`);
    const len = Math.min(a.length, b.length, 3);
    for (let i = 0; i < len; i++) diffs.push(...diffKeys(a[i], b[i], `${path}[${i}]`));
    return diffs;
  }
  if (a && b && typeof a === 'object') {
    const keysA = new Set(Object.keys(a));
    const keysB = new Set(Object.keys(b));
    for (const k of keysA) if (!keysB.has(k)) diffs.push(`${path}.${k}: only in GO`);
    for (const k of keysB) if (!keysA.has(k)) diffs.push(`${path}.${k}: only in NODE`);
    for (const k of keysA) {
      if (keysB.has(k) && typeof a[k] !== 'object') {
        if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) {
          diffs.push(`${path}.${k}: GO=${JSON.stringify(a[k])} NODE=${JSON.stringify(b[k])}`);
        }
      } else if (keysB.has(k)) {
        diffs.push(...diffKeys(a[k], b[k], `${path}.${k}`));
      }
    }
    return diffs;
  }
  if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push(`${path}: GO=${JSON.stringify(a)} NODE=${JSON.stringify(b)}`);
  return diffs;
}

async function compare(name, path) {
  const [go, node] = await Promise.all([
    fetchJson(GO_BASE + path),
    fetchJson(NODE_BASE + path),
  ]);
  console.log(`=== ${name} ===`);
  const diffs = diffKeys(go.data, node.data, 'data');
  if (diffs.length === 0) console.log('  no field-level diffs (top 3 array items)');
  else diffs.slice(0, 20).forEach(d => console.log('  ' + d));
  console.log('');
}

await compare('player/:ref_id', `/api/v2/football/player/${PID}?language=en`);
await compare('events/last', `/api/v2/football/player/${PID}/events/last/1?language=en`);
