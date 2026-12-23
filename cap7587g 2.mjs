import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
try {
  await p.goto('https://staging.uniscore.vn/en/football/player/florian-thauvin/270vqal16j0s6pk', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(4000);
  await p.getByText('Player Stats', { exact: false }).first().click({timeout:5000});
  await p.waitForTimeout(4000);

  const rows = await p.evaluate(() => {
    const out = [];
    const labels = ['Goals','Fouls','Red cards','Yellow cards','Was fouled','Offsides','Errors leading to goal'];
    document.querySelectorAll('*').forEach(el => {
      const txt = el.textContent?.trim();
      if (labels.includes(txt) && el.children.length === 0) {
        // tìm value kế bên (thường là sibling)
        const parent = el.closest('div');
        const valueEl = parent?.querySelector('span, div:last-child');
        out.push({label: txt, parentHTML: parent?.outerHTML?.slice(0,300)});
      }
    });
    return out;
  });
  console.log(JSON.stringify(rows, null, 1).slice(0, 3000));
} catch (e) { console.log('err', e.message); }
await b.close();
