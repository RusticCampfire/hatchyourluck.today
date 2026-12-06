// Illustrative fixtures for the public UI preview.
const samples = [
  [true, 132, 0.63], [true, 98, 0.55], [true, 177, 0.74],
  [true, 239, 0.82], [true, 124, 0.60], [true, 165, 0.71],
  [true, 203, 0.78], [true, 88, 0.53], [true, 117, 0.59],
  [true, 154, 0.68], [true, 211, 0.76], [true, 166, 0.67],
  [true, 192, 0.80], [true, 76, 0.52], [true, 102, 0.62],
  [true, 148, 0.64], [true, 221, 0.79], [true, 138, 0.66],
  [true, 183, 0.73], [true, 108, 0.58], [true, 199, 0.72],
  [false, 0, 0.00], [false, 12, 0.25], [false, 0, 0.00],
  [false, 30, 0.46], [false, 8, 0.18], [false, 41, 0.43],
  [false, 0, 0.00], [false, 23, 0.37], [false, 14, 0.30],
  [false, 17, 0.33], [false, 52, 0.47], [false, 0, 0.00],
  [false, 4, 0.12], [false, 27, 0.40], [false, 35, 0.45],
].map(([hatched, population, efficiency], index) => ({
  hatched,
  population,
  efficiency,
  id: index + 1,
}));

export const EGG_COUNT = 12;

export function seededRandom(seed) {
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

export function sampleRound(seed) {
  const random = seededRandom(seed);
  const pool = samples.slice();
  for (let index = 0; index < EGG_COUNT; index++) {
    const pick = index + Math.floor(random() * (pool.length - index));
    [pool[index], pool[pick]] = [pool[pick], pool[index]];
  }
  return pool.slice(0, EGG_COUNT);
}

export const referenceScores = Array.from({length: 96}, (_, index) =>
  sampleRound(`reference-${index + 1}`).filter(egg => egg.hatched).length,
);
