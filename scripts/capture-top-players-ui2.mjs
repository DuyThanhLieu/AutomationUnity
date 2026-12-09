import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const captured = [];
page.on('response', async (res) => {
  const url = res.url();
  if (url.includes('top-players')) captured.push(url);
});

await page.goto('https://staging.uniscore.vn/vi/basketball/compare-team/bara-vs-lleida/mfiws1oatwjsdxd/2l31xg2ax5ysjyf', { waitUntil: 'networkidle', timeout: 25000 }).catch(e => console.log('goto err', e.message));
await page.waitForTimeout(2000);

// click on team name/logo to go to team page
const teamLink = await page.$$eval('a, div', els => els.filter(e => e.textContent?.trim() === 'Bara').map(e => e.outerHTML.slice(0,200)));
console.log('Bara candidates:', JSON.stringify(teamLink.slice(0,5), null, 2));

await page.getByText('Bara', { exact: true }).first().click({ timeout: 5000 }).catch(e => console.log('click err', e.message));
await page.waitForTimeout(2000);
console.log('URL after click:', page.url());

const tabTexts = await page.$$eval('button, a, div[role="tab"]', els => els.map(e => e.textContent?.trim()).filter(t => t && t.length < 40));
console.log('tabs:', JSON.stringify([...new Set(tabTexts)], null, 2));

await page.screenshot({ path: '/private/tmp/claude-501/-Users-thanhlieu-Documents-AutomationUnity/5ea22527-f7f9-49f1-94c7-041889e72798/scratchpad/bball-team-page2.png', fullPage: true }).catch(e => console.log('ss err', e.message));

await browser.close();
