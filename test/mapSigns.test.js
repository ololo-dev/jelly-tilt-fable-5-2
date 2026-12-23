import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutMap } from '../src/view/mapArt.js';
import { signMarkup, signOf } from '../src/view/mapSigns.js';
import { REGIONS } from '../src/view/regions.js';
import { SCREENS } from './helpers/mapScreens.js';

test('a signpost stands between the first place of its region and its neighbour in the row, and says the name', () => {
  for (const [width, height] of SCREENS) {
    const layout = layoutMap(12, width, height);
    for (const region of REGIONS) {
      const sign = signOf(layout, region);
      const first = layout.places[region.levels[0] - 1];
      assert.equal(sign.row, first.row);
      assert.ok(Math.abs(sign.x - first.x) < layout.cell.w * 0.75 && Math.abs(sign.x - first.x) > layout.token / 2, `${width}x${height}: ${region.key}`);
      const svg = signMarkup(layout, sign);
      for (const word of region.name.split(' ')) assert.ok(svg.includes(`>${word}</text>`));
      const board = svg.match(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/);
      assert.ok(Number(board[1]) >= 0 && Number(board[1]) + Number(board[2]) <= width, `${width}x${height}: the board of ${region.key} is on the screen`);
      assert.ok(Number(svg.match(/font-size="([\d.]+)"/)[1]) >= 8.5, 'and can be read');
    }
  }
});
