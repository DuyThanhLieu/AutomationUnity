import https from 'https';
const urls = [
"https://img.uniscore.com/football/player/318q66h04okqo9j/image/medium/dark",
"https://img.uniscore.com/football/player/6ypq3nhwgvzmd7o/image/medium/dark",
"https://img.uniscore.com/football/player/4wyrn4hv35knq86/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekhnx46repz/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkhd9kyxqg8/image/medium/dark",
"https://img.uniscore.com/football/player/318q66h4xg6zqo9/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekh3v0drepz/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkh4x6pqg8n/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryohnw2e1q1z/image/medium/dark",
"https://img.uniscore.com/football/player/4jwq2ghvp0jvm0v/image/medium/dark",
"https://img.uniscore.com/football/player/318q66hjk868qo9/image/medium/dark",
"https://img.uniscore.com/football/player/y39mp1h92dymojx/image/medium/dark",
"https://img.uniscore.com/football/player/y39mp1hj8738moj/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhg4x5oql0/image/medium/dark",
"https://img.uniscore.com/football/player/4wyrn4h40egwq86/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7phodlznm2w/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkh490vqg8n/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllhjd06yqvy/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7ph0e0dem2w/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7hyklwvqdy/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllh848g7qvy/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergphnzp6xr8k/image/medium/dark",
"https://img.uniscore.com/football/player/6ypq3nhzvz01md7/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghjw82wr6o/image/medium/dark",
"https://img.uniscore.com/football/player/ednm9whg46yryox/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkhd2p02qg8/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zh87njwql0/image/medium/dark",
"https://img.uniscore.com/football/player/y0or5jhggkypqwz/image/medium/dark",
"https://img.uniscore.com/football/player/1l4rjnhk86vom7v/image/medium/dark",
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
for (const url of urls) results.push({ url, ...(await httpHead(url)) });
const FALLBACK_SIZES = [1270, 2269];
const real = results.filter(r => !FALLBACK_SIZES.includes(r.length) && r.length > 5000);
const fallback = results.filter(r => FALLBACK_SIZES.includes(r.length));
console.log(`DC United - Tổng: ${results.length} | Avatar thật: ${real.length} | Fallback: ${fallback.length}`);
fallback.forEach(f => console.log(`  FALLBACK: ${f.url} (${f.length}B)`));
