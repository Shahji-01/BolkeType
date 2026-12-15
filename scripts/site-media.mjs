import { chromium } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const out = 'apps/website/media/';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const data = async (path, type) => 'data:' + type + ';base64,' + (await readFile(path)).toString('base64');
  for (const [name, width] of Object.entries({
    byte: 520,
    switch: 520,
    dot: 520,
    horizon: 1920,
    ribbon: 960,
    mark: 128,
  })) {
    const encoded = await p.evaluate(
      async ({ src, width }) => {
        const img = document.createElement('img');
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = Math.min(img.width, width);
        c.height = Math.round((img.height * c.width) / img.width);
        const ctx = c.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/webp', 0.91).split(',')[1];
      },
      { src: await data('apps/desktop/public/' + name + '.png', 'image/png'), width },
    );
    await writeFile(out + name + '.webp', Buffer.from(encoded, 'base64'));
  }
  const asset = (name) => data(out + name + '.webp', 'image/webp');
  const font = await data(
    'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
    'font/woff2',
  );
  const serif = await data(
    'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2',
    'font/woff2',
  );
  await p.setContent(`<style>@font-face{font-family:Inter;src:url(${font})}@font-face{font-family:Accent;src:url(${serif})}body{margin:0;color:white;background:linear-gradient(#0c091e,#191754 54%,#144cee);font:600 34px Inter;letter-spacing:-.05em;padding:72px;height:630px;box-sizing:border-box}header{display:flex;align-items:center;gap:16px}h1{font:560 96px/1.02 Inter;letter-spacing:-.07em;margin:72px 0 30px}em{font:108px/1 Accent;color:#cdd3ff;letter-spacing:-.04em}p{font:450 28px Inter;letter-spacing:-.025em}aside{position:absolute;top:140px;right:48px;width:355px}.wave{position:absolute;width:1200px;left:0;bottom:-110px;opacity:.64;z-index:-1}</style>
 <img class="wave" src="${await asset('horizon')}"><header><img width="58" src="${await asset('mark')}"> BolKe Type</header><h1>Speak your mind.<br><em>Byte does the typing.</em></h1><p>Private voice typing for Windows</p><aside><img width="355" src="${await asset('byte')}"><svg viewBox="0 0 32 27" style="position:absolute;left:116px;top:72px;width:178px;transform:rotate(-5deg);filter:drop-shadow(0 0 5px #43e9be)"><path d="M5 13l3-3 3 3m10 0 3-3 3 3M14 17q2 2 4 0" stroke="#98ffde" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg></aside>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out + 'social.jpg', quality: 92 });
} finally {
  await browser.close();
}
