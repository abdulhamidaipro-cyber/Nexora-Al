import puppeteer from 'puppeteer';
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const OUT = resolve(__dirname, 'temporary screenshots');

const SECTIONS = [
  { id: '#hero', name: 'hero' },
  { id: '#services', name: 'services' },
  { id: '#process', name: 'process' },
  { id: '#work', name: 'work' },
  { id: '#contact', name: 'contact' },
];

(async () => {
  await mkdir(OUT, { recursive: true });
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://localhost:3001', { waitUntil: 'networkidle0', timeout: 60000 });

  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((r) => {
      let y = 0;
      const t = setInterval(() => {
        window.scrollBy(0, window.innerHeight * 0.8);
        y += window.innerHeight * 0.8;
        if (y >= document.body.scrollHeight) { clearInterval(t); r(); }
      }, 80);
    });
    window.scrollTo(0, 0);
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
  });

  await new Promise((r) => setTimeout(r, 600));

  for (const s of SECTIONS) {
    const y = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      return rect.top + window.scrollY - 70;
    }, s.id);
    await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: 'instant' }), y);
    await new Promise((r) => setTimeout(r, 500));
    const path = join(OUT, `audit-${s.name}.png`);
    await page.screenshot({ path, fullPage: false, type: 'png' });
    console.log(`Saved (y=${y}):`, path);
  }
  await browser.close();
})();
