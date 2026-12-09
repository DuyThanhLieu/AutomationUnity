import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('https://staging.uniscore.vn/en/football/compare-team/as-roma/270vqal55kr7w0m', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3000);
const info = await p.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const el = els.find(e => e.textContent?.trim() === 'Select team' && e.children.length === 0);
  if (!el) return 'no text node found';
  let chain = [];
  let cur = el;
  for (let i=0;i<5 && cur;i++){ chain.push({tag:cur.tagName, cls: cur.className?.toString?.().slice(0,80)}); cur = cur.parentElement; }
  return chain;
});
console.log(JSON.stringify(info, null, 1));
await b.close();
