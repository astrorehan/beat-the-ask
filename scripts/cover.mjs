// Print the same sleeve, projected hardware and test credits the player will use.
// Everything is served from the web sources through an in-process request handler.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { badge, turntable, skin, marketIcon, magicIcon } from '../web/ui.js';
import { credits } from '../shared/rules.js';
import { openEdition } from '../web/edition.js';

const root = fileURLToPath(new URL('../web/', import.meta.url));
const sample = JSON.parse(
  await readFile(new URL('../assets/afterglow.json', import.meta.url), 'utf8'),
);
const { r: record, story } = await openEdition(sample);
const deck = `<div class="product">${turntable(record, sample.source.operator)}</div>`;
const art = `
  <div class="byline">${badge}<span>Solana Blitz</span><i></i>V11</div>
  <h1>Beat <span>the Ask</span></h1>
  <div class="proof"><span class="credit-token"></span><s>${credits(story.ask)}</s><span class="marker">›››</span><strong>${credits(story.quote.total)} <small>cr</small></strong></div>
  <div class="partners">${marketIcon(2, 48)} Solana <i></i> ${magicIcon(56)} MagicBlock</div>
  ${deck}`;
const style = `
*{animation:none!important;transition:none!important}
:root,body{background:transparent;color-scheme:normal;color:#fff;position:relative;width:100%;height:100%;overflow:hidden}
body{isolation:isolate}
body:not(.isolated){background:#0a0a0c}
body:not(.isolated) .product::before {
  content:''; position:absolute; z-index:-1; width:178%; aspect-ratio:8/5;
  top:50%;left:48%;translate:-50% -50%;opacity:.87;
  mask:url('/art/halftone.webp') center/100% 100% no-repeat;
  background:linear-gradient(110deg,var(--color),var(--label) 60%,var(--tint));
}
h1{position:absolute;top:24.5%;left:6.2%;font:760 172px/.99 Unbounded,sans-serif;letter-spacing:-.048em;transform:skewX(-5deg)}
h1 span{display:block;font-size:143px;word-spacing:.012em}
.product{position:absolute;right:4.5%;width:49%;top:17%}
.on-deck {width:100%}
.product .sleeve {width:45%;left:-4%;top:23%;box-shadow:2px 2px #fff8,4px 6px #302124,0 26px 26px #0008,18px 4px 23px #05050880}
.product .phono{filter:drop-shadow(0 21px 15px #0009)}
.byline,.partners{display:flex;align-items:center;position:absolute;left:6.5%;font-weight:600;gap:22px;letter-spacing:-.035em;text-shadow:0 4px 4px #08061578}
.byline{top:9%;font-size:43px;color:#c6c5cc}
.byline span{color:#f6f6f7}
.byline .wordmark-graphic{width:85px;height:85px}
.partners{bottom:10%;font-size:41px;color:#fafafa}
i{height:36px;width:2px;margin:0 8px;background:#ffffff45}
.proof{display:flex;position:absolute;align-items:center;left:6.1%;top:63%;gap:29px;color:#cacace;line-height:1;font-size:83px;letter-spacing:-.062em;font-weight:650}
.proof .credit-token{--token:110px;filter:drop-shadow(0 7px 3px #000a)}
.proof strong{font-size:100px;color:#8bf0c7;letter-spacing:-.072em}
.proof small{font-size:58%;font-weight:600;letter-spacing:-.06em}
.proof s{text-decoration-thickness:5px;text-decoration-color:#ffffffa6}
.proof .marker{font-size:87px;font-weight:245;letter-spacing:-.04em;color:#eee;translate:0 -4px}
.isolated .product{top:6%;right:8%;width:83%}
.isolated .product .phono{filter:none}
.isolated .on-deck::before{display:none}
`;

export async function renderCover(browser, isolated = false) {
  const viewport = isolated ? { width: 1200, height: 806 } : { width: 1920, height: 1080 };
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  try {
    const assets = await build({
      entryPoints: [join(root, 'style.css')],
      bundle: true,
      minify: true,
      write: false,
      external: ['/art/*', '/fonts/*'],
    });
    const html = `<!doctype html><html><meta charset="utf-8">
      <style>${assets.outputFiles[0].text}${style}</style>
      <body class="${isolated ? 'isolated' : ''}" style="${skin(record.artwork)}">${isolated ? deck : art}</body></html>`;
    const origin = 'https://cover.invalid';
    const failed = [];
    await page.route('**/*', (route) => {
      const { pathname, origin: source } = new URL(route.request().url());
      if (source === origin) {
        if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
        if (/^\/(art|fonts)\/[\w.-]+\.(woff2|webp)$/.test(pathname))
          return route.fulfill({ path: join(root, pathname) });
      }
      failed.push(pathname);
      return route.abort();
    });
    await page.goto(origin);
    await page.evaluate(async () => {
      await document.fonts.ready;
      if (!document.body.classList.contains('isolated')) {
        const title = document.querySelector('h1').getBoundingClientRect();
        const cover = document.querySelector('.sleeve').getBoundingClientRect();
        if (title.right + 15 > cover.left)
          throw Error('Cover title reaches the sleeve. ' + title.right + ' vs ' + cover.left);
      }
      await Promise.all([...document.images].map((image) => image.decode()));
    });
    if (failed.length) throw new Error('Unknown cover assets ' + failed.join(', '));
    if (isolated) return await page.screenshot({ omitBackground: true });
    const session = await page.context().newCDPSession(page);
    const { data } = await session.send('Page.captureScreenshot', { format: 'webp', quality: 95 });
    return Buffer.from(data, 'base64');
  } finally {
    await page.close();
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const output = resolve(process.argv[2] || 'showcase/cover.webp');
  await mkdir(dirname(output), { recursive: true });
  const browser = await chromium.launch();
  try {
    await writeFile(output, await renderCover(browser));
    console.log('Printed 1920 × 1080', output);
  } finally {
    await browser.close();
  }
}
