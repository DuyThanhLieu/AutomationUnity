import 'dotenv/config';
import pg from 'pg';
import https from 'https';

const { Client } = pg;
const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
});
await client.connect();

// Lấy toàn bộ player thuộc MLS 2026 và Bundesliga 2026-27 qua mp_team + mp_player join qua match/roster
// Cách đơn giản: lấy player theo team thuộc competition đó
const res = await client.query(`
  SELECT DISTINCT p.thesport_id, p.name, t.name as team_name
  FROM mp_player p
  JOIN mp_team t ON p.team_id = t.thesport_id
  JOIN mp_competition_team ct ON ct.team_id = t.thesport_id
  JOIN mp_competition c ON c.thesport_id = ct.competition_id
  WHERE c.name ILIKE '%MLS%' OR c.name ILIKE '%Bundesliga%'
  LIMIT 20
`).catch(e => ({ error: e.message, rows: [] }));

if (res.error) {
  console.log('Query lỗi (schema khác dự đoán):', res.error);
} else {
  console.log('Sample players:', res.rows);
}
await client.end();
