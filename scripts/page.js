// ---------- the page: everything you can touch ----------

const CALENDAR = "https://raw.githubusercontent.com/Myothas/myothas/output/calendar.json";
const $ = (id) => document.getElementById(id);
const [sea, scene, tip, note] = ["sea", "scene", "tip", "note"].map($);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const number = (n) => n.toLocaleString("en-GB");
const dayName = (date, options) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });
const count = (n) => `${n ? number(n) : "No"} contribution${n === 1 ? "" : "s"}`;

// the same weeks the ship carries
const onDeck = (all) => stacks(all).flat().filter(Boolean);

let days = onDeck(SAVED);
let theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
let stage;
let flight = [];
let began;
let drawings = 0;
let picked;
let month;

async function newestCalendar() {
  try {
    const res = await fetch(CALENDAR, { signal: AbortSignal.timeout(10_000) });
    const fresh = await res.json();
    const usable = Array.isArray(fresh) && fresh.length >= 300 && fresh.every((d) => /^\d{4}-\d\d-\d\d$/.test(d.date) && Number.isInteger(d.count));
    if (usable && fresh.at(-1).date >= SAVED.at(-1).date) return onDeck(fresh);
  } catch {
    // offline, or GitHub is having a moment: the saved calendar will do
  }
}

// A browser redraws a whole picture when anything in it moves. So the scene is
// taken apart: big still artwork is drawn once, whatever slides or glows is a
// layer the browser only has to move, and small moving parts get their own.
function layers(svg) {
  const stage = document.createElement("div");
  stage.className = "stage";
  const sheet = (name, ...parts) => {
    const layer = svg.cloneNode(false);
    for (const attribute of ["role", "aria-label", "width", "height"]) layer.removeAttribute(attribute);
    layer.setAttribute("class", name);
    if (parts.some((part) => part.querySelector(".month"))) {
      layer.setAttribute("role", "group");
      layer.setAttribute("aria-label", "Months");
    } else layer.setAttribute("aria-hidden", "true");
    layer.append(...parts);
    return layer;
  };
  const parts = [...svg.lastElementChild.children];
  stage.append(sheet("", ...[...svg.children].slice(0, -1))); // the style and the gradients

  let run = [];
  let runMoves;
  const flush = () => {
    if (run.length) stage.append(sheet("", ...run));
    run = [];
  };
  for (const part of parts) {
    const is = (name) => part.classList.contains(name);
    if (is("scroll")) {
      flush();
      const layer = sheet("slide", part);
      layer.style.setProperty("--far", `${(parseFloat(part.style.getPropertyValue("--w")) / W) * 100}%`);
      layer.style.animationDuration = part.style.animationDuration;
      stage.append(layer);
    } else if (is("aurora") || is("cloud")) {
      flush();
      stage.append(sheet(part.getAttribute("class"), part));
    } else if (is("ship")) {
      flush();
      const boat = document.createElement("div");
      boat.className = "afloat";
      const small = [part.querySelector(".cloth").parentNode, part.querySelector(".radar").parentNode, ...part.querySelectorAll(".blink")];
      boat.append(sheet("", part.querySelector(".smoke")), sheet("", part), sheet("", ...small));
      stage.append(boat);
    } else {
      const moves = !part.matches("path") && !is("tw") && !is("ref");
      if (moves !== runMoves) flush();
      runMoves = moves;
      run.push(part);
    }
  }
  flush();
  return stage;
}

function draw() {
  const old = stage;
  const holder = document.createElement("div");
  const own = `${theme}${++drawings}-`;
  // both ships are on the page while one fades out, so their ids must differ
  holder.innerHTML = renderVoyage(days, theme, { interactive: true })
    .replace(/\bid="/g, `id="${own}`)
    .replace(/url\(#/g, `url(#${own}`)
    .replace(/href="#/g, `href="#${own}`);
  stage = layers(holder.firstChild);
  scene.prepend(stage);
  for (const label of stage.querySelectorAll(".month")) {
    label.setAttribute("tabindex", "0");
    label.setAttribute("role", "button");
    label.setAttribute("aria-label", dayName(`${label.dataset.month}-01`, { month: "long", year: "numeric" }));
  }
  const moving = stage.getAnimations({ subtree: true });
  flight = moving.filter((a) => ["fly", "sling", "place"].includes(a.animationName));
  if (old) {
    // the new ship carries on where the old one was, and does not load again
    const elapsed = performance.now() - began;
    for (const a of moving) a.currentTime = elapsed;
    old.classList.add("leaving");
    setTimeout(() => old.remove(), 750);
  } else began = performance.now();
  document.documentElement.dataset.theme = theme;
  $("theme").textContent = theme === "dark" ? "Day" : "Night";
  $("theme").setAttribute("aria-label", theme === "dark" ? "Switch to day" : "Switch to night");
  showMonth(month);
  const again = picked;
  picked = undefined;
  pick(again);
}

// ---------- days ----------

function pick(date, { bring = false } = {}) {
  if (date === picked) return;
  stage.querySelector(".pick")?.remove();
  picked = date;
  tip.classList.toggle("on", Boolean(date));
  if (!date) return;
  const box = stage.querySelector(`.day[data-date="${date}"]`);
  const { x, y, width, height } = box.getBBox();
  const onBoard = getComputedStyle(box.parentNode).opacity !== "0"; // today may still hang under the helicopter
  const lifted = box.cloneNode(true);
  lifted.setAttribute("class", "pick");
  lifted.removeAttribute("data-date");
  lifted.style.cssText = `opacity:1;transform-origin:${x + width / 2}px ${y + height / 2}px;transform:translateY(-3px) scale(1.55);filter:drop-shadow(0 2px 3px #0009)`;
  if (onBoard) stage.querySelector(".cargo").append(lifted);
  if (onBoard && !calm) lifted.animate([{ transform: "none" }, { transform: "translateY(-3px) scale(1.55)" }], { duration: 130, easing: "ease-out" });

  const day = days.find((d) => d.date === date);
  const big = document.createElement("b");
  const today = date === new Date().toISOString().slice(0, 10);
  big.textContent = count(day.count) + (today ? " so far" : "");
  tip.replaceChildren(big, dayName(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  if (bring) {
    const at = box.getBoundingClientRect();
    if (at.left < 60 || at.right > innerWidth - 60) sea.scrollLeft += at.left - innerWidth / 2;
  }
  placeTip();
}

function placeTip() {
  if (!picked) return;
  const box = stage.querySelector(`.day[data-date="${picked}"]`);
  const at = box.getBoundingClientRect();
  const half = tip.offsetWidth / 2;
  const left = Math.min(innerWidth - half - 12, Math.max(half + 12, at.left + at.width / 2));
  tip.style.transform = `translate(${Math.round(left - half)}px,${Math.round(at.top - tip.offsetHeight - at.height * 0.6)}px)`;
}

// ---------- months ----------

function showMonth(next) {
  month = next;
  const cargo = stage.querySelector(".cargo");
  cargo.classList.toggle("focus", Boolean(month));
  for (const box of cargo.querySelectorAll(".day")) box.classList.toggle("keep", Boolean(month) && box.dataset.date.startsWith(month));
  for (const label of stage.querySelectorAll(".month")) {
    label.classList.toggle("on", label.dataset.month === month);
    label.setAttribute("aria-pressed", String(label.dataset.month === month));
  }
  if (!month) {
    const total = days.reduce((sum, d) => sum + d.count, 0);
    note.textContent = `${about(total)} contributions in a year. ${matchMedia("(hover: none)").matches ? "Tap" : "Point at"} a container, or pick a month.`;
    return;
  }
  const inMonth = days.filter((d) => d.date.startsWith(month));
  const best = inMonth.reduce((a, b) => (b.count > a.count ? b : a));
  const all = document.createElement("button");
  all.type = "button";
  all.textContent = "Whole year";
  all.onclick = () => {
    const label = stage.querySelector(".month.on");
    showMonth();
    label.focus({ preventScroll: true });
  };
  note.replaceChildren(
    `${dayName(`${month}-01`, { month: "long" })}: ${count(inMonth.reduce((sum, d) => sum + d.count, 0))}. Busiest day: ${dayName(best.date, { weekday: "long", day: "numeric", month: "long" })}, with ${number(best.count)}.`,
    all,
  );
}

// ---------- the lighthouse looks where you point ----------

let angle = 0;
let idle;
function aim(event) {
  const lamp = stage.querySelector(".flash");
  if (!lamp) return;
  const at = lamp.getBoundingClientRect();
  const sceneAt = scene.getBoundingClientRect();
  let x = at.left + at.width / 2;
  // once the lighthouse has sailed out on the left, its copy is the one in view
  if (x < sceneAt.left) x -= (parseFloat(lamp.closest(".slide").style.getPropertyValue("--far")) / 100) * sceneAt.width;
  const wanted = (Math.atan2(event.clientY - at.top - at.height / 2, event.clientX - x) * 180) / Math.PI;
  angle += ((((wanted - angle) % 360) + 540) % 360) - 180; // the short way round
  const [front, back] = stage.querySelectorAll(".beam");
  front.style.transform = `rotate(${angle}deg)`;
  back.style.transform = `rotate(${angle + 180}deg)`;
  stage.classList.add("aim");
  clearTimeout(idle);
  idle = setTimeout(() => stage.classList.remove("aim"), 2500);
}

// ---------- helicopter, horn, serpent ----------

let flying = false;
function flyAgain() {
  if (flying || calm || performance.now() - began < 13_000) return;
  flying = true;
  pick();
  // the delivery played backwards is a pick-up, so it collects the container, then returns it
  for (const a of flight) {
    a.currentTime = 12_990;
    a.playbackRate = -2.4;
    a.play();
  }
  const watched = flight;
  const turn = setInterval(() => {
    if (watched[0].currentTime > 3900 && watched === flight) return;
    clearInterval(turn);
    for (const a of watched) {
      a.currentTime = 3900;
      a.playbackRate = 1.5;
      a.play();
    }
    setTimeout(() => (flying = false), 6200);
  }, 30);
}

let sound;
function horn() {
  sound ??= new AudioContext();
  const now = sound.currentTime;
  const volume = sound.createGain();
  const soft = sound.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 420;
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(0.16, now + 0.12);
  volume.gain.setValueAtTime(0.16, now + 1.1);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
  for (const pitch of [87.3, 110, 130.8]) {
    const pipe = sound.createOscillator();
    pipe.type = "sawtooth";
    pipe.frequency.value = pitch;
    pipe.connect(soft);
    pipe.start(now);
    pipe.stop(now + 1.9);
  }
  soft.connect(volume).connect(sound.destination);
  const smoke = stage.querySelector(".smoke").getAnimations({ subtree: true });
  for (const a of smoke) a.playbackRate = 4;
  setTimeout(() => smoke.forEach((a) => (a.playbackRate = 1)), 1800);
}

function dive(serpent) {
  serpent.firstElementChild.animate(
    [{ translate: "0 0" }, { translate: "0 70px", offset: 0.15 }, { translate: "0 70px", offset: 0.8 }, { translate: "0 0" }],
    { duration: 3600, easing: "ease-in-out" },
  );
}

// ---------- listening ----------

function listen() {
  sea.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") aim(event);
    const date = event.target.closest(".day")?.dataset.date;
    if (event.pointerType === "mouse") {
      if (date) pick(date);
      else if (!event.target.closest(".cargo")) pick();
    }
  });
  sea.addEventListener("pointerleave", () => pick());
  sea.addEventListener("scroll", placeTip, { passive: true });
  sea.addEventListener("click", (event) => {
    const hit = (name) => event.target.closest(name);
    aim(event);
    if (hit(".month")) showMonth(hit(".month").dataset.month === month ? undefined : hit(".month").dataset.month);
    else if (hit(".fly")) flyAgain();
    else if (hit(".horn")) horn();
    else if (hit(".serpent")) dive(hit(".serpent"));
    pick(hit(".day")?.dataset.date);
  });
  sea.addEventListener("keydown", (event) => {
    const label = event.target.closest?.(".month");
    if (label && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      const same = label.dataset.month === month;
      return showMonth(same ? undefined : label.dataset.month);
    }
    if (event.key === "Escape") return pick(), showMonth();
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const from = days.findIndex((d) => d.date === picked);
    const to = from < 0 ? days.length - 1 : Math.min(days.length - 1, Math.max(0, from + step));
    pick(days[to].date, { bring: true });
  });
  $("theme").addEventListener("click", () => {
    theme = theme === "dark" ? "light" : "dark";
    pick();
    draw();
  });
}

// On a computer that cannot keep up, the background holds still and everything
// that answers to a click keeps working.
function watchPace() {
  let frames = 0;
  let slow = 0;
  let since = performance.now();
  const tick = (now) => {
    frames++;
    if (now - since >= 1500) {
      const pace = (frames * 1000) / (now - since);
      // a gap of many seconds is a tab nobody was looking at, not a slow computer
      slow = now - since < 6000 && pace < 20 ? slow + 1 : 0;
      if (slow === 2) return document.documentElement.classList.add("still");
      frames = 0;
      since = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

document.querySelector("h1").innerHTML = lettering("display", "Mattias Åsell", 80, -12);
document.documentElement.dataset.theme = theme;
const newest = newestCalendar();
days = (await Promise.race([newest, new Promise((done) => setTimeout(done, 600))])) ?? days;
draw();
listen();
sea.scrollLeft = sea.scrollWidth; // on a phone, start at the bow with the newest weeks
watchPace();

// a slow answer swaps the cargo while the ship keeps sailing
const late = await newest;
if (late && late !== days) {
  days = late;
  if (!days.some((day) => day.date === picked)) pick();
  draw();
}
