import fs from 'fs';

const list = JSON.parse(fs.readFileSync('/tmp/not-found-177.json', 'utf8'));
console.log('Tổng cần check:', list.length);

async function checkPlayer(id) {
  try {
    const res = await fetch(`https://api.uni-score.com/api/v2/football/player/${id}?language=en`, { signal: AbortSignal.timeout(10000) });
    const j = await res.json();
    return { exists: j.code === 3, name: j.data?.player?.name, team: j.data?.player?.team?.name };
  } catch (e) {
    return { exists: false, error: e.message };
  }
}

const results = [];
let i = 0;
for (const item of list) {
  i++;
  const r = await checkPlayer(item.thesport_id);
  results.push({ ...item, ...r });
  if (i % 50 === 0) console.log(`Đã check ${i}/${list.length}`);
}

fs.writeFileSync('/tmp/checked-313-results.json', JSON.stringify(results, null, 2));

const existing = results.filter(r => r.exists);
const notExisting = results.filter(r => !r.exists);
console.log('\n=== KẾT QUẢ ===');
console.log('Player TỒN TẠI trên hệ thống (có thể đã transfer sang đội khác):', existing.length);
console.log('Player KHÔNG TỒN TẠI trên hệ thống (thesport_id không hợp lệ):', notExisting.length);
