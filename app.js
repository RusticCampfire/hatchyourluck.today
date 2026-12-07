import { EGG_COUNT, sampleRound, seededRandom } from "./sample-data.js";

const ROUND_DURATION_MS = 5_000;
const INCUBATION_MS = 1_800;
const CRACK_DURATION_MS = 400;
const EXTINCTION_ANIMATION_MS = 700;
const LAST_EARLY_REVEAL_MS = ROUND_DURATION_MS - EXTINCTION_ANIMATION_MS;
const eggLabels = {
  sealed: "Sealed",
  incubating: "Incubating",
  cracking: "Cracking",
  hatched: "Hatched",
  unhatched: "Unhatched",
  extinct: "Extinct",
};

const form = document.querySelector("#round-form");
const wordsInput = document.querySelector("#round-words");
const roundCode = document.querySelector("#round-code");
const roundCodeValue = document.querySelector("#round-code-value");
const hatchButton = document.querySelector("#hatch-button");
const tray = document.querySelector("#tray");
const eggGrid = document.querySelector("#egg-grid");
const trayStatus = document.querySelector("#tray-status");
const trayHint = document.querySelector("#tray-hint");
const eggTemplate = document.querySelector("#egg-template");
const dialog = document.querySelector("#egg-dialog");
const helpButton = document.querySelector("#help-button");
const helpDialog = document.querySelector("#help-dialog");
const dish = document.querySelector("#dish-canvas");
const context = dish.getContext("2d");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");

tray.style.setProperty("--round-duration", `${ROUND_DURATION_MS}ms`);
tray.style.setProperty("--crack-duration", `${CRACK_DURATION_MS}ms`);
tray.style.setProperty("--extinction-duration", `${EXTINCTION_ANIMATION_MS}ms`);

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

let outcomes = [];
let currentSeed = "";
let animationFrame;

function showEggState(card, state, canInspect = false) {
  const label = `${card.name}, ${eggLabels[state].toLowerCase()}.`;
  card.button.dataset.state = state;
  card.button.disabled = !canInspect;
  card.button.setAttribute("aria-label", canInspect ? `${label} Inspect outcome.` : label);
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
  const words = wordsInput.value.trim();
  const randomPart = randomSeed();
  currentSeed = words ? `${randomPart} · ${words}` : randomPart;
  outcomes = sampleRound(currentSeed);
  const states = outcomes.map(stateForOutcome);
  const randomTiming = seededRandom(`${currentSeed}-reveal-timing`);
  const earlyReveals = states.flatMap((state, index) => {
    const atMs = INCUBATION_MS + Math.round(randomTiming() * (LAST_EARLY_REVEAL_MS - INCUBATION_MS));
    if (state === "unhatched") return [];

    const reveal = {state, index, atMs};
    return state === "hatched"
      ? [{state: "cracking", index, atMs: atMs - CRACK_DURATION_MS}, reveal]
      : [reveal];
  }).sort((first, second) => first.atMs - second.atMs);

  hatchButton.disabled = true;
  tray.dataset.round = "running";
  trayStatus.textContent = "Something’s stirring…";
  trayHint.hidden = true;
  roundCodeValue.textContent = currentSeed;
  roundCode.hidden = false;
  for (const card of eggCards) showEggState(card, "incubating");

  for (const {state, index, atMs} of earlyReveals) {
    await waitUntil(startedAt + atMs);
    showEggState(eggCards[index], state);
  }

  await waitUntil(startedAt + ROUND_DURATION_MS);
  for (const [index, state] of states.entries()) {
    showEggState(eggCards[index], state, true);
  }

  const hatched = states.filter(state => state === "hatched").length;
  trayStatus.textContent = `${hatched} of ${EGG_COUNT} hatched`;
  trayHint.hidden = false;
  tray.dataset.round = "finished";
  hatchButton.textContent = "Hatch again";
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
helpButton.addEventListener("click", () => helpDialog.showModal());

for (const modal of [dialog, helpDialog]) {
  modal.addEventListener("click", event => {
    if (event.target !== modal) return;
    const {left, top, right, bottom} = modal.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) modal.close();
  });
}

hatchButton.disabled = false;
