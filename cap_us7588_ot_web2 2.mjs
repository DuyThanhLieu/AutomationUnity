import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/basketball/match/bulls-vs-nuggets/a8qv35x04842w1c', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(4000);
const statsClicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button, a')].find(e => e.textContent?.trim() === 'Stats');
  if (el) { el.click(); return true; }
  return false;
});
console.log('stats clicked', statsClicked);
await p.waitForTimeout(2500);
console.log('url now', p.url());
await p.screenshot({path:'/tmp/us7588_ot_stats_all.png', fullPage:true});

// find and click the period selector dropdown "All"
const dropdownClicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button, div')].find(e => e.textContent?.trim() === 'All' );
  if (el) { el.click(); return true; }
  return false;
});
console.log('dropdown clicked', dropdownClicked);
await p.waitForTimeout(1200);
await p.screenshot({path:'/tmp/us7588_ot_period_dropdown.png', fullPage:true});
await b.close();
