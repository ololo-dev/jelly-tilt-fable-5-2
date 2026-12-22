import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeNameAsk, refusalOf } from '../src/app/nameAsk.js';
import { makeStore } from '../src/app/store.js';
import { HOUSE } from '../src/board/names.js';
import { fakeStorage } from './helpers/fakeBoard.js';
import { fakeElement } from './helpers/fakePage.js';

function dialog(kept = {}) {
  const el = { root: fakeElement(), form: fakeElement(), input: fakeElement(), error: fakeElement(), later: fakeElement() };
  el.root.hidden = true;
  let focused = 0;
  el.input.focus = () => { focused++; };
  const storage = fakeStorage(kept);
  const store = makeStore(storage);
  const answers = [];
  const ask = makeNameAsk(el, store);
  const type = (text) => {
    el.input.value = text;
    return el.form.fire('submit');
  };
  return { el, store, storage, ask, answers, type, focused: () => focused, then: (name) => answers.push(name) };
}

test('the question opens with the keyboard on its field, and a name that is given is kept on the device', () => {
  const { el, ask, type, store, storage, answers, then, focused } = dialog();
  assert.equal(ask.isAsking(), false);
  ask.ask(then);
  assert.equal(ask.isAsking(), true);
  assert.equal(focused(), 1);
  const event = type('  Ann  ');
  assert.equal(event.prevented, true, 'the page is not sent anywhere');
  assert.deepEqual(answers, ['Ann']);
  assert.equal(el.root.hidden, true);
  assert.equal(store.name(), 'Ann');
  assert.equal(storage.kept['dollop.name'], 'Ann');
  assert.equal(store.wasAsked(), true);
});

test('a name that is empty or longer than 12 characters is not taken, and the question stays', () => {
  const { el, ask, type, store, answers, then } = dialog();
  ask.ask(then);
  for (const bad of ['', '    ', 'thirteen char', HOUSE]) {
    type(bad);
    assert.equal(ask.isAsking(), true, JSON.stringify(bad));
    assert.notEqual(el.error.textContent, '');
  }
  assert.equal(el.error.textContent, 'Granny Pip is the name of the house.');
  assert.deepEqual(answers, []);
  assert.equal(store.name(), null);
  type('Bo');
  assert.equal(el.error.textContent, '');
  assert.deepEqual(answers, ['Bo']);
  assert.equal(refusalOf(''), 'A name has 1 to 12 characters.');
  assert.equal(refusalOf('<b>12 chars</b>'.slice(0, 12)), '');
});

test('put off, the question is not asked by itself again; the name can still be given or changed later', () => {
  const { el, ask, store, answers, then, type } = dialog();
  ask.ask(then);
  el.later.fire('click');
  assert.deepEqual(answers, [null]);
  assert.equal(ask.isAsking(), false);
  assert.equal(store.wasAsked(), true);
  assert.equal(store.name(), null);
  ask.ask();
  type('Cy');
  assert.equal(store.name(), 'Cy');
  ask.ask(then);
  assert.equal(el.input.value, 'Cy', 'the name there is stands in the field, to be changed');
  type('Di');
  assert.equal(store.name(), 'Di');
});
