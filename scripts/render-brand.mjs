// Rebuild our icon and the two sizes of waveform artwork with a local Chromium.
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  const images = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = () => canvas.toDataURL().split(',')[1];
    const result = {};
    for (const size of [256, 64, 32, 16]) {
      canvas.width = canvas.height = size;
      ctx.scale(size / 64, size / 64);
      const g = ctx.createLinearGradient(16, 0, 46, 64);
      g.addColorStop(0, '#799dff');
      g.addColorStop(0.48, '#3662ff');
      g.addColorStop(1, '#1632d7');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(0, 0, 64, 64, 16);
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#ffffff52';
      ctx.stroke();
      ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#fff';
      for (const [x, y, h] of [
        [14, 28, 9],
        [23, 19, 25],
        [32, 12, 40],
        [41, 22, 23],
        [50, 26, 10],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x + 1, y);
        ctx.lineTo(x - 1, y + h);
        ctx.stroke();
      }
      result[size] = img();
    }
    for (const wide of [true, false]) {
      canvas.width = wide ? 3200 : 1800;
      canvas.height = wide ? 900 : 620;
      const w = canvas.width,
        h = canvas.height;
      let seed = 41;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      function glow(x, y, r, color) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, color.slice(0, 7) + '00');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2100; i++) {
        const x = random() * w,
          y = random() * h,
          r = 0.28 + random() ** 6 * 1.7;
        ctx.fillStyle = 'rgba(189,213,255,' + (0.07 + random() * 0.56) + ')';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        if (r > 1.92) glow(x, y, 11, '#76aaff66');
      }
      // A twisted bundle of filaments. Different phase offsets open the crests.
      for (let k = 0; k < 3; k++) {
        const gradient = ctx.createLinearGradient(0, 0, w, 0);
        const colors = wide
          ? ['#675cff', '#ae7cff', '#4373ff', '#66dcff', '#87ebff', '#486eff', '#7358ff', '#8edfff']
          : ['#5745db', '#8b6cff', '#7265fa', '#437eff', '#6ac9ff', '#6490ff', '#ab82ff'];
        colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
        const point = (x, t) => {
          const a = wide ? x : x * 0.71 + 0.34;
          const envelope = wide ? 0.85 - 0.65 * Math.exp(-((x - 0.5) ** 2) / 0.012) : 0.99;
          const y =
            Math.sin(a * 13.6 - 1.75 + t * 1.84 + k * 0.54) * 0.225 +
            Math.sin(a * 23.4 + 0.45 - t * 0.96 + k * 0.5) * 0.111 +
            Math.sin(a * 8 + 1.8 + t * 3) * 0.086;
          return (0.53 + envelope * y * (1 - 0.2 * k) + (0.5 - t) * 0.045) * h;
        };
        for (let i = 0; i <= 92; i++) {
          const t = i / 92,
            edge = Math.abs(t - 0.5) * 2;
          ctx.beginPath();
          for (let j = 0; j <= 710; j++) {
            const x = j / 710,
              y = point(x, t);
            ctx.lineTo(w * x, y);
          }
          ctx.lineWidth = i === 0 || i === 92 ? 2 : 1;
          ctx.strokeStyle = gradient;
          ctx.globalAlpha = (0.19 + 0.33 * edge ** 3) / (1 + k * 0.9);
          ctx.stroke();
          ctx.globalAlpha = 1;
          if (i % 9 === 0)
            for (let j = 0; j < 75; j++) {
              const x = random();
              glow(x * w, point(x, t), h * 0.146, '#2246ff02');
            }
          for (let j = 0; j < 55; j++) {
            const x = random(),
              y = point(x, t) + (random() - 0.5) * h * (0.01 + random() ** 3 * 0.18);
            ctx.globalAlpha = random() * 0.7;
            ctx.fillStyle = gradient;
            ctx.fillRect(w * x, y, 1.7, 1.7);
          }
          ctx.globalAlpha = 1;
        }
      }
      result[wide ? 'horizon' : 'ribbon'] = img();
    }
    return result;
  });
  const sizes = [256, 64, 32, 16];
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let pos = header.length;
  const chunks = sizes.map((s, i) => {
    const data = Buffer.from(images[s], 'base64'),
      n = 6 + 16 * i;
    header[n] = header[n + 1] = s % 256;
    header.writeUInt16LE(1, n + 4);
    header.writeUInt16LE(32, n + 6);
    header.writeUInt32LE(data.length, n + 8);
    header.writeUInt32LE(pos, n + 12);
    pos += data.length;
    return data;
  });
  await writeFile('assets/icon.ico', Buffer.concat([header, ...chunks]));
  await writeFile('assets/icon.png', chunks[0]);
  await writeFile('apps/desktop/public/mark.png', chunks[0]);
  await writeFile('apps/desktop/public/ribbon.png', Buffer.from(images.ribbon, 'base64'));
  await writeFile('apps/desktop/public/horizon.png', Buffer.from(images.horizon, 'base64'));
} finally {
  await browser.close();
}
