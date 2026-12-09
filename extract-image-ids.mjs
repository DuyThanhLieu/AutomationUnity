// Kiểm tra xem endpoint có chấp nhận truyền trực tiếp opta_id KHÔNG (thay vì thesport_id)
// vì báo cáo ban đầu nói domain "img.uniscore.com" check bằng "player_id" - có thể id đó
// chính là 1 dạng đã map sẵn, không phải thesport_id thô.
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
// Test opta_id dạng số trực tiếp (không qua map) cho 1 vài cầu thủ MLS mới
const testCases = [
  { label: 'Puig opta numeric (từ ảnh MLS thư mục?)', id: '204587' }, // Toronto FC file
  { label: 'Random numeric test', id: '542429' },
];
for (const t of testCases) {
  const r = await httpHead(`https://img.uniscore.com/football/player/${t.id}/image/medium/dark`);
  console.log(t.label, t.id, ':', r);
}
