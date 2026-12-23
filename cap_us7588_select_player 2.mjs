import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
try {
  await p.goto('https://staging.uniscore.vn/en/basketball/compare-player/lebron-james-test/c467w8raxkmnt8p', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  await p.getByText('Select player', { exact: false }).first().click({timeout:5000});
  await p.waitForTimeout(2000);
  await p.screenshot({path:'/tmp/us7588_select_dialog.png', fullPage:true});
  // thử gõ tên cầu thủ để search
  const search = p.locator('input[type=text], input[placeholder]').first();
  if (await search.count().catch(()=>0)) {
    await search.fill('Stephen Curry');
    await p.waitForTimeout(2500);
    await p.screenshot({path:'/tmp/us7588_search_result.png', fullPage:true});
  }
} catch (e) { console.log('err', e.message); }
await b.close();
