// Stand-ins for the browser, enough of it for the game to start and draw:
// a 2D context that records what is drawn, elements that remember what is
// written to them, and a window whose frames the test fires by hand.

/** A canvas 2D context that accepts every call and keeps a list of them. */
export function fakeContext() {
  const calls = [];
  /** Every colour a fill or a stroke was given, in order. */
  const colours = [];
  const state = { calls, colours };
  return new Proxy(state, {
    set(target, name, value) {
      if (name === 'fillStyle' || name === 'strokeStyle') colours.push(value);
      target[name] = value;
      return true;
    },
    get(target, name) {
      if (name in target) return target[name];
      return (...args) => {
        calls.push({ name, args });
        return name === 'createLinearGradient' ? { addColorStop() {} } : undefined;
      };
    },
  });
}

/** How often a drawing call was made on a fake context. */
export function countCalls(ctx, name) {
  return ctx.calls.filter((call) => call.name === name).length;
}

function listenable(target) {
  const listeners = {};
  target.addEventListener = (type, fn) => (listeners[type] ??= []).push(fn);
  /** Fire an event at the target; returns the event so the test can see what was done to it. */
  target.fire = (type, props = {}) => {
    const event = { type, prevented: false, preventDefault() { event.prevented = true; }, ...props };
    for (const fn of listeners[type] ?? []) fn(event);
    return event;
  };
  return target;
}

export function fakeElement() {
  const attributes = {};
  const context = fakeContext();
  return listenable({
    attributes,
    context,
    dataset: {},
    style: { values: {}, setProperty(name, value) { this.values[name] = value; } },
    hidden: false,
    textContent: '',
    clientWidth: 800,
    clientHeight: 450,
    setAttribute(name, value) { attributes[name] = String(value); },
    removeAttribute(name) { delete attributes[name]; },
    setPointerCapture() {},
    innerHTML: '',
    focus() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getContext: () => context,
  });
}

/** A window with a document that hands out one fake element per id. */
export function fakeWindow(search = '') {
  const elements = {};
  const document = listenable({
    body: fakeElement(),
    getElementById: (id) => (elements[id] ??= fakeElement()),
  });
  const window = listenable({
    document,
    devicePixelRatio: 3,
    location: { search },
    pending: null,
    requestAnimationFrame(fn) { window.pending = fn; },
    /** Run the frame the game asked for, at `seconds` on the page's clock. */
    runFrame(seconds) {
      const fn = window.pending;
      window.pending = null;
      fn(seconds * 1000);
    },
  });
  return window;
}
