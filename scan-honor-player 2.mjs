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
    return { status: res.status, body: await res.json().catch(()=>null) };
  } catch (e) { return { status: 0, error: e.message }; }
}

console.log('=== PLAYER (GET /player/:ref_id) ===');
for (const p of PLAYERS) {
  const path = `/api/v2/football/player/${p.id}?language=en`;
  const [g, o] = await Promise.all([fetchJson(GO+path), fetchJson(OLD+path)]);
  const gData = JSON.stringify(g.body?.data);
  const oData = JSON.stringify(o.body?.data);
  const match = gData === oData;
  console.log(`${p.name}: status GO=${g.status} OLD=${o.status} | data match=${match}`);
  if (!match) {
    // tìm field khác nhau ở top-level player object
    const gp = g.body?.data?.player;
    const op = o.body?.data?.player;
    if (gp && op) {
      for (const key of new Set([...Object.keys(gp), ...Object.keys(op)])) {
        if (typeof gp[key] !== 'object' && JSON.stringify(gp[key]) !== JSON.stringify(op[key])) {
          console.log(`   diff.${key}: GO=${JSON.stringify(gp[key])} OLD=${JSON.stringify(op[key])}`);
        }
      }
    }
  }
}

console.log('');
console.log('=== HONORS (GET /player/:id/honors) ===');
for (const p of PLAYERS) {
  const path = `/api/v2/football/player/${p.id}/honors?language=en`;
  const [g, o] = await Promise.all([fetchJson(GO+path), fetchJson(OLD+path)]);
  const gArr = g.body?.data || [];
  const oArr = o.body?.data || [];
  const gCount = gArr?.length || 0;
  const oCount = oArr?.length || 0;
  const match = JSON.stringify(gArr) === JSON.stringify(oArr);
  console.log(`${p.name}: GO count=${gCount} OLD count=${oCount} | match=${match}`);
  if (!match && gArr && oArr) {
    const gKeys = new Set(gArr.map(h=>h.honor_name+h.last_season));
    const oKeys = new Set(oArr.map(h=>h.honor_name+h.last_season));
    for (const k of oKeys) if (!gKeys.has(k)) console.log(`   Chỉ có ở OLD, thiếu ở GO: ${k}`);
    for (const k of gKeys) if (!oKeys.has(k)) console.log(`   Chỉ có ở GO, thiếu ở OLD: ${k}`);
  }
}
