import https from 'https';
import fs from 'fs';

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

const FALLBACK_SIZES = [1270, 2269];

export async function verifyTeam(teamName, urls) {
  const results = [];
  for (const url of urls) results.push({ url, ...(await httpHead(url)) });
  const real = results.filter(r => !FALLBACK_SIZES.includes(r.length) && r.length > 5000);
  const fallback = results.filter(r => FALLBACK_SIZES.includes(r.length));
  const errors = results.filter(r => r.status !== 200);
  console.log(`${teamName}: total=${results.length} real=${real.length} fallback=${fallback.length} error=${errors.length}`);
  if (fallback.length) fallback.forEach(f => console.log(`  FALLBACK: ${f.url}`));
  return { teamName, total: results.length, real: real.length, fallback: fallback.length, error: errors.length, fallbackUrls: fallback.map(f=>f.url) };
}
