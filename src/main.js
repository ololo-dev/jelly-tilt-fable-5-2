// Where the page begins: index.html loads this file and nothing else. It starts
// the game on the browser's window and leaves a window into it for the checks
// and the captures (`window.dollop.snapshot()`).

import { startGame } from './app/game.js';

window.dollop = startGame(window);
