import fs from 'fs';
const data = JSON.parse(fs.readFileSync('/tmp/team_avatars.json','utf8'));
data['San Diego FC'] = [
"https://img.uniscore.com/football/player/4jwq2ghvp9ezm0v/image/medium/dark",
"https://img.uniscore.com/football/player/dn1m1ghn3glomoe/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghgoyd6r6o/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergphpzpnr8k0/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllhd2wxqvy9/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh0v3wer51/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryohnjl1q1zp/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7phodo7m2wd/image/medium/dark",
"https://img.uniscore.com/football/player/3glrw7hj1yowqdy/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhgpyzql07/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergphv703r8k0/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7ph0n5nm2wd/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4hvd95q0j6/image/medium/dark",
"https://img.uniscore.com/football/player/zp5rzghz917kq82/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh452xr510/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4hv25d0q0j/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhzng0zql0/image/medium/dark",
"https://img.uniscore.com/football/player/y39mp1h9gv3mojx/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghjl8onr6o/image/medium/dark",
];
fs.writeFileSync('/tmp/team_avatars.json', JSON.stringify(data, null, 2));
console.log('saved', data['San Diego FC'].length);
