import fs from 'fs';
const data = JSON.parse(fs.readFileSync('/tmp/team_avatars.json','utf8'));
data['Mainz 05'] = [
"https://img.uniscore.com/football/player/n54qllhe0jdqvy9/image/medium/dark",
"https://img.uniscore.com/football/player/6ypq3nh5exdmd7o/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zh8nel6ql0/image/medium/dark",
"https://img.uniscore.com/football/player/4jwq2ghx6e37m0v/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7phw4317m2w/image/medium/dark",
"https://img.uniscore.com/football/player/pxwrxlh1g3oryk0/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4hk4wwq0j6/image/medium/dark",
"https://img.uniscore.com/football/player/ednm9whz40lryox/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryoh2n47oq1z/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh6z9zr510/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllhex20qvy9/image/medium/dark",
"https://img.uniscore.com/football/player/318q66hjl1jqo9j/image/medium/dark",
"https://img.uniscore.com/football/player/318q66hvxwoqo9j/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkhd9428qg8/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhgkonql07/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh0gl9jr51/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh6zvgyr51/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkhdpjgyqg8/image/medium/dark",
"https://img.uniscore.com/football/player/1l4rjnh1d15m7vx/image/medium/dark",
"https://img.uniscore.com/football/player/y39mp1hjoo40moj/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkhdz5eqg8n/image/medium/dark",
"https://img.uniscore.com/football/player/ednm9whged0ryox/image/medium/dark",
"https://img.uniscore.com/football/player/jw2r09hxkd6xrz8/image/medium/dark",
"https://img.uniscore.com/football/player/6ypq3nhzwp38md7/image/medium/dark",
];
fs.writeFileSync('/tmp/team_avatars.json', JSON.stringify(data, null, 2));
console.log('saved', data['Mainz 05'].length);
