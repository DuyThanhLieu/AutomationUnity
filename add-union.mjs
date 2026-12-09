import fs from 'fs';
const data = JSON.parse(fs.readFileSync('/tmp/team_avatars.json','utf8'));
data['Union Berlin'] = [
"https://img.uniscore.com/football/player/4wyrn4helnoq86p/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7ph96pxm2wd/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhjvd1ql07/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh473k8r51/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllh890gqvy9/image/medium/dark",
"https://img.uniscore.com/football/player/jw2r09hj7kerz84/image/medium/dark",
"https://img.uniscore.com/football/player/zp5rzghpzvogq82/image/medium/dark",
"https://img.uniscore.com/football/player/965mkyhelgwjr1g/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7hlwo1qdyj/image/medium/dark",
"https://img.uniscore.com/football/player/318q66howgdqo9j/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergph3xljr8k0/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7h0ye4qdyj/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh1kvdr510/image/medium/dark",
"https://img.uniscore.com/football/player/318q66h01v8qo9j/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4hvy9vvq0j/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zh1ggeql07/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkhd68zqg8n/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllhdp84qvy9/image/medium/dark",
"https://img.uniscore.com/football/player/ednm9whevd2xryo/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7hokdjqdyj/image/medium/dark",
"https://img.uniscore.com/football/player/y39mp1hyd87mojx/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4h0k9zgq0j/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zh8zkv6ql0/image/medium/dark",
];
fs.writeFileSync('/tmp/team_avatars.json', JSON.stringify(data, null, 2));
console.log('saved', data['Union Berlin'].length);
