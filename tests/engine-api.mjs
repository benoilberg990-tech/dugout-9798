// The engine, wrapped in the small API that tests/scenario.mjs expects.
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer, advance } from '../js/core/season.js';
import { complete } from '../js/core/market.js';

export const api = {
  get S() { return S; },
  genWorld,
  startCareer: cid => startCareer(cid, ''),
  advance,
  complete
};
