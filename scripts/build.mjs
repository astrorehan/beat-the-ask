import { mkdirSync, cpSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { build } from 'esbuild';
import { copyRecordings, instruments } from './music.mjs';
import { portableKit, notices } from './portable-kit.mjs';
import { openEdition } from '../web/edition.js';
import { saleAudit } from '../web/sale-audit.js';
import { artSource } from '../web/ui.js';
import { devnetEdition } from '../shared/samples.js';
import { arcadeBundle, houseCatalog } from './arcade.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
export const output = join(project, 'dist');
export async function packageWeb() {
  const web = join(project, 'web');
  const opts = {
    bundle: true,
    minify: true,
    target: 'es2022',
    legalComments: 'none',
    external: ['/art/*', '/fonts/*'],
    charset: 'utf8',
    logLevel: 'warning',
  };
  const worker = await build({
    ...opts,
    entryPoints: [join(project, 'audio/processor.js')],
    format: 'iife',
    write: false,
  });
  const define = {
    ...instruments(),
    __MIX_SOURCE__: JSON.stringify(worker.outputFiles[0].text),
    __ARCADE_CUTS__: JSON.stringify(houseCatalog().map((record) => record.cut)),
  };
  const [kit, arcade] = await Promise.all([
    portableKit(project, opts, define),
    arcadeBundle({ hosted: true }),
  ]);
  // Give the shop a small summary from the same verified sale as the player.
  // The full receipt bundle is only loaded when someone opens the replay.
  const asset = (name) => JSON.parse(readFileSync(join(project, 'assets', name), 'utf8'));
  const devnet = devnetEdition(asset('devnet-proof.json'));
  const checked = await openEdition(devnet);
  const { timings, confirmedWithinBeat, feesLamports } = saleAudit(checked, devnet.links);
  const result = await build({
    ...opts,
    entryPoints: [join(web, 'app.js'), join(web, 'live.js'), join(web, 'style.css')],
    format: 'esm',
    outdir: output,
    write: false,
    define: {
      ...define,
      __DEVNET_REPORT__: JSON.stringify({ timings, confirmedWithinBeat, feesLamports }),
    },
    legalComments: 'eof',
  });
  const page = readFileSync(join(web, 'index.html'));
  rmSync(output, { force: true, recursive: true });
  mkdirSync(output, { recursive: true });
  for (const file of result.outputFiles) writeFileSync(file.path, file.contents);
  writeFileSync(join(output, 'index.html'), page);
  writeFileSync(
    join(output, 'live.html'),
    page
      .toString('utf8')
      .replace('src="/app.js"', 'src="/live.js"')
      .replace('Beat the Ask • Record store', 'Beat the Ask • MagicBlock'),
  );
  writeFileSync(join(output, 'arcade.html'), arcade.html);
  writeFileSync(join(output, 'arcade.js'), arcade.code);
  writeFileSync(join(output, 'arcade.css'), arcade.css);
  writeFileSync(join(output, 'player-kit.json'), JSON.stringify(kit));
  const player = readFileSync(join(web, 'turntable.html'), 'utf8');
  writeFileSync(
    join(output, 'turntable.html'),
    player.replace('<!--notices-->', () => JSON.stringify(kit.credits).replaceAll('<', '\\u003c')),
  );
  for (const [name, edition] of [
    ['example.html', asset('afterglow.json')],
    ['devnet.html', devnet],
  ]) {
    const { r } = edition === devnet ? checked : await openEdition(edition);
    const cover = readFileSync(join(web, artSource(r, edition.source.operator))).toString('base64');
    const data = { edition, cover, credits: kit.credits };
    if (name === 'devnet.html') {
      data.resale = asset('devnet-ownership.json').transfers.at(-1);
    }
    writeFileSync(
      join(output, name),
      player
        .replace('id="licenses"', 'id="pressing"')
        .replace('<!--notices-->', () => JSON.stringify(data).replaceAll('<', '\\u003c')),
    );
  }
  writeFileSync(join(output, 'turntable.js'), kit.source);
  writeFileSync(join(output, 'turntable.css'), kit.style);
  writeFileSync(join(output, 'credits.txt'), notices(project));
  for (const name of ['art', 'fonts', 'favicon.svg', 'manifest.webmanifest']) {
    const path = join(web, name);
    if (existsSync(path)) cpSync(path, join(output, name), { recursive: true });
  }
  copyRecordings(output, houseCatalog());
  return output;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await packageWeb();
  console.log('Built the storefront in ' + output);
}
