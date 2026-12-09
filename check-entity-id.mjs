import 'dotenv/config';
import pg from 'pg';
const { Client } = pg;
const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
});
await client.connect();

const sample = await client.query(`SELECT thesport_id, opta_id, opta_entity_id FROM mp_team WHERE opta_entity_id IS NOT NULL LIMIT 5`);
console.log('mp_team sample:', sample.rows);

// Thử tìm player Bundesliga cụ thể - team "1 FC Koln" opta id 502821
const teamTry = await client.query(`SELECT thesport_id, name, opta_entity_id FROM mp_team WHERE name ILIKE '%koln%' OR name ILIKE '%köln%'`);
console.log('Team Koln:', teamTry.rows);
await client.end();
