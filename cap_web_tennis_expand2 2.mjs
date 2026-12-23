import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
await p.goto('https://staging.uniscore.vn/en/tennis', { waitUntil: 'load', timeout: 60000 }).catch(e=>console.log(e.message));
await p.waitForTimeout(3000);

// find ITF Men row bounding box and click its chevron area (right side)
const box = await p.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.textContent?.trim() === 'ITF Men' && e.children.length === 0);
  const row = el.closest('div.flex, div[class*=items-center]') || el.parentElement;
  let container = row;
  // walk up to find the row with the chevron icon (svg) sibling
  for (let i=0;i<4;i++){ if (container.querySelector('svg')) break; container = container.parentElement; }
  const r = container.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
console.log('box:', JSON.stringify(box));
await p.mouse.click(box.x + box.w - 20, box.y + box.h/2);
await p.waitForTimeout(2000);
await p.screenshot({ path: '/tmp/us6699_expand3.png' });
await b.close();
