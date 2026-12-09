import 'dotenv/config';
import pg from 'pg';
const { Client } = pg;
const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
});
await client.connect();

// Tổng số row trong mp_player
const count = await client.query(`SELECT count(*) FROM mp_player`);
console.log('Tổng row mp_player:', count.rows[0].count);

// Sample vài opta_id thật trong bảng để xem format
const sample = await client.query(`SELECT thesport_id, opta_id FROM mp_player WHERE opta_id IS NOT NULL LIMIT 5`);
console.log('Sample rows:', sample.rows);

// Thử tìm đúng 1 opta_id cụ thể bằng LIKE thay vì =
const like = await client.query(`SELECT thesport_id, opta_id FROM mp_player WHERE opta_id LIKE '%542429%'`);
console.log('LIKE 542429:', like.rows);
await client.end();
