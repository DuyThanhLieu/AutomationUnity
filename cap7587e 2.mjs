import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
try {
  await p.goto('https://staging.uniscore.vn/en/football/player/florian-thauvin/270vqal16j0s6pk', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  for (const t of ['Compare','Comparison','Statistics']) {
    const el = p.getByText(t, { exact: false }).first();
    if (await el.count().catch(()=>0)) { await el.click({timeout:3000}).catch(()=>{}); await p.waitForTimeout(3000); break; }
  }
  await p.screenshot({ path: '/tmp/us7587_fe_check.png', fullPage: false });
  console.log('screenshot saved');
} catch (e) { console.log('err', e.message); }
await b.close();
