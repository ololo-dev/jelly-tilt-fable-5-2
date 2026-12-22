import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSettingsStore, createStore, readSettings } from '../src/ui/store.js';

/** A stand-in for the browser's storage. */
function fakeStorage(items = {}) {
  return { getItem: (key) => items[key] ?? null, setItem: (key, value) => (items[key] = value), items };
}

const broken = {
  getItem() {
    throw new Error('storage is off');
  },
  setItem() {
    throw new Error('storage is full');
  },
};

test('what is saved is there when the page is opened again', () => {
  const storage = fakeStorage();
  createStore(storage).save({ 1: { stars: 3, best: 12.5 } });
  assert.deepEqual(createStore(storage).load(), { 1: { stars: 3, best: 12.5 } });
});

test('nothing kept yet is no progress', () => {
  assert.deepEqual(createStore(fakeStorage()).load(), {});
});

test('a page that may not keep anything still plays', () => {
  const store = createStore(broken);
  assert.deepEqual(store.load(), {});
  assert.doesNotThrow(() => store.save({ 1: { stars: 1, best: 9 } }));
});

test('the choice of sound and of less motion is there when the page is opened again', () => {
  const storage = fakeStorage();
  assert.deepEqual(createSettingsStore(storage).load(), { quiet: false, calm: null });
  createSettingsStore(storage).save({ quiet: true, calm: false });
  assert.deepEqual(createSettingsStore(storage).load(), { quiet: true, calm: false });
  assert.deepEqual(createStore(storage).load(), {}, 'kept apart from the progress');
});

test('settings that are not ours are the defaults: sound on, motion as the device asks', () => {
  for (const text of [null, 'nonsense{', '7', '{"quiet":"yes","calm":1}']) {
    assert.deepEqual(readSettings(text), { quiet: false, calm: null });
  }
  assert.deepEqual(createSettingsStore(broken).load(), { quiet: false, calm: null });
});
