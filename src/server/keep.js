// Keeps the tables in a file, so they survive a restart of the server.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** What a file holds, or null when there is no such file or it cannot be read. */
export function loadJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** Write a file whole or not at all: a crash half way leaves the old one. */
export function saveJson(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  const fresh = `${file}.new`;
  writeFileSync(fresh, JSON.stringify(data));
  renameSync(fresh, file);
}
