import fs from 'fs';
const data = JSON.parse(fs.readFileSync('/tmp/team_avatars.json','utf8'));
data['Charlotte FC'] = [
"https://img.uniscore.com/football/player/dn1m1gho2z8moep/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zh8ne3ql07/image/medium/dark",
"https://img.uniscore.com/football/player/1l4rjnh1ngpm7vx/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhz46egql0/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh6lgdr510/image/medium/dark",
"https://img.uniscore.com/football/player/ednm9wh6v74ryox/image/medium/dark",
"https://img.uniscore.com/football/player/4jwq2ghvjjkm0ve/image/medium/dark",
"https://img.uniscore.com/football/player/6ypq3nhzvxnnmd7/image/medium/dark",
"https://img.uniscore.com/football/player/ednm9whgjxlkryo/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllh8l6epqvy/image/medium/dark",
"https://img.uniscore.com/football/player/dn1m1ghojzymoep/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghj9ezkr6o/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8gh4ln1r6od/image/medium/dark",
"https://img.uniscore.com/football/player/4wyrn4h9w19q86p/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryohnjl1q1zp/image/medium/dark",
"https://img.uniscore.com/football/player/4jwq2ghx8n57m0v/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergphege97r8k/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4hvwn34q0j/image/medium/dark",
"https://img.uniscore.com/football/player/zp5rzghxn4dnq82/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryohg9g24q1z/image/medium/dark",
"https://img.uniscore.com/football/player/dj2ryohgjzg8q1z/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekhyg99prep/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4hv97geq0j/image/medium/dark",
"https://img.uniscore.com/football/player/pxwrxlhjk4vzryk/image/medium/dark",
"https://img.uniscore.com/football/player/965mkyh4en1r1ge/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekh3166wrep/image/medium/dark",
"https://img.uniscore.com/football/player/23xmvkhdljlqg8n/image/medium/dark",
];
fs.writeFileSync('/tmp/team_avatars.json', JSON.stringify(data, null, 2));
console.log('saved', data['Charlotte FC'].length);
