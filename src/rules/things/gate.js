// A gate and the plate that opens it. The plate weighs the blobs that stand on it,
// a grown blob by its size; when they weigh enough the gate sinks into the ground
// and stays down.
//   { kind: 'gate', x: 30, height: 4, plate: 24, needs: 3 }
// x is where the gate stands, `plate` where its plate lies, `needs` how many
// singles' weight it takes.

import { DT } from '../constants.js';
import { isGrounded } from '../softbody.js';
import { heightAt, makeSolid, withSolid } from '../terrain.js';

/** How wide a gate and its plate are, metres. */
export const GATE_WIDTH = 0.7;
export const PLATE_WIDTH = 1.2;
/** How long an opened gate takes to sink away, seconds. */
const SINK_TIME = 0.9;
/** A blob stands on the plate when its skin is this close to it, metres. */
const REACH = 0.06;

function outline(thing) {
  const left = thing.x - GATE_WIDTH / 2;
  const right = thing.x + GATE_WIDTH / 2;
  const top = thing.y + thing.height * (1 - thing.open);
  return [{ x: left, y: thing.y - 1 }, { x: left, y: top }, { x: right, y: top }, { x: right, y: thing.y - 1 }];
}

function standsOn(thing, blob) {
  if (!isGrounded(blob)) return false;
  for (let i = 0; i < blob.n; i++) {
    if (Math.abs(blob.x[i] - thing.plate) <= PLATE_WIDTH / 2 && Math.abs(blob.y[i] - thing.plateY) <= REACH) return true;
  }
  return false;
}

export const gate = {
  place(spec, world) {
    const { terrain } = world.level;
    const thing = {
      kind: 'gate',
      x: spec.x,
      y: heightAt(terrain, spec.x),
      height: spec.height,
      plate: spec.plate,
      plateY: heightAt(terrain, spec.plate),
      needs: spec.needs,
      /** The weight on the plate now, in singles. */
      weight: 0,
      opened: false,
      /** How far the gate has sunk: 0 shut, 1 gone. */
      open: 0,
      solid: null,
    };
    thing.solid = makeSolid(outline(thing));
    world.terrain = withSolid(world.terrain, thing.solid);
    return thing;
  },

  /** After the blobs have moved: weigh the plate, and let an opened gate sink. */
  after(thing, world) {
    thing.weight = world.blobs.reduce((sum, blob) => sum + (standsOn(thing, blob) ? blob.size : 0), 0);
    if (!thing.opened && thing.weight >= thing.needs) {
      thing.opened = true;
      world.events.push({ type: 'open', x: thing.x, y: thing.y });
    }
    if (!thing.opened || thing.open === 1) return;
    thing.open = Math.min(1, thing.open + DT / SINK_TIME);
    Object.assign(thing.solid, makeSolid(outline(thing)));
  },
};
