import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('api.uni-score.com') && url.includes('football') && (url.includes('compare') || url.includes('vs'))) {
    captured.push(`${res.status()} ${url}`);
  }
});

await page.goto('https://uniscore.com/vi/football/match/venezia-sassuolo/a8qv3rlqlk43r1c#lineups', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2500);

// open player popup
await page.mouse.click(345, 560);
await page.waitForTimeout(2000);

// screenshot popup header area to inspect icons precisely
await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/prod-popup-header-check.png', clip: { x: 0, y: 190, width: 450, height: 150 } }).catch(e => console.log('ss err', e.message));

// try multiple candidate coordinates for the compare icon
for (const [x, y, label] of [[388, 275, 'A'], [387, 217, 'B'], [420, 275, 'C']]) {
  console.log(`trying click at ${label} (${x},${y})`);
}

await browser.close();
