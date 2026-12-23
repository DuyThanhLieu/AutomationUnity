import { Client } from 'pg';
const client = new Client({ host: process.env.DB_HOST, port: 5432, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, ssl: false });
await client.connect();

// Tìm trận "advancing match" đã status finished/live gần đây nhất để chắc chắn có trên UI thật (dữ liệu live/kết thúc đồng bộ tốt hơn upcoming)
const res = await client.query(`
  SELECT se.id, se.start_timestamp, se.status_id, ht.name as home_name, at.name as away_name, st.name as stage_name
  FROM sport_events se
  JOIN stages st ON st.id = se.stage_id
  LEFT JOIN competitors ht ON ht.id = se.home_team_id
  LEFT JOIN competitors at ON at.id = se.away_team_id
  WHERE st.name = 'advancing match' AND se.status_id IN (6,7,8)
  ORDER BY se.start_timestamp DESC
  LIMIT 5
`);
console.log(JSON.stringify(res.rows, null, 1));
await client.end();
