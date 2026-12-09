import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('https://staging.uniscore.vn/vi/tennis', { waitUntil: 'networkidle', timeout: 25000 });
await page.waitForTimeout(2000);

const result = await page.evaluate(() => {
  const labels = ['Challenger', 'Exhibition', 'ITF Men', 'ITF Women', 'WTA 125K'];
  const out = [];
  for (const label of labels) {
    const nodes = [...document.querySelectorAll('*')].filter(e =>
      e.childNodes.length === 1 &&
      e.childNodes[0].nodeType === 3 &&
      e.textContent.trim() === label
    );
    if (!nodes.length) { out.push({label, found: false}); continue; }
    const n = nodes[0];
    // walk up until parent has an <img> as a DIRECT descendant within distance 1-2, closest row
    let el = n;
    let found = null;
    for (let i = 0; i < 6 && el; i++) {
      const imgs = el.querySelectorAll('img');
      if (imgs.length === 1) { found = imgs[0].src; break; }
      el = el.parentElement;
    }
    out.push({label, found: true, imgSrc: found, levelsUp: el ? 'found' : 'not found within 6 levels'});
  }
  return out;
});
console.log(JSON.stringify(result, null, 2));

await browser.close();
