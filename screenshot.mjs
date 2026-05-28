import puppeteer from 'puppeteer';
import { mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const OUT_DIR = resolve(__dirname, 'temporary screenshots');

const url = process.argv[2] || 'http://localhost:3001';
const label = process.argv[3] || '';

const VIEWPORT = { width: 1440, height: 900, deviceScaleFactor: 1 };
const FULL_PAGE = process.env.FULL_PAGE !== '0';

async function nextIndex() {
  await mkdir(OUT_DIR, { recursive: true });
  const files = await readdir(OUT_DIR);
  let max = 0;
  for (const f of files) {
    const m = f.match(/^screenshot-(\d+)(?:-.*)?\.png$/i);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return max + 1;
}

(async () => {
  const idx = await nextIndex();
  const name = label
    ? `screenshot-${idx}-${label.replace(/[^a-z0-9_-]+/gi, '-')}.png`
    : `screenshot-${idx}.png`;
  const outPath = join(OUT_DIR, name);

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport(VIEWPORT);
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });

    // Wait for web fonts to load (custom Google Fonts used in this project)
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    });

    // Auto-scroll the full page so IntersectionObserver-based reveals fire,
    // then force any remaining .reveal elements into their final state.
    await page.evaluate(async () => {
      await new Promise((resolve) => {
        let y = 0;
        const step = window.innerHeight * 0.8;
        const timer = setInterval(() => {
          window.scrollBy(0, step);
          y += step;
          if (y >= document.body.scrollHeight) {
            clearInterval(timer);
            resolve();
          }
        }, 100);
      });
      window.scrollTo(0, 0);
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
    });

    // settle for transitions + layout
    await new Promise(r => setTimeout(r, 900));

    await page.screenshot({
      path: outPath,
      fullPage: FULL_PAGE,
      type: 'png',
    });

    console.log(`Saved: ${outPath}`);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error('Screenshot failed:', err.message);
  process.exit(1);
});
