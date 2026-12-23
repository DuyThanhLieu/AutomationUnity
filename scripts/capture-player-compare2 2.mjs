const eventId = '4m9appl6x0afr6b';
const res = await fetch(`https://opta-api.uniscore.vn/api/v2/football/event/${eventId}/lineups?language=vi`);
const data = await res.json();
console.log(JSON.stringify(data).slice(0, 3000));
