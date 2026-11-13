// node shot.cjs <url> <png> <ms> [largura] [zoom: "x,y,passos"]
const { chromium } = require('playwright-core');
(async () => {
  const [url, out, wait, width, zoom] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--disable-gpu'] });
  const ctx = await b.newContext({ viewport: { width: +(width || 2560), height: 1080 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(+(wait || 1500));
  if (zoom) {
    const [x, y, n] = zoom.split(',').map(Number);
    await p.mouse.move(x, y);
    for (let i = 0; i < n; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(150); }
    await p.waitForTimeout(1200);
  }
  await p.screenshot({ path: out });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
