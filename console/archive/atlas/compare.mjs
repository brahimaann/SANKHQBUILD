import fs from 'node:fs';
// JPEG and GPU rounding can differ between two runs on the same machine.
// Report every non-identical frame. Limit both the area and the mean error.
export async function compare(page, file) {
  const before = fs.readFileSync(file.replace('dist/verification', 'public/atlas/shots'));
  const after = fs.readFileSync(file);
  if (before.equals(after)) return true;
  const result = await page.evaluate(
    async (urls) => {
      const [a, b] = await Promise.all(
        urls.map(async (url) => {
          const img = new Image();
          img.src = url;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, c.width, c.height);
        }),
      );
      if (a.width !== b.width || a.height !== b.height) return null;
      let sum = 0,
        changed = 0;
      for (let i = 0; i < a.data.length; i += 4) {
        let delta = 0;
        for (let k = i; k < i + 3; k++) delta = Math.max(delta, Math.abs(a.data[k] - b.data[k]));
        sum += delta;
        if (delta > 24) changed++;
      }
      const n = a.width * a.height;
      return { changed, ratio: changed / n, mean: sum / n };
    },
    [before, after].map((b) => 'data:image/jpeg;base64,' + b.toString('base64')),
  );
  console.log(file, result);
  return result && result.ratio <= 0.0015 && result.mean <= 0.2;
}
