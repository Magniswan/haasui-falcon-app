// SPDX-License-Identifier: MIT
// Run with Node 18+: node --test scripts/test_compat.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const modulePath = pathToFileURL(path.join(__dirname, '../templates/src/compat/device-profile.js')).href;
const compat = import(modulePath);

test('known model aliases can start UI offline without a probe', async () => {
  const { resolveCompatibility } = await compat;
  const result = resolveCompatibility({ model: 'X6P' });
  assert.equal(result.source, 'preset');
  assert.equal(result.profile.logicalWidth, 960);
  assert.equal(result.profile.logicalHeight, 266);
  assert.deepEqual(result.profile.displayRect, { x: 107, y: 0, width: 266, height: 960 });
  assert.ok(result.warnings.includes('FIRMWARE_NOT_CONFIRMED'));
});

test('live screen config overrides historical geometry even on a known model', async () => {
  const { resolveCompatibility } = await compat;
  const result = resolveCompatibility({ model: 'X6P', firmware: 'new-firmware',
    configuration: { screen: { width: 1000, height: 300, direction: 90, xoffset: 5, yoffset: 8 } } });
  assert.equal(result.source, 'runtime');
  assert.equal(result.profile.logicalWidth, 1000);
  assert.deepEqual(result.profile.displayRect, { x: 8, y: 5, width: 300, height: 1000 });
  assert.ok(result.warnings.includes('FIRMWARE_DIFFERS_FROM_PRESET'));
});

test('unknown model can use configuration without a model-specific branch', async () => {
  const { resolveCompatibility } = await compat;
  const result = resolveCompatibility({ model: 'unlisted',
    configuration: { screen: { width: 900, height: 260, direction: 0 } } });
  assert.equal(result.profile.viewPortWidth, 900);
  assert.equal(result.known, null);
  assert.equal(result.profile.displayRect, null);
});

test('Space One and Space X separate native viewport, page and video rotations', async () => {
  const { resolveCompatibility, pageStyles } = await compat;
  const one = resolveCompatibility({ model: 'Space One', firmware: '5.4.1' });
  const spaceX = resolveCompatibility({ model: 'Space X' });
  assert.equal(one.profile.videoRotation, 270);
  assert.equal(spaceX.profile.videoRotation, 90);
  for (const result of [one, spaceX]) {
    assert.equal(result.profile.logicalWidth, 1210);
    assert.equal(result.profile.logicalHeight, 568);
    assert.equal(result.profile.viewPortWidth, 568);
    assert.equal(result.profile.uiRotation, 270);
    assert.deepEqual(pageStyles(result.profile).root, { width: '568px', height: '1210px' });
    assert.equal(pageStyles(result.profile).content.top, '1210px');
  }
});

test('portrait config handles absent/non-landscape video hints and rejects invalid hints', async () => {
  const { profileFromFalconConfig } = await compat;
  for (const hint of [undefined, 0, 180]) {
    const profile = profileFromFalconConfig({ screen: { width: 300, height: 1000, direction: 180, video_direction: hint } });
    assert.equal(profile.videoRotation, 90);
    assert.equal(profile.uiRotation, 270);
  }
  assert.throws(() => profileFromFalconConfig({ screen: { width: 300, height: 1000, direction: 0, video_direction: 45 } }));
});

test('missing display offsets preserve usable UI and do not invent media coordinates', async () => {
  const { resolveCompatibility, logicalRectToDisplay } = await compat;
  for (const model of ['A6 Pro', 'A7-2']) {
    const result = resolveCompatibility({ model });
    assert.ok(result.profile.logicalWidth > result.profile.logicalHeight);
    assert.equal(result.profile.displayRect, null);
    assert.ok(result.warnings.includes('DISPLAY_OFFSETS_UNKNOWN'));
    assert.throws(() => logicalRectToDisplay({ x: 0, y: 0, width: 100, height: 100 }, result.profile));
  }
});

test('S7P uses its observed normalized layout without inventing raw firmware configuration', async () => {
  const { resolveCompatibility } = await compat;
  const result = resolveCompatibility({ model: 'S7P' });
  assert.equal(result.known.screen, undefined);
  assert.equal(result.profile.logicalWidth, 1020);
  assert.equal(result.profile.logicalHeight, 240);
});

test('related marketing names do not silently match and explicit conflicting selection is rejected', async () => {
  const { resolveCompatibility, knownProfileCandidates } = await compat;
  assert.deepEqual(knownProfileCandidates({ model: 'X5 Pro' }), []);
  assert.deepEqual(knownProfileCandidates({ model: 'S7' }), []);
  assert.deepEqual(knownProfileCandidates({ model: 'A7 Pro' }), []);
  assert.throws(() => resolveCompatibility({ model: 'X5 Pro' }));
  assert.throws(() => resolveCompatibility({ profileId: 'cvi-x5-observed', platform: 'rv1106' }));
  assert.throws(() => resolveCompatibility({ profileId: 'cvi-x5-observed', model: 'S7P' }));
  assert.throws(() => resolveCompatibility({ profileId: 'missing' }));
});

test('bad live configuration is reported instead of silently using an old preset', async () => {
  const { resolveCompatibility } = await compat;
  for (const screen of [{ width: '960', height: 266, direction: 270 },
    { width: 960, height: 0, direction: 270 }, { width: 960, height: 266, direction: 45 },
    { width: 960, height: 266, direction: 270, xoffset: -1 }]) {
    assert.throws(() => resolveCompatibility({ model: 'X6P', configuration: { screen } }));
  }
});

test('unavailable configuration reader falls back offline, but async readers are explicit', async () => {
  const { resolveCompatibility } = await compat;
  const result = resolveCompatibility({ model: 'P5', readConfiguration() { throw new Error('missing'); } });
  assert.equal(result.source, 'preset');
  assert.equal(result.known.abi.version, '2.29');
  assert.ok(result.warnings.includes('RUNTIME_CONFIG_UNAVAILABLE'));
  assert.throws(() => resolveCompatibility({ model: 'P5', readConfiguration() { return Promise.resolve({}); } }));
});

test('Falcon page coordinates stay intact and screen coordinates transform once', async () => {
  const { resolveCompatibility, logicalScreenEvent } = await compat;
  const { profile } = resolveCompatibility({ model: 'Space One' });
  const original = { pageX: 446, pageY: 411, screenX: 411, screenY: 764,
    touches: [{ pageX: 446, pageY: 411, screenX: 411, screenY: 764 }] };
  const transformed = logicalScreenEvent(original, profile);
  assert.equal(transformed.pageX, 446);
  assert.equal(transformed.pageY, 411);
  assert.equal(transformed.screenX, 446);
  assert.equal(transformed.screenY, 411);
  assert.equal(transformed.touches[0].screenX, 446);
  assert.equal(original.screenX, 411);
  assert.equal(logicalScreenEvent(transformed, profile), transformed);
});

test('X6P video and touch viewport reserve the rail rather than stretching the whole surface', async () => {
  const { resolveCompatibility, logicalRectToDisplay, logicalRectToSurface } = await compat;
  const { profile } = resolveCompatibility({ model: 'X6P' });
  const rect = { x: 0, y: 0, width: 912, height: 266 };
  assert.deepEqual(logicalRectToDisplay(rect, profile), { x: 107, y: 48, width: 266, height: 912 });
  assert.deepEqual(logicalRectToSurface(rect, profile), rect);
});

test('display mapping covers all rotations, nonzero offsets and bounds rejection', async () => {
  const { profileFromFalconConfig, logicalRectToDisplay } = await compat;
  const expected = [
    { x: 110, y: 60, width: 200, height: 80 }, { x: 300, y: 110, width: 80, height: 200 },
    { x: 710, y: 300, width: 200, height: 80 }, { x: 60, y: 710, width: 80, height: 200 },
  ];
  [0, 90, 180, 270].forEach((direction, index) => {
    const profile = profileFromFalconConfig({ screen: { width: 1000, height: 400, direction, xoffset: 10, yoffset: 20 } });
    assert.deepEqual(logicalRectToDisplay({ x: 100, y: 40, width: 200, height: 80 }, profile), expected[index]);
    assert.throws(() => logicalRectToDisplay({ x: 999, y: 0, width: 2, height: 10 }, profile));
  });
});

test('returned metadata is isolated and historical panel modes do not replace app display area', async () => {
  const { resolveCompatibility } = await compat;
  const first = resolveCompatibility({ model: 'P5' });
  first.known.quirks.push('changed');
  const second = resolveCompatibility({ model: 'P5' });
  assert.ok(!second.known.quirks.includes('changed'));
  assert.equal(second.known.panelMode.width, 480);
  assert.equal(second.profile.displayRect.width, 266);
});

test('90 degree page rotation has matching styles and continuous screen coordinates', async () => {
  const { profileFromFalconConfig, pageStyles, logicalScreenEvent } = await compat;
  const profile = profileFromFalconConfig({ screen: { width: 300, height: 1000,
    direction: 0, video_direction: 90, xoffset: 0, yoffset: 0 } });
  assert.equal(profile.uiRotation, 90);
  assert.equal(pageStyles(profile).content.left, '300px');
  const result = logicalScreenEvent({ screenX: 20, screenY: 600, pageX: 600, pageY: 280 }, profile);
  assert.equal(result.screenX, 600);
  assert.equal(result.screenY, 280);
  assert.equal(result.pageY, 280);
});

test('outward rounding covers UI edges and invalid rounding modes do not silently pass', async () => {
  const { profileFromFalconConfig, logicalRectToDisplay } = await compat;
  const profile = profileFromFalconConfig({ screen: { width: 960, height: 266,
    direction: 0, xoffset: 0, yoffset: 0 } });
  const rect = { x: 0.6, y: 0.6, width: 10.2, height: 20.2 };
  assert.deepEqual(logicalRectToDisplay(rect, profile, 'nearest'), { x: 1, y: 1, width: 10, height: 20 });
  assert.deepEqual(logicalRectToDisplay(rect, profile, 'outward'), { x: 0, y: 0, width: 11, height: 21 });
  assert.throws(() => logicalRectToDisplay(rect, profile, 'unknown'));
});
