import 'dotenv/config';
import pg from 'pg';
const { Client } = pg;
const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
});
await client.connect();

// Tìm mọi bảng có cột chứa "opta" hoặc "stats" trong tên
const tables = await client.query(`
  SELECT table_name, column_name FROM information_schema.columns
  WHERE column_name ILIKE '%opta%' OR column_name ILIKE '%stats_id%' OR column_name ILIKE '%sdapi%'
  ORDER BY table_name
`);
console.log(tables.rows);
await client.end();
