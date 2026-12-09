import https from 'https';

function httpHead(url) {
  return new Promise((resolve) => {
    const req = https.request(url, { method: 'HEAD', timeout: 15000 }, (res) => {
      resolve({ status: res.statusCode, length: res.headers['content-length'] });
      res.resume();
    });
    req.on('error', () => resolve({ status: 0 }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 0 }); });
    req.end();
  });
}

// Messi (chắc chắn có avatar thật) vs 1 ID giả bất kỳ
const messi = await httpHead('https://img.uniscore.com/football/player/s4luxy1od76rihp/image/medium');
console.log('Messi:', messi);

const fakeId = await httpHead('https://img.uniscore.com/football/player/fake000000000id/image/medium');
console.log('Fake ID:', fakeId);

// So sánh với vài cầu thủ trong danh sách mới đẩy
const testIds = ['cq0afil97p3r31c', 'n97akmlc9dcsjyf', '6hqac9l8wvrrihp']; // LA Galaxy players
for (const id of testIds) {
  const r = await httpHead(`https://img.uniscore.com/football/player/${id}/image/medium`);
  console.log(id, ':', r);
}
