import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanName, HOUSE, NAME_LENGTH } from '../src/board/names.js';

test('a name is 1 to 12 characters, kept as it was typed', () => {
  assert.equal(NAME_LENGTH, 12);
  assert.equal(cleanName('Ann'), 'Ann');
  assert.equal(cleanName('  Ann B  '), 'Ann B', 'only the blanks around it go');
  assert.equal(cleanName('<b>Tom</b>'), '<b>Tom</b>', 'markup is just letters');
  assert.equal(cleanName('twelve chars'), 'twelve chars');
  assert.equal(cleanName('Ünï çødé 🍓🍓🍓'), 'Ünï çødé 🍓🍓🍓', 'twelve characters, not twelve bytes');
});

test('an empty name, a longer one, or one that is not text is not taken', () => {
  for (const bad of ['', '   ', 'thirteen char', 'a'.repeat(40), null, undefined, 7, ['Ann'], 'a\nb', 'tab\there', 'zero\u200bwidth', 'turn\u202eround']) {
    assert.equal(cleanName(bad), null, JSON.stringify(bad));
  }
});

test('the house has a name of its own, and it is a name like any other', () => {
  assert.equal(cleanName(HOUSE), HOUSE);
});
