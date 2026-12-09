import https from 'https';
import fs from 'fs';

function download(url, dest) {
  return new Promise((resolve) => {
    https.get(url, (res) => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        fs.writeFileSync(dest, Buffer.concat(chunks));
        resolve(res.statusCode);
      });
    }).on('error', () => resolve(0));
  });
}

// Tải ảnh thật của vài cầu thủ khác nhau để so sánh byte-by-byte
const players = [
  { id: 's4luxy1od76rihp', name: 'messi' },
  { id: 'cq0afil97p3r31c', name: 'puig' },
  { id: 'n97akmlc9dcsjyf', name: 'reus' },
];
for (const p of players) {
  await download(`https://img.uniscore.com/football/player/${p.id}/image/medium`, `/tmp/avatar_${p.name}.png`);
}
