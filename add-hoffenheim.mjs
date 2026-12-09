import fs from 'fs';
const data = JSON.parse(fs.readFileSync('/tmp/team_avatars.json','utf8'));
data['Hoffenheim'] = [
"https://img.uniscore.com/football/player/3glrw7hw066qdyj/image/medium/dark",
"https://img.uniscore.com/football/player/y39mp1hjypyymoj/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7hydv64qdy/image/medium/dark",
"https://img.uniscore.com/football/player/965mkyh4oj2r1ge/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhgvxpzql0/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryoh2n60q1zp/image/medium/dark",
"https://img.uniscore.com/football/player/jw2r09hjp8nrz84/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh49067r51/image/medium/dark",
"https://img.uniscore.com/football/player/318q66hvn2v6qo9/image/medium/dark",
"https://img.uniscore.com/football/player/jw2r09hw615rz84/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7ph9o662m2w/image/medium/dark",
"https://img.uniscore.com/football/player/1l4rjnhzj8dwm7v/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryohdwo1q1zp/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8gh83zpxr6o/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7hw58vqdyj/image/medium/dark",
"https://img.uniscore.com/football/player/pxwrxlhjww67ryk/image/medium/dark",
"https://img.uniscore.com/football/player/zp5rzghxwn4kq82/image/medium/dark",
"https://img.uniscore.com/football/player/zp5rzghpk7x5q82/image/medium/dark",
"https://img.uniscore.com/football/player/y0or5jh3994nqwz/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhgnxw8ql0/image/medium/dark",
"https://img.uniscore.com/football/player/4wyrn4h4pw4nq86/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh4dy38r51/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7phwoolkm2w/image/medium/dark",
];
fs.writeFileSync('/tmp/team_avatars.json', JSON.stringify(data, null, 2));
console.log('saved', data['Hoffenheim'].length);
