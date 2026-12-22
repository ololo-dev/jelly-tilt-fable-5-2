import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PALETTE } from '../src/view/palette.js';

// OKLCH lightness and chroma of a hex colour (Ottosson 2020), to check the palette by numbers.
function oklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return { L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, C: Math.hypot(A, B) };
}

const L = (name) => oklch(PALETTE[name]).L;
const C = (name) => oklch(PALETTE[name]).C;

test('every colour is a hex colour', () => {
  for (const [name, value] of Object.entries(PALETTE)) assert.match(value, /^#[0-9A-F]{6}$/, name);
});

test('value first: the blob separates from the sky behind it and from the ground under it', () => {
  for (const light of ['skyTop', 'skyLow', 'hillFar', 'hillMid', 'hillNear']) {
    assert.ok(L(light) - L('blob') > 0.12, `${light} is clearly lighter than the blob`);
  }
  for (const dark of ['grass', 'soil', 'soilDeep', 'ink']) {
    assert.ok(L('blob') - L(dark) > 0.12, `${dark} is clearly darker than the blob`);
  }
});

test('three value groups: light sky and hills, the blob in the middle, dark ground', () => {
  assert.ok(Math.min(L('skyTop'), L('skyLow'), L('hillFar'), L('hillMid'), L('hillNear')) > 0.74);
  assert.ok(Math.max(L('grass'), L('soil'), L('soilDeep'), L('ink')) < 0.5);
});

test('chroma is a budget: the scenery is quiet, the blob is the loudest thing', () => {
  for (const quiet of ['skyTop', 'skyLow', 'hillFar', 'hillMid', 'hillNear', 'grass', 'grassRim', 'soil', 'soilDeep', 'soilLit', 'ink']) {
    assert.ok(C(quiet) < 0.12, `${quiet} has chroma ${C(quiet).toFixed(3)}`);
  }
  assert.ok(C('blob') > 0.2);
  assert.ok(C('blob') > C('flag'));
});

test('far hills fade toward the sky: each layer back is lighter', () => {
  assert.ok(L('hillFar') > L('hillMid') && L('hillMid') > L('hillNear'));
});

test('one light: the blob\'s lit side is lighter and its shaded side darker than its body', () => {
  assert.ok(L('blobShine') > L('blobLight') && L('blobLight') > L('blob'));
  assert.ok(L('blob') > L('blobShade') && L('blobShade') > L('blobDeep'));
});
