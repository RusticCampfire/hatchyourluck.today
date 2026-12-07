import { EGG_COUNT, referenceScores, sampleRound, seededRandom } from "./sample-data.js";

const ROUND_DURATION_MS = 8_000;
const INCUBATION_MS = 3_000;
const LAST_EARLY_REVEAL_MS = 7_300;
const eggLabels = {
  incubating: "Incubating",
  hatched: "Hatched",
  unhatched: "Unhatched",
  extinct: "Extinct",
};

const form = document.querySelector("#round-form");
const seedInput = document.querySelector("#seed");
const hatchButton = document.querySelector("#hatch-button");
const hatchLabel = document.querySelector("#hatch-label");
const tray = document.querySelector("#tray");
const eggGrid = document.querySelector("#egg-grid");
const trayStatus = document.querySelector("#tray-status");
const count = document.querySelector("#hatched-count");
const progress = document.querySelector("#hatch-progress");
const resultMessage = document.querySelector("#result-message");
const outcomeBreakdown = document.querySelector("#outcome-breakdown");
const playedSeed = document.querySelector("#played-seed");
const seedResult = document.querySelector("#seed-result");
const eggTemplate = document.querySelector("#egg-template");
const dialog = document.querySelector("#egg-dialog");
const dish = document.querySelector("#dish-canvas");
const context = dish.getContext("2d");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");

const eggCards = Array.from({length: EGG_COUNT}, (_, index) => {
  const item = eggTemplate.content.firstElementChild.cloneNode(true);
  const button = item.querySelector("button");
  const name = `Egg ${String(index + 1).padStart(2, "0")}`;
  button.querySelector(".egg-name").textContent = name;
  eggGrid.append(item);
  return { button, name, status: button.querySelector(".egg-status") };
});

const average = referenceScores.reduce((total, score) => total + score, 0) / referenceScores.length;
document.querySelector("#sample-average").textContent = `${average.toFixed(1)} / ${EGG_COUNT}`;

let outcomes = [];
let currentSeed = "";
let animationFrame;

function showEggState(card, state, canInspect = false) {
  const label = eggLabels[state];
  card.button.dataset.state = state;
  card.status.textContent = label;
  card.button.disabled = !canInspect;
  if (canInspect) {
    card.button.setAttribute("aria-label", `${card.name}, ${label.toLowerCase()}. Inspect outcome.`);
  } else {
    card.button.removeAttribute("aria-label");
  }
}

function stateForOutcome({hatched, population}) {
  if (population === 0) return "extinct";
  return hatched ? "hatched" : "unhatched";
}

function waitUntil(deadline) {
  const delay = Math.max(0, Math.ceil(deadline - performance.now()));
  return new Promise(resolve => setTimeout(resolve, delay));
}

function randomSeed() {
  const words = crypto.getRandomValues(new Uint32Array(2));
  return Array.from(words, word => word.toString(36)).join("-");
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (hatchButton.disabled) return;

  const startedAt = performance.now();
  currentSeed = seedInput.value.trim() || randomSeed();
  outcomes = sampleRound(currentSeed);
  const states = outcomes.map(stateForOutcome);
  const randomTiming = seededRandom(`${currentSeed}-reveal-timing`);
  const earlyReveals = states.map((state, index) => ({
    state,
    index,
    atMs: INCUBATION_MS + Math.round(randomTiming() * (LAST_EARLY_REVEAL_MS - INCUBATION_MS)),
  })).filter(({state}) => state !== "unhatched").sort((first, second) => first.atMs - second.atMs);

  hatchButton.disabled = true;
  hatchLabel.textContent = "Hatching…";
  trayStatus.textContent = "Hatching your eggs";
  resultMessage.textContent = "Your hatch count appears when the round ends.";
  outcomeBreakdown.hidden = true;
  playedSeed.hidden = true;
  count.textContent = "—";
  progress.value = 0;
  for (const card of eggCards) showEggState(card, "incubating");

  const {top, bottom} = tray.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight) {
    tray.scrollIntoView({block: "start", behavior: motionPreference.matches ? "auto" : "smooth"});
  }

  for (const {state, index, atMs} of earlyReveals) {
    await waitUntil(startedAt + atMs);
    showEggState(eggCards[index], state);
  }

  await waitUntil(startedAt + ROUND_DURATION_MS);
  const totals = {hatched: 0, unhatched: 0, extinct: 0};
  for (const [index, state] of states.entries()) {
    totals[state]++;
    showEggState(eggCards[index], state, true);
  }

  const {hatched, unhatched, extinct} = totals;
  count.textContent = String(hatched);
  progress.value = hatched;
  outcomeBreakdown.textContent = `${unhatched} unhatched · ${extinct} extinct`;
  outcomeBreakdown.hidden = false;
  const lowerRounds = referenceScores.filter(score => score < hatched).length;
  resultMessage.textContent = `More hatches than ${lowerRounds} of ${referenceScores.length} sample rounds.`;
  trayStatus.textContent = `${hatched} of ${EGG_COUNT} hatched. Select an egg to inspect it.`;
  seedResult.textContent = currentSeed;
  playedSeed.hidden = false;
  hatchLabel.textContent = "Hatch again";
  hatchButton.disabled = false;
});

function openDish(outcome, eggName) {
  document.querySelector("#dish-title").textContent = eggName;
  document.querySelector("#dish-state").textContent = eggLabels[stateForOutcome(outcome)];
  document.querySelector("#dish-population").textContent = String(outcome.population);
  document.querySelector("#dish-efficiency").textContent = `${Math.round(outcome.efficiency * 100)}%`;
  dish.setAttribute("aria-label", outcome.population ? "Illustrative view of a sample population" : "Illustrative view of an empty dish");
  dialog.showModal();
  if (!context) return;

  const random = seededRandom(`${currentSeed}-dish-${outcome.id}`);
  const motes = Array.from({length: Math.min(34, Math.ceil(outcome.population / 6))}, () => ({
    angle: random() * Math.PI * 2,
    radius: Math.sqrt(random()) * 125,
    pace: 0.12 + random() * 0.46,
    size: 2.5 + random() * 4.5,
  }));
  const center = dish.width / 2;
  const glow = context.createRadialGradient(center - 33, center - 32, 8, center, center, 158);
  glow.addColorStop(0, "#eaf3d9");
  glow.addColorStop(1, "#bfceb2");
  const started = performance.now();

  function draw(now) {
    const elapsed = (now - started) / 1000;
    context.clearRect(0, 0, dish.width, dish.height);
    context.beginPath();
    context.arc(center, center, 158, 0, Math.PI * 2);
    context.fillStyle = glow;
    context.fill();
    context.strokeStyle = "#819980";
    context.lineWidth = 2;
    context.stroke();
    context.beginPath();
    context.arc(center, center, 151, 0, Math.PI * 2);
    context.strokeStyle = "#e9efd9";
    context.stroke();

    for (const mote of motes) {
      const angle = mote.angle + elapsed * mote.pace;
      const x = center + Math.cos(angle) * mote.radius;
      const y = center + Math.sin(angle) * mote.radius;
      context.beginPath();
      context.ellipse(x, y, mote.size, mote.size * 0.69, angle, 0, Math.PI * 2);
      context.fillStyle = outcome.hatched ? "#527b4c" : "#7f8e71";
      context.fill();
      context.beginPath();
      context.arc(x - 1, y - 1, mote.size * 0.24, 0, Math.PI * 2);
      context.fillStyle = "#d6e8be";
      context.fill();
    }
    if (dialog.open && !motionPreference.matches) animationFrame = requestAnimationFrame(draw);
  }

  draw(started);
}

eggCards.forEach((card, index) => {
  card.button.addEventListener("click", () => openDish(outcomes[index], card.name));
});

dialog.addEventListener("close", () => cancelAnimationFrame(animationFrame));
dialog.addEventListener("click", event => {
  if (event.target === dialog) {
    const {left, top, right, bottom} = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  }
});

document.querySelector("#how-link").addEventListener("click", () => {
  document.querySelector("#how-it-works").open = true;
});
