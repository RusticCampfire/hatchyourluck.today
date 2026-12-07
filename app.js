import { CRACK_POPULATION, EGG_COUNT, HATCH_POPULATION, ROUND_STEPS, creatureOrder, generateRound } from "./sample-data.js?v=creatures";

const ROUND_DURATION_MS = 5_000;
const STEP_DURATION_MS = ROUND_DURATION_MS / ROUND_STEPS;
const eggLabels = {
  sealed: "Sealed",
  incubating: "Incubating",
  cracking: "Cracking",
  hatched: "Hatched",
  unhatched: "Unhatched",
  extinct: "Extinct",
};

// Names follow the sprite sheet from left to right, then top to bottom.
const creatureNames = [
  "Three-eyed green blob", "Big-eared lavender bat", "Shrimp in yellow boots", "Jelly with a star antenna",
  "One-eyed blue octopus", "Smug pink mushroom", "Turtle with a flower shell", "Toothy yellow puffball",
  "Spiral-eared rabbit", "Axolotl with a sprout", "Googly-eyed slug", "Two-headed blob",
];

const form = document.querySelector("#round-form");
const wordsInput = document.querySelector("#round-words");
const roundCode = document.querySelector("#round-code");
const roundCodeValue = document.querySelector("#round-code-value");
const hatchButton = document.querySelector("#hatch-button");
const hatchLabel = document.querySelector("#hatch-label");
const tray = document.querySelector("#tray");
const eggGrid = document.querySelector("#egg-grid");
const trayStatus = document.querySelector("#tray-status");
const trayHint = document.querySelector("#tray-hint");
const eggTemplate = document.querySelector("#egg-template");
const dialog = document.querySelector("#egg-dialog");
const helpButton = document.querySelector("#help-button");
const helpDialog = document.querySelector("#help-dialog");
const chart = document.querySelector("#population-chart");
const context = chart.getContext("2d");

tray.style.setProperty("--round-duration", `${ROUND_DURATION_MS}ms`);

const eggCards = Array.from({length: EGG_COUNT}, (_, index) => {
  const item = eggTemplate.content.firstElementChild.cloneNode(true);
  const button = item.querySelector("button");
  const name = `Egg ${String(index + 1).padStart(2, "0")}`;
  const angle = 2 * Math.PI * index / EGG_COUNT;
  item.style.setProperty("--egg-x", Math.sin(angle).toFixed(6));
  item.style.setProperty("--egg-y", (-Math.cos(angle)).toFixed(6));
  const card = {button, name};
  showEggState(card, "sealed");
  eggGrid.append(item);
  return card;
});

let histories = [];
let inspectedHistory;

function showEggState(card, state, canInspect = false) {
  if (card.button.dataset.state === state && card.button.disabled === !canInspect) return;
  const creature = state === "hatched" ? ` ${card.creatureName}.` : "";
  const label = `${card.name}, ${eggLabels[state].toLowerCase()}.${creature}`;
  card.button.dataset.state = state;
  card.button.disabled = !canInspect;
  card.button.setAttribute("aria-label", canInspect ? `${label} Inspect outcome.` : label);
}

function populationState(population, finished) {
  if (population === 0) return "extinct";
  if (population >= HATCH_POPULATION) return "hatched";
  if (finished) return "unhatched";
  return population >= CRACK_POPULATION ? "cracking" : "incubating";
}

function randomSeed() {
  const words = crypto.getRandomValues(new Uint32Array(2));
  return Array.from(words, word => word.toString(36)).join("-");
}

form.addEventListener("submit", event => {
  event.preventDefault();
  if (hatchButton.disabled) return;

  const words = wordsInput.value.trim();
  const randomPart = randomSeed();
  const seed = words ? `${randomPart} · ${words}` : randomPart;
  histories = generateRound(seed);
  creatureOrder(seed).forEach((sprite, index) => {
    const card = eggCards[index];
    card.creatureName = creatureNames[sprite];
    card.button.style.setProperty("--creature-x", `${(sprite % 4) * 100 / 3}%`);
    card.button.style.setProperty("--creature-y", `${Math.floor(sprite / 4) * 50}%`);
  });

  hatchButton.disabled = true;
  tray.dataset.round = "running";
  trayStatus.textContent = "Something’s stirring…";
  trayHint.hidden = true;
  roundCodeValue.textContent = seed;
  roundCode.hidden = false;
  playRound(performance.now());
});

function playRound(startedAt) {
  const step = Math.min(ROUND_STEPS, Math.floor((performance.now() - startedAt) / STEP_DURATION_MS));
  const finished = step === ROUND_STEPS;

  for (const [index, history] of histories.entries()) {
    const card = eggCards[index];
    const population = history[step];
    const level = 100 * population / HATCH_POPULATION;
    const loss = 100 * Math.max(0, 1 - population / history[0]);
    card.button.style.setProperty("--population-level", `${level}%`);
    card.button.style.setProperty("--population-loss", `${loss}%`);
    showEggState(card, populationState(population, finished), finished);
  }

  if (!finished) {
    const nextStepAt = startedAt + (step + 1) * STEP_DURATION_MS;
    setTimeout(() => playRound(startedAt), Math.max(1, Math.ceil(nextStepAt - performance.now())));
    return;
  }

  const hatched = histories.filter(history => history[ROUND_STEPS] >= HATCH_POPULATION).length;
  trayStatus.textContent = `${hatched} of ${EGG_COUNT} hatched`;
  trayHint.hidden = false;
  tray.dataset.round = "finished";
  hatchLabel.textContent = "Hatch again";
  hatchButton.disabled = false;
}

function openDish(history, eggName) {
  const initial = history[0];
  const final = history[ROUND_STEPS];
  const state = populationState(final, true);
  document.querySelector("#dish-title").textContent = eggName;
  document.querySelector("#dish-start-population").textContent = String(initial);
  document.querySelector("#dish-population").textContent = String(final);
  document.querySelector("#dish-state").textContent = eggLabels[state];
  chart.setAttribute("aria-label", `Population from ${initial} to ${final} in ${ROUND_DURATION_MS / 1000} seconds. Hatch threshold ${HATCH_POPULATION}.`);
  inspectedHistory = history;
  dialog.showModal();
  if (context) drawPopulationCurve(history);
}

function drawPopulationCurve(history) {
  const {width, height} = chart;
  const left = 37;
  const right = width - 18;
  const top = 17;
  const bottom = height - 33;
  const chartMax = Math.max(250, Math.ceil(Math.max(...history) / 50) * 50);
  const yAt = population => bottom - (bottom - top) * population / chartMax;
  const duration = ROUND_DURATION_MS / 1000;
  const state = populationState(history[ROUND_STEPS], true);
  const palette = getComputedStyle(chart);
  const color = name => palette.getPropertyValue(`--chart-${name}`).trim();

  context.clearRect(0, 0, width, height);
  context.fillStyle = color("background");
  context.fillRect(left, top, right - left, bottom - top);
  context.fillStyle = color("text");
  context.font = "12px system-ui, sans-serif";
  context.lineWidth = 1;

  for (const population of [0, HATCH_POPULATION, chartMax]) {
    const y = yAt(population);
    const threshold = population === HATCH_POPULATION;
    context.beginPath();
    context.strokeStyle = color(threshold ? "threshold" : "grid");
    context.setLineDash(threshold ? [4, 4] : []);
    context.moveTo(left, y);
    context.lineTo(right, y);
    context.stroke();
    context.textAlign = "right";
    context.fillText(String(population), left - 7, y + 4);
  }

  context.fillText("Hatch threshold", right - 4, yAt(HATCH_POPULATION) - 6);
  context.textAlign = "center";
  for (const fraction of [0, .5, 1]) {
    context.fillText(`${duration * fraction}s`, left + (right - left) * fraction, bottom + 20);
  }

  context.setLineDash([]);
  context.beginPath();
  context.moveTo(left, yAt(history[0]));
  for (let step = 1; step <= ROUND_STEPS; step++) {
    context.lineTo(left + (right - left) * step / ROUND_STEPS, yAt(history[step]));
  }
  context.strokeStyle = color(state);
  context.lineWidth = 2.8;
  context.lineJoin = "round";
  context.stroke();
}

eggCards.forEach((card, index) => {
  card.button.addEventListener("click", () => openDish(histories[index], card.name));
});

helpButton.addEventListener("click", () => helpDialog.showModal());
document.addEventListener("hatchthemechange", () => {
  if (dialog.open && context) drawPopulationCurve(inspectedHistory);
});

for (const modal of [dialog, helpDialog]) {
  modal.addEventListener("click", event => {
    if (event.target !== modal) return;
    const {left, top, right, bottom} = modal.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) modal.close();
  });
}

hatchButton.disabled = false;
