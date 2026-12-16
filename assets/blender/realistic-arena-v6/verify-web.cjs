
const assert = require('node:assert/strict');
const { readFile, mkdir, writeFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { basename, extname, join, resolve, sep } = require('node:path');
const { withChrome, until } = require('../../../tests/phase03-browser.cjs');

const root = resolve(__dirname, '../../..');
const exportDir = join(root, 'assets/export/stageview-3d06');
const threeDir = join(root, 'frontend/node_modules/three');
const renderDir = join(root, 'docs/renders/3d06');
const page = '<!doctype html><meta charset="UTF-8"><title>StageView GLB QA</title>' +
  '<link rel="icon" href="data:,"><style>body{margin:0;background:#0b0e17}</style>' +
  '<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>' +
  '<script type="module" src="/web-probe.js"></script>';

const mime = { '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };

async function main() {
  const manifest = JSON.parse(await readFile(join(exportDir, 'asset-manifest.json'), 'utf8'));
  const allowed = new Set(['asset-manifest.json', manifest.layoutPath, ...manifest.assets.map(a => a.path)]);
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    if (pathname === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end(page);
    const file = basename(pathname);
    let target;
    if (pathname === '/web-probe.js') target = join(__dirname, 'web-probe.js');
    if (pathname === '/export/' + file && allowed.has(file)) target = join(exportDir, file);
    if (pathname.startsWith('/three/')) {
      const candidate = resolve(threeDir, pathname.slice('/three/'.length));
      if (candidate.startsWith(threeDir + sep) && extname(candidate) === '.js') target = candidate;
    }
    if (!target) return res.writeHead(404).end();
    try {
      res.writeHead(200, { 'Content-Type': mime[extname(target)] }).end(await readFile(target));
    } catch (error) {
      res.destroy(error);
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const scenario = async ({ ev, send, errors }) => {
      await until(() => ev('Boolean(window.stageviewAssetCheck)'), 'standalone asset QA module');
      const result = await ev('window.stageviewAssetCheck');
      assert.equal(result.assets, manifest.assets.length);
      assert.equal(result.seats, 1200);
      assert.deepEqual(result.loadingErrors, []);
      assert.deepEqual(result.modes.map(mode => mode.id), ['booking', 'bookingOverview', 'concert']);
      assert(result.modes[1].triangles < .4 * result.modes[0].triangles, 'Overview LOD triangle reduction');
      assert.deepEqual(errors, []);
      await mkdir(renderDir, { recursive: true });
      for (const [mode, name] of [['booking', 'overview-lod0'], ['bookingOverview', 'overview'], ['concert', 'vip']]) {
        await ev('window.paintStageviewMode(' + JSON.stringify(mode) + ')');
        const { data } = await send('Page.captureScreenshot', {
          format: 'png', clip: { x: 0, y: 0, width: 960, height: 540, scale: 1 },
        });
        await writeFile(join(renderDir, name + '.png'), data, 'base64');
      }
      await writeFile(join(exportDir, 'verification-webgl-3d06.json'), JSON.stringify(result, null, 2) + '\n');
      console.log(JSON.stringify(result, null, 2));
    };
    scenario.startUrl = 'http://127.0.0.1:' + server.address().port + '/';
    await withChrome(scenario);
  } finally {
    await new Promise((done, reject) => server.close(error => error ? reject(error) : done()));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
