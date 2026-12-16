const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { withChrome, until } = require('./phase03-browser.cjs');

const landing = (process.env.STAGEVIEW_SITE_URL ?? 'http://127.0.0.1:5173') + '/preview';
const same = (a, b) =>
  a.every((value, index) => Math.abs(value - b[index]) < 1e-6);

withChrome(
  async ({
    ev,
    send,
    errors,
    hooks,
    mouse,
    clickButton,
    waitMode,
    seatId,
    pose,
    rect,
    selectSeat,
    setMetrics,
  }) => {
    const output = 'docs/references/phase-04';
    await mkdir(output, { recursive: true });

    async function capture(name) {
      await ev('window.scrollTo(0, 0)');
      await mouse('mouseMoved', 5, 5);
      await delay(270);
      if (process.env.STAGEVIEW_NO_SCREENSHOTS === '1') return;
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(output, name + '.png'), data, 'base64');
    }

    async function quality(level) {
      await ev(`(() => { const select = document.querySelector('[aria-label="Graphics quality"]');
      select.value = ${JSON.stringify(level)};
      select.dispatchEvent(new Event('change', {bubbles:true}));
    })()`);
      await until(
        () =>
          ev(
            `document.querySelector('[aria-label="Graphics quality"]').value === ${JSON.stringify(level)}`,
          ),
        'quality preference',
      );
      await delay(180);
    }

    async function benchmark() {
      await clickButton('Debug');
      const sample = () =>
        ev(
          'Array.from(document.querySelectorAll("#preview-debug dd"), x => x.textContent)',
        );
      await until(
        async () => (await sample()).every((x) => /^[0-9]/.test(x)),
        'renderer measurements',
      );
      const samples = [];
      for (let i = 0; i < 3; i++) {
        await delay(670);
        samples.push(await sample());
      }
      await clickButton('Debug');
      return samples;
    }

    await until(
      async () => (await pose()).speakerAsset,
      'GLB instanced batches',
    );
    const start = await pose();
    assert.equal(start.seats, 1200);
    assert.equal(start.interior, false);
    const benchmarks = {};
    for (const level of ['LOW', 'MEDIUM', 'HIGH']) {
      await quality(level);
      benchmarks[level] = await benchmark();
      const state = await pose();
      assert.equal(state.seatMesh, start.seatMesh);
      assert.equal(state.seats, 1200);
      assert(same(start.position, state.position));
    }
    console.log(
      'Renderer samples [FPS, draw calls, triangles]:',
      JSON.stringify(benchmarks),
    );
    const loaded = await ev(
      `performance.getEntriesByType('resource').filter(entry => entry.name.endsWith('/models/equipment/line-array.glb')).length`,
    );
    assert.equal(loaded, 1);
    const warmed = await pose();
    for (let cycle = 0; cycle < 3; cycle++) {
      await quality('LOW');
      await quality('MEDIUM');
      await quality('HIGH');
    }
    const after = await pose();
    assert.equal(after.geometries, warmed.geometries);
    assert.equal(after.textures, warmed.textures);
    console.log(
      'Stable renderer resources [geometries, textures]:',
      after.geometries,
      after.textures,
    );
    await capture('overview');

    await clickButton('Top view');
    await waitMode('Overview');
    await capture('top');
    const viewport = await rect();
    for (const heading of [0, Math.PI / 2]) {
      await clickButton('Reset view');
      const angle = Math.atan2(0.72, 1.14);
      const mx = Math.round(viewport.x + viewport.width / 2);
      const my = Math.round(viewport.y + viewport.height / 2);
      const dx = Math.round(
        ((angle - heading) * viewport.height) / (2 * Math.PI),
      );
      await mouse('mousePressed', mx, my, {
        button: 'left',
        buttons: 1,
        clickCount: 1,
      });
      await mouse('mouseMoved', mx + dx, my - 24, {
        button: 'left',
        buttons: 1,
      });
      await mouse('mouseReleased', mx + dx, my - 24, {
        button: 'left',
        clickCount: 1,
      });
      const camera = await pose();
      assert(
        Math.abs(Math.atan2(camera.position[0], camera.position[2]) - heading) <
          0.05,
      );
    }
    await clickButton('Reset view');
    await waitMode('Overview');
    const box = await rect();
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    await mouse('mousePressed', x, y, {
      button: 'right',
      buttons: 2,
      clickCount: 1,
    });
    await mouse('mouseMoved', x - 65, y + 136, { button: 'right', buttons: 2 });
    await mouse('mouseReleased', x - 65, y + 136, {
      button: 'right',
      clickCount: 1,
    });
    for (let index = 0; index < 9; index++) {
      await mouse('mouseWheel', x, y, { deltaX: 0, deltaY: -120 });
      await delay(28);
    }
    await capture('close-stage');

    await clickButton('Right Grandstand');
    await waitMode('Right Grandstand');
    await capture('close-seating');

    const seats = [
      ['vip-front', 'VIP Floor', 'vip-floor', { first: true, runway: true }],
      ['vip-runway', 'VIP Floor', 'vip-floor', { runway: true, middle: 5 }],
      [
        'premium-center',
        'Premium Floor',
        'premium-floor',
        { middle: 6, center: true },
      ],
      ['premium-rear', 'Premium Floor', 'premium-floor', { middle: 12 }],
      ['standard-left', 'Left Grandstand', 'left-grandstand', { high: true }],
      [
        'standard-right',
        'Right Grandstand',
        'right-grandstand',
        { high: true },
      ],
      ['standard-rear', 'Rear Grandstand', 'rear-grandstand', { high: true }],
    ];
    for (const [file, label, section, constraints] of seats) {
      await clickButton(label);
      await waitMode(label);
      const selected = await selectSeat({ section, ...constraints });
      await clickButton('View from seat');
      await waitMode('Seat view');
      const inside = await pose();
      assert(inside.interior && same(inside.position, selected.eye));
      assert.equal(inside.fov, 65);
      assert(inside.stageAlignment > 0.999999);
      if (file === 'premium-center') {
        await quality('LOW');
        assert(same((await pose()).position, inside.position));
        assert.equal(await seatId(), selected.id);
        await quality('HIGH');
      }
      console.log('Seat view:', selected.id, selected.eye);
      await capture(file);
      await clickButton('Back to map');
      await waitMode(label);
      assert.equal((await pose()).interior, false);
    }

    await setMetrics(390, 844, true);
    await send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 2,
    });
    await quality('AUTO');
    await until(
      () =>
        ev(
          'document.querySelector(".graphics-setting select option:checked").textContent.includes("low")',
        ),
      'mobile Auto low',
    );
    await clickButton('Reset view');
    await waitMode('Overview');
    assert.equal((await pose()).seats, 1200);
    assert(Math.abs((await pose()).dpr - 0.85) < 0.0001);
    await capture('mobile-low');
    console.log('Mobile emulation samples:', JSON.stringify(await benchmark()));

    await quality('MEDIUM');
    await send('Page.reload');
    await until(
      () =>
        ev(
          "document.querySelector('.graphics-setting select')?.value === 'MEDIUM'",
        ),
      'persisted Medium preset',
    );
    await until(
      () => ev('document.querySelector("canvas[data-engine]")?.width > 200'),
      'reloaded canvas',
    );

    let intercepted = 0;
    hooks.set('Fetch.requestPaused', ({ requestId }) => {
      intercepted++;
      setTimeout(() => {
        void send('Fetch.failRequest', { requestId, errorReason: 'Failed' });
      }, 1150);
    });
    await send('Fetch.enable', {
      patterns: [
        {
          urlPattern: '*/models/equipment/line-array.glb',
          requestStage: 'Request',
        },
      ],
    });
    await send('Page.navigate', { url: landing + '?fallback-test=1' });
    await until(
      () =>
        ev(
          'document.querySelector(".arena-asset-status")?.textContent.includes("Loading")',
        ),
      'asset loading status',
    );
    await until(
      () =>
        ev(
          'document.querySelector(".arena-asset-status")?.textContent.includes("Procedural")',
        ),
      'procedural asset fallback',
    );
    assert.equal(intercepted, 1);
    await clickButton('VIP Floor');
    await waitMode('VIP Floor');
    await send('Fetch.disable');
    hooks.delete('Fetch.requestPaused');
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
        return kind === 'webgl2' ? null : original.call(this, kind, ...args);
      };
    })()`,
    });
    await send('Page.reload');
    await until(
      () =>
        ev(
          'document.querySelector("[role=alert]")?.textContent.includes("WebGL 2 is unavailable")',
        ),
      'WebGL fallback',
    );
    assert.deepEqual(
      errors.filter(
        (error) =>
          typeof error !== 'string' || !error.includes('net::ERR_FAILED'),
      ),
      [],
    );
    console.log(
      'PASS GLB cache, loading and failure, 3 presets + Auto/persistence, fixed camera and seat identity, 7 seat views and mobile graphics.',
    );
  },
).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
