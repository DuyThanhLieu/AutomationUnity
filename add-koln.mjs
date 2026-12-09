import fs from 'fs';
const data = JSON.parse(fs.readFileSync('/tmp/team_avatars.json','utf8'));
data['1 FC Koln'] = [
"https://img.uniscore.com/football/player/ednm9wh93y6ryox/image/medium/dark",
"https://img.uniscore.com/football/player/965mkyh754wr1ge/image/medium/dark",
"https://img.uniscore.com/football/player/6ypq3nhwjxogmd7/image/medium/dark",
"https://img.uniscore.com/football/player/vjxm8ghpw2zr6od/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekh35y8repz/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7ph0jve7m2w/image/medium/dark",
"https://img.uniscore.com/football/player/l5ergphvd40gr8k/image/medium/dark",
"https://img.uniscore.com/football/player/4jwq2ghvjg3m0ve/image/medium/dark",
"https://img.uniscore.com/football/player/n54qllhx96wnqvy/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7ph0j45xm2w/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7phw1108m2w/image/medium/dark",
"https://img.uniscore.com/football/player/jw2r09hjn23rz84/image/medium/dark",
"https://img.uniscore.com/football/player/6ypq3nhldjdmd7o/image/medium/dark",
"https://img.uniscore.com/football/player/jw2r09hx028prz8/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdeh42vz8r51/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zh8wd28ql0/image/medium/dark",
"https://img.uniscore.com/football/player/l7oqdehl156zr51/image/medium/dark",
"https://img.uniscore.com/football/player/1l4rjnhkkyx8m7v/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4hzl06q0j6/image/medium/dark",
"https://img.uniscore.com/football/player/318q66hn081qo9j/image/medium/dark",
"https://img.uniscore.com/football/player/2y8m4zhgkj4ql07/image/medium/dark",
"https://img.uniscore.com/football/player/965mkyhex2zor1g/image/medium/dark",
"https://img.uniscore.com/football/player/8yomo4hkjwj9q0j/image/medium/dark",
"https://img.uniscore.com/football/player/x7lm7ph0zdem2wd/image/medium/dark",
"https://img.uniscore.com/football/player/k82rekh8151repz/image/medium/dark",
];
fs.writeFileSync('/tmp/team_avatars.json', JSON.stringify(data, null, 2));
console.log('saved', data['1 FC Koln'].length);
