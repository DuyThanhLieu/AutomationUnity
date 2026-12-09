import 'dotenv/config';
import pg from 'pg';
const { Client } = pg;
const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
});
await client.connect();
const cols = await client.query(`
  SELECT column_name, data_type FROM information_schema.columns
  WHERE table_name = 'mp_player' ORDER BY ordinal_position
`);
console.log('mp_player columns:', cols.rows);
await client.end();
