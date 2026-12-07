export const EGG_COUNT = 12;
export const ROUND_STEPS = 125;
export const HATCH_POPULATION = 100;
export const CRACK_POPULATION = 80;

function seededRandom(seed) {
  let state = 2166136261;
  for (const character of seed) {
    state = Math.imul(state ^ character.codePointAt(0), 16777619) >>> 0;
  }
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  for (let index = items.length - 1; index > 0; index--) {
    const pick = Math.floor(random() * (index + 1));
    [items[index], items[pick]] = [items[pick], items[index]];
  }
  return items;
}

export function creatureOrder(seed) {
  const indices = Array.from({length: EGG_COUNT}, (_, index) => index);
  return shuffle(indices, seededRandom(`${seed} · creatures`));
}

function sigmoidHistory(start, end, midpoint, steepness, endAt = 1) {
  const sigmoid = time => 1 / (1 + Math.exp(-steepness * (time - midpoint)));
  const low = sigmoid(0);
  const range = sigmoid(1) - low;

  return Array.from({length: ROUND_STEPS + 1}, (_, step) => {
    const time = Math.min(step / (ROUND_STEPS * endAt), 1);
    const fraction = (sigmoid(time) - low) / range;
    return Math.round(start + (end - start) * fraction);
  });
}

export function generateRound(seed) {
  const random = seededRandom(seed);
  const between = (min, max) => min + random() * (max - min);
  const hatchCount = 3 + Math.floor(random() * 3);
  const extinctCount = 1 + Math.floor(random() * 2);

  const histories = Array.from({length: EGG_COUNT}, (_, index) => {
    const start = Math.round(between(8, 20));
    if (index < hatchCount) {
      return sigmoidHistory(start, between(145, 235), between(.32, .68), between(10, 17));
    }
    if (index < hatchCount + extinctCount) {
      return sigmoidHistory(start, 0, between(.44, .68), between(10, 17), between(.65, .84));
    }
    return sigmoidHistory(start, between(25, CRACK_POPULATION - 1), between(.27, .78), between(7, 16));
  });

  return shuffle(histories, random);
}
