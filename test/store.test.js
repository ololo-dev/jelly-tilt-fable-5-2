import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeStore } from '../src/app/store.js';

function fakeStorage(kept = {}) {
  return {
    kept,
    getItem: (key) => kept[key] ?? null,
    setItem: (key, value) => { kept[key] = value; },
    removeItem: (key) => { delete kept[key]; },
  };
}

test('progress is kept as one line of JSON and read back the same', () => {
  const storage = fakeStorage();
  const store = makeStore(storage);
  assert.deepEqual(store.load(), { levels: {} }, 'nothing kept yet');
  const progress = { levels: { 1: { stars: 3, time: 11 }, 2: { stars: 0, time: null } } };
  store.save(progress);
  assert.equal(typeof storage.kept['dollop.progress'], 'string');
  assert.deepEqual(makeStore(storage).load(), progress);
});

test('forgetting leaves nothing behind', () => {
  const storage = fakeStorage();
  const store = makeStore(storage);
  store.save({ levels: { 1: { stars: 1, time: 20 } } });
  store.clear();
  assert.deepEqual(storage.kept, {});
  assert.deepEqual(store.load(), { levels: {} });
});

test('what was kept badly is read as nothing', () => {
  assert.deepEqual(makeStore(fakeStorage({ 'dollop.progress': '{not json' })).load(), { levels: {} });
  assert.deepEqual(makeStore(fakeStorage({ 'dollop.progress': '"a string"' })).load(), { levels: {} });
});

test('a browser that keeps nothing, or refuses, still plays', () => {
  const refusing = { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('no'); } };
  for (const storage of [undefined, refusing]) {
    const store = makeStore(storage);
    assert.deepEqual(store.load(), { levels: {} });
    store.save({ levels: {} });
    store.clear();
  }
});
