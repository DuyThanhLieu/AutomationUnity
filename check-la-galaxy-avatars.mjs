import https from 'https';
const urls = [
"https://img.uniscore.com/football/player/k82rekh17g3repz/image/medium/dark",
"https://img.uniscore.com/football/player/1l4rjnhz379lm7v/image/medium/dark",
"https://img.uniscore.com/football/player/ednm9whgjxjeryo/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghpx9kvr6o/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergphn204vr8k/image/medium/dark",
"https://img.uniscore.com/football/player/4wyrn4hvd60q86p/image/medium/dark",
"https://img.uniscore.com/football/player/6ypq3nh58vemd7o/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkh3o98qg8n/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhgdjjjql0/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7hzn66qdyj/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergphvjgpvr8k/image/medium/dark",
"https://img.uniscore.com/football/player/jw2r09hx6y2krz8/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7phw14j5m2w/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekhy0zjvrep/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekhv1dzrepz/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekhy6x33rep/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zh8x1klql0/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryohjnz5q1zp/image/medium/dark",
"https://img.uniscore.com/football/player/318q66hvw66nqo9/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllh8j6vyqvy/image/medium/dark",
"https://img.uniscore.com/football/player/4jwq2ghx8zw8m0v/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7h1ovoqdyj/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghpxklr6od/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4h0l5zeq0j/image/medium/dark",
"https://img.uniscore.com/football/player/dn1m1gh8gnldmoe/image/medium/dark",
"https://img.uniscore.com/football/player/ednm9whgyz5zryo/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghpwyw7r6o/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdehldyglr51/image/medium/dark",
"https://img.uniscore.com/football/player/y0or5jhed7g9qwz/image/medium/dark",
"https://img.uniscore.com/football/player/zp5rzgh29z0q82w/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergphvxy9er8k/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryohj43wq1zp/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7ho5x4qdyj/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghj9w30r6o/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh452xr510/image/medium/dark",
"https://img.uniscore.com/football/player/pxwrxlh98z40ryk/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhz2x2dql0/image/medium/dark",
"https://img.uniscore.com/football/player/pxwrxlhz7oe0ryk/image/medium/dark",
];

function httpHead(url) {
  return new Promise((resolve) => {
    const req = https.request(url, { method: 'HEAD', timeout: 15000 }, (res) => {
      resolve({ status: res.statusCode, length: Number(res.headers['content-length']||0) });
      res.resume();
    });
    req.on('error', () => resolve({ status: 0, length: 0 }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, length: 0 }); });
    req.end();
  });
}

const results = [];
for (const url of urls) {
  const r = await httpHead(url);
  results.push({ url, ...r });
}

const FALLBACK_SIZES = [1270, 2269]; // đã xác định: 1270=fallback nhỏ, 2269=fallback not-found
const real = results.filter(r => !FALLBACK_SIZES.includes(r.length) && r.length > 5000);
const fallback = results.filter(r => FALLBACK_SIZES.includes(r.length));

console.log(`Tổng: ${results.length} | Avatar thật (>5KB): ${real.length} | Fallback: ${fallback.length}`);
if (fallback.length > 0) {
  console.log('\nCác cầu thủ đang dùng fallback (chưa có avatar thật):');
  fallback.forEach(f => console.log(`  ${f.url} (${f.length} bytes)`));
}
