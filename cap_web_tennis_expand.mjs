import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/tennis', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button,div')].find(e => e.textContent?.trim().startsWith('Live') && e.textContent.trim().length < 15);
  if (el) { el.click(); return true; }
  return false;
});
await p.waitForTimeout(2000);
// expand ITF Men group (has 12 live)
const expanded = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'ITF Men' && e.children.length === 0);
  if (!el) return false;
  const row = el.closest('div[class*=cursor-pointer]') || el.parentElement.parentElement;
  row.click();
  return true;
});
console.log('expanded:', expanded);
await p.waitForTimeout(2500);
await p.screenshot({ path: '/tmp/us6699_itfmen_expanded.png', fullPage: true });
await b.close();
