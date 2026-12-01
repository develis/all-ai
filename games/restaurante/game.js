const MENU = [
  { id: "burger", emoji: "🍔", name: "Hambúrguer", price: 12, cook: 4, unlock: 1 },
  { id: "soda",   emoji: "🥤", name: "Refri",      price: 5,  cook: 1.5, unlock: 1 },
  { id: "salad",  emoji: "🥗", name: "Salada",     price: 9,  cook: 2.5, unlock: 1 },
  { id: "pizza",  emoji: "🍕", name: "Pizza",      price: 18, cook: 6, unlock: 2 },
  { id: "pasta",  emoji: "🍝", name: "Macarrão",   price: 15, cook: 5, unlock: 3 },
  { id: "cake",   emoji: "🍰", name: "Bolo",       price: 10, cook: 3, unlock: 4 },
];
const FACES = ["🧑", "👩", "👨", "👵", "👴", "🧔", "👱‍♀️", "🧑‍🦱", "👧", "👦", "🧑‍🦰", "👩‍🦳"];
const DAY_LENGTH = 90;
const MAX_LIVES = 3;
const RANKING_KEY = "restaurante-ranking";

const CUSTOMER_TYPES = {
  normal: { badge: "",   label: "",        pay: 1, patience: 1,    tip: 1 },
  vip:    { badge: "👑", label: "VIP",     pay: 2, patience: 0.75, tip: 1 },
  hurry:  { badge: "⏰", label: "Apressado", pay: 1, patience: 0.55, tip: 2.5 },
  critic: { badge: "🕵️", label: "Crítico", pay: 1, patience: 0.8,  tip: 1 },
};

const UPGRADES = [
  { id: "stove",     icon: "🔥", name: "Fogão extra",        desc: "+1 fogão para cozinhar mais pratos ao mesmo tempo.", costs: [40, 70, 110], unlock: 1 },
  { id: "speed",     icon: "⚡", name: "Cozinha turbo",      desc: "Pratos ficam prontos 15% mais rápido.",              costs: [35, 60, 95],  unlock: 1 },
  { id: "skates",    icon: "🛼", name: "Patins do garçom",   desc: "O garçom anda mais rápido.",                         costs: [30, 55, 85],  unlock: 1 },
  { id: "warmer",    icon: "🧊", name: "Estufa",             desc: "Pratos prontos demoram +4s para queimar.",           costs: [30, 55, 85],  unlock: 1 },
  { id: "tray",      icon: "🍽️", name: "Bandeja maior",      desc: "+1 espaço na bandeja.",                              costs: [45, 90],      unlock: 1 },
  { id: "music",     icon: "🎵", name: "Música ambiente",    desc: "Clientes ficam 15% mais pacientes.",                 costs: [35, 65, 100], unlock: 1 },
  { id: "table",     icon: "🪑", name: "Mesa extra",         desc: "+1 mesa para atender mais clientes.",                costs: [60, 100, 150], unlock: 1 },
  { id: "decor",     icon: "🌟", name: "Decoração chique",   desc: "Pratos custam 10% mais caro.",                       costs: [50, 90, 140], unlock: 2 },
  { id: "marketing", icon: "📣", name: "Marketing",          desc: "Clientes chegam 12% mais rápido (mais vendas!).",    costs: [40, 75, 120], unlock: 2 },
  { id: "loyalty",   icon: "💎", name: "Clube fidelidade",   desc: "Combo máximo +5 (multiplicador até x2,0 / x2,5).",  costs: [60, 120],     unlock: 2 },
  { id: "helper",    icon: "🧑‍🍳", name: "Ajudante",          desc: "Coloca pratos prontos na bandeja sozinho.",          costs: [180],         unlock: 3 },
  { id: "heart",     icon: "❤️", name: "Recuperar coração",  desc: "Recupera 1 coração perdido.",                        costs: [50],          unlock: 1, repeatable: true },
];

const $ = (id) => document.getElementById(id);
const restaurantEl = $("restaurant");
const waiterEl = $("waiter");
const rand = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rand(arr.length)];

let state;
let lastTime = 0;
let rafId = null;
let actionQueue = [];
let waiterBusy = false;

/* ---------- Atributos derivados dos upgrades ---------- */
const lvl = (id) => state.upgrades[id] || 0;
const numStoves = () => 3 + lvl("stove");
const numTables = () => 6 + lvl("table");
const handMax = () => 3 + lvl("tray");
const cookTime = (dish) => dish.cook * (1 - 0.15 * lvl("speed"));
const priceOf = (dish) => Math.round(dish.price * (1 + 0.1 * lvl("decor")));
const walkMs = () => 350 - lvl("skates") * 70;
const patienceMult = () => 1 + 0.15 * lvl("music");
const burnTime = () => 7 + 4 * lvl("warmer");
const comboCap = () => 5 + 5 * lvl("loyalty");
const comboMult = () => 1 + Math.min(state.combo, comboCap()) * 0.1;
const isRush = () => state.rushLeft > 0;

function newGame() {
  state = {
    day: 1, lives: MAX_LIVES, total: 0, cash: 0, upgrades: {}, totalStars: 0,
    running: false, paused: false,
  };
  startDay();
}

function startDay() {
  Object.assign(state, {
    timeLeft: DAY_LENGTH,
    dayMoney: 0,
    goal: 40 + state.day * 25 + Math.max(0, state.day - 3) * 15,
    hand: [],
    tables: [],
    stoves: [],
    spawnTimer: 1,
    combo: 0,
    rushAt: state.day >= 2 ? 25 + Math.random() * 35 : -1,
    rushLeft: 0,
    stats: { served: 0, lost: 0, burned: 0, maxCombo: 0, missions: 0, missionCash: 0 },
    running: true,
    paused: false,
  });
  state.missions = makeMissions();
  actionQueue = [];
  waiterBusy = false;
  $("banner").classList.add("hidden");
  applyLayout();
  renderMenu();
  renderMissions();
  renderHud();
  hideOverlay();
  startLoop();
}

function startLoop() {
  cancelAnimationFrame(rafId);
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);
}

/* ---------- Construção do DOM ---------- */
function applyLayout() {
  while (state.tables.length < numTables()) state.tables.push(null);
  while (state.stoves.length < numStoves()) state.stoves.push({ dish: null, progress: 0, time: 0, ready: false, readyFor: 0 });

  const tablesEl = $("tables");
  if (tablesEl.children.length !== state.tables.length) {
    tablesEl.innerHTML = "";
    state.tables.forEach((_, i) => {
      const t = document.createElement("div");
      t.className = "table";
      t.innerHTML = `<span class="num">Mesa ${i + 1}</span><div class="slot"></div><div class="furniture">🪑🍽️🪑</div>`;
      t.addEventListener("click", () => enqueue(t, () => deliver(i)));
      tablesEl.appendChild(t);
    });
  }
  const stovesEl = $("stoves");
  if (stovesEl.children.length !== state.stoves.length) {
    stovesEl.innerHTML = "";
    state.stoves.forEach((_, i) => {
      const s = document.createElement("div");
      s.className = "stove empty";
      s.addEventListener("click", () => enqueue(s, () => pickUp(i)));
      stovesEl.appendChild(s);
    });
  }
  waiterEl.style.transition = `left ${walkMs()}ms ease-in-out, top ${walkMs()}ms ease-in-out`;
  renderTables();
  renderStoves();
}

function renderMenu() {
  const menuEl = $("menu");
  menuEl.innerHTML = "";
  MENU.forEach((dish) => {
    const b = document.createElement("button");
    const locked = dish.unlock > state.day;
    b.className = "dish-btn" + (locked ? " locked" : "");
    b.innerHTML = locked
      ? `🔒<small>Dia ${dish.unlock}</small>`
      : `${dish.emoji}<small>${dish.name} · R$${priceOf(dish)}</small>`;
    b.title = locked ? `Desbloqueia no dia ${dish.unlock}` : `Tempo de preparo: ${cookTime(dish).toFixed(1)}s`;
    if (!locked) b.addEventListener("click", () => enqueue(b, () => cook(dish)));
    menuEl.appendChild(b);
  });
}

function renderTables() {
  const tableEls = $("tables").children;
  state.tables.forEach((c, i) => {
    const slot = tableEls[i].querySelector(".slot");
    if (!c) { slot.innerHTML = ""; return; }
    if (c.el && slot.contains(c.el)) {
      c.el.querySelector(".bubble").innerHTML = bubbleHtml(c);
      return;
    }
    const type = CUSTOMER_TYPES[c.type];
    const el = document.createElement("div");
    el.className = `customer ${c.type}`;
    el.title = type.label;
    el.innerHTML = `<div class="bubble">${bubbleHtml(c)}</div>
      <div class="face-wrap"><div class="face">${c.face}</div>${type.badge ? `<span class="badge">${type.badge}</span>` : ""}</div>
      <div class="patience"><div></div></div>`;
    slot.innerHTML = "";
    slot.appendChild(el);
    c.el = el;
    c.barEl = el.querySelector(".patience > div");
  });
}

function bubbleHtml(c) {
  return c.order.map((o) => `<span class="${o.done ? "done" : ""}">${dishById(o.id).emoji}</span>`).join("");
}

function renderStoves() {
  const els = $("stoves").children;
  state.stoves.forEach((s, i) => {
    const el = els[i];
    const warn = s.ready && s.readyFor > burnTime() - 3;
    el.className = "stove" + (!s.dish ? " empty" : warn ? " warn" : s.ready ? " ready" : "");
    if (!s.dish) { el.innerHTML = ""; return; }
    const pct = Math.min(100, (s.progress / s.time) * 100);
    el.innerHTML = s.ready
      ? `${s.dish.emoji}<small>${warn ? `Queimando! ${Math.ceil(burnTime() - s.readyFor)}s` : "Pronto!"}</small>`
      : `${s.dish.emoji}<div class="bar"><div style="width:${pct}%"></div></div>`;
  });
}

function renderHud() {
  $("day").textContent = state.day;
  $("time").textContent = Math.ceil(state.timeLeft);
  $("money").textContent = state.dayMoney;
  $("goal").textContent = state.goal;
  $("cash").textContent = state.cash;
  $("lives").textContent = "❤️".repeat(state.lives) + "🖤".repeat(Math.max(0, MAX_LIVES - state.lives));
  $("hand").textContent = (state.hand.map((d) => d.emoji).join(" ") || "—") + ` (${state.hand.length}/${handMax()})`;
  $("combo").textContent = `x${comboMult().toFixed(1)} (${state.combo})`;
  $("combo-box").classList.toggle("hot", state.combo >= 3);
  const affordable = UPGRADES.filter((u) => {
    const c = upgradeCost(u, state.day);
    return c !== null && c <= state.cash;
  }).length;
  $("pause").textContent = state.paused ? "▶️ Continuar" : affordable ? `⏸️ Pausar · 🛒${affordable}` : "⏸️ Pausar";
  $("pause").title = affordable ? `${affordable} melhoria(s) disponível(is) na loja` : "Pausar (P ou Esc)";
}

/* ---------- Missões ---------- */
function makeMissions() {
  const d = state.day;
  const dishes = MENU.filter((m) => m.unlock <= d);
  const dish = pick(dishes);
  const pool = [
    { type: "serve", target: 4 + d * 2, reward: 15 + d * 5, text: (t) => `Atenda ${t} clientes` },
    { type: "dish", dishId: dish.id, target: 2 + Math.floor(d / 2), reward: 12 + d * 4, text: (t) => `Entregue ${t}× ${dish.emoji} ${dish.name}` },
    { type: "combo", target: Math.min(3 + d, comboCap() + 5), reward: 20 + d * 5, text: (t) => `Faça um combo de ${t}` },
    { type: "money", target: Math.round(state.goal * 1.5), reward: 25 + d * 5, text: (t) => `Fature R$ ${t} hoje` },
    { type: "perfect", target: 1, reward: 30 + d * 8, endOnly: true, text: () => "Não perca nenhum cliente" },
    { type: "noburn", target: 1, reward: 15 + d * 4, endOnly: true, text: () => "Não queime nenhum prato" },
  ];
  if (d >= 2) pool.push({ type: "vip", target: 2, reward: 30 + d * 5, text: (t) => `Atenda ${t} clientes VIP 👑` });
  if (d >= 3) pool.push({ type: "critic", target: 1, reward: 40 + d * 5, text: () => "Agrade um crítico 🕵️" });
  const chosen = [];
  while (chosen.length < 3) {
    const m = pool.splice(rand(pool.length), 1)[0];
    chosen.push({ ...m, text: m.text(m.target), progress: 0, done: false, failed: false });
  }
  return chosen;
}

function renderMissions() {
  $("missions").innerHTML = state.missions.map((m) => {
    const pct = m.endOnly ? (m.failed ? 100 : 0) : Math.min(100, (m.progress / m.target) * 100);
    const status = m.done ? "✅ " : m.failed ? "❌ " : "";
    const progress = m.endOnly ? (m.failed ? "falhou" : "até o fim do dia") : `${Math.min(m.progress, m.target)}/${m.target}`;
    return `<li class="${m.done ? "done" : m.failed ? "failed" : ""}">
      <div class="m-top"><span>${status}${m.text} <small>(${progress})</small></span><span class="m-reward">+R$${m.reward}</span></div>
      <div class="m-bar"><div style="width:${m.done ? 100 : pct}%"></div></div>
    </li>`;
  }).join("");
}

function progressMission(type, value = 1, { set = false, dishId = null } = {}) {
  let changed = false;
  state.missions.forEach((m) => {
    if (m.type !== type || m.done || m.failed) return;
    if (m.dishId && m.dishId !== dishId) return;
    m.progress = set ? Math.max(m.progress, value) : m.progress + value;
    changed = true;
    if (!m.endOnly && m.progress >= m.target) completeMission(m);
  });
  if (changed) renderMissions();
}

function failMission(type) {
  state.missions.forEach((m) => { if (m.type === type && !m.done) m.failed = true; });
  renderMissions();
}

function completeMission(m) {
  m.done = true;
  state.cash += m.reward;
  state.total += m.reward;
  state.stats.missions++;
  state.stats.missionCash += m.reward;
  floatText($("missions-box"), `📋 Missão cumprida! +R$${m.reward}`, "#2e7d32");
  beep(1100, 0.08); setTimeout(() => beep(1500, 0.1), 90);
  renderHud();
}

/* ---------- Garçom / fila de ações ---------- */
function enqueue(targetEl, fn) {
  if (!state.running || state.paused || actionQueue.length >= 5) return;
  actionQueue.push({ targetEl, fn });
  processQueue();
}

function processQueue() {
  if (waiterBusy || !actionQueue.length) return;
  waiterBusy = true;
  const { targetEl, fn } = actionQueue.shift();
  const r = restaurantEl.getBoundingClientRect();
  const t = targetEl.getBoundingClientRect();
  waiterEl.style.left = t.left - r.left + t.width / 2 - 22 + "px";
  waiterEl.style.top = t.top - r.top + t.height / 2 - 22 + "px";
  setTimeout(() => {
    waiterBusy = false;
    if (state.running) fn();
    processQueue();
  }, walkMs());
}

/* ---------- Ações ---------- */
function cook(dish) {
  const stove = state.stoves.find((s) => !s.dish);
  if (!stove) { floatText(waiterEl, "Fogões cheios!", "#ff5252"); beep(200, 0.15); return; }
  Object.assign(stove, { dish, progress: 0, time: cookTime(dish), ready: false, readyFor: 0 });
  beep(500, 0.05);
  renderStoves();
}

function takeFromStove(s) {
  state.hand.push(s.dish);
  Object.assign(s, { dish: null, progress: 0, ready: false, readyFor: 0 });
}

function pickUp(i) {
  const s = state.stoves[i];
  const el = $("stoves").children[i];
  if (!s.dish) return;
  if (!s.ready) { floatText(el, "Ainda cozinhando...", "#ffb300"); return; }
  if (state.hand.length >= handMax()) { floatText(el, "Bandeja cheia!", "#ff5252"); shake(el); beep(200, 0.15); return; }
  takeFromStove(s);
  beep(700, 0.05);
  renderStoves();
  renderHud();
}

function breakCombo(reason) {
  if (state.combo >= 2) floatText($("combo-box"), `Combo perdido (${reason})`, "#ff5252");
  state.combo = 0;
  renderHud();
}

function deliver(i) {
  const c = state.tables[i];
  const tableEl = $("tables").children[i];
  if (!c || c.leaving) return;
  let delivered = 0;
  c.order.forEach((o) => {
    if (o.done) return;
    const idx = state.hand.findIndex((d) => d.id === o.id);
    if (idx >= 0) {
      state.hand.splice(idx, 1);
      o.done = true;
      delivered++;
      progressMission("dish", 1, { dishId: o.id });
    }
  });
  if (!delivered) {
    floatText(tableEl, "Não foi isso que pedi!", "#ff5252");
    shake(tableEl);
    beep(180, 0.2);
    breakCombo("pedido errado");
    return;
  }
  beep(880, 0.08);
  c.patience = Math.min(c.maxPatience, c.patience + 3);
  if (c.order.every((o) => o.done)) serveCustomer(i, c, tableEl);
  renderTables();
  renderHud();
}

function serveCustomer(i, c, tableEl) {
  const type = CUSTOMER_TYPES[c.type];
  state.combo++;
  state.stats.maxCombo = Math.max(state.stats.maxCombo, state.combo);
  const base = c.order.reduce((sum, o) => sum + priceOf(dishById(o.id)), 0) * type.pay * (isRush() ? 1.25 : 1);
  const tip = base * 0.5 * (c.patience / c.maxPatience) * type.tip;
  let earned = Math.round((base + tip) * comboMult());
  let msg = `+R$${earned}`;
  if (state.combo >= 2) msg += ` · combo x${comboMult().toFixed(1)}`;
  if (c.type === "critic") {
    const bonus = 20 + state.day * 5;
    earned += bonus;
    msg += ` · 🕵️ crítica 5★ +${bonus}`;
    progressMission("critic");
  }
  if (c.type === "vip") progressMission("vip");
  state.dayMoney += earned;
  state.cash += earned;
  state.total += earned;
  state.stats.served++;
  floatText(tableEl, msg, "#76ff03");
  beep(1200, 0.1, 0.1);
  customerLeaves(i, true);
  progressMission("serve");
  progressMission("combo", state.combo, { set: true });
  progressMission("money", state.dayMoney, { set: true });
}

function customerLeaves(i, happy) {
  const c = state.tables[i];
  c.leaving = true;
  c.el.querySelector(".face").textContent = happy ? "😋" : "😡";
  c.el.classList.add(happy ? "happy" : "leaving");
  setTimeout(() => {
    if (state.tables[i] === c) { state.tables[i] = null; renderTables(); }
  }, happy ? 800 : 600);
}

function customerLost(i, c) {
  const tableEl = $("tables").children[i];
  state.lives--;
  state.stats.lost++;
  floatText(tableEl, "-❤️ Cliente foi embora!", "#ff5252");
  if (c.type === "critic") {
    const fine = Math.min(state.cash, 20 + state.day * 5);
    state.cash -= fine;
    setTimeout(() => floatText(tableEl, `🕵️ Crítica negativa! -R$${fine}`, "#ff5252"), 300);
  }
  beep(150, 0.3);
  failMission("perfect");
  breakCombo("cliente perdido");
  customerLeaves(i, false);
  renderHud();
  if (state.lives <= 0) gameOver("Você perdeu todos os corações!");
}

/* ---------- Loop ---------- */
function loop(now) {
  if (!state.running || state.paused) return;
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  state.timeLeft -= dt;
  if (state.timeLeft <= 0) return endDay();

  updateRush(dt);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnCustomer();
    const base = Math.max(2.5, 7 - state.day * 0.7) * (1 - 0.12 * lvl("marketing"));
    state.spawnTimer = (base + Math.random() * 3) / (isRush() ? 2.2 : 1);
  }

  updateStoves(dt);

  state.tables.forEach((c, i) => {
    if (!c || c.leaving || !state.running) return;
    c.patience -= dt;
    const ratio = Math.max(0, c.patience / c.maxPatience);
    c.barEl.style.width = ratio * 100 + "%";
    c.barEl.style.background = ratio > 0.6 ? "#3cb043" : ratio > 0.3 ? "#ffb300" : "#e53935";
    if (ratio < 0.3) c.el.querySelector(".face").textContent = "😠";
    if (c.patience <= 0) customerLost(i, c);
  });
  if (!state.running) return;

  $("time").textContent = Math.ceil(state.timeLeft);
  rafId = requestAnimationFrame(loop);
}

function updateRush(dt) {
  const banner = $("banner");
  if (state.rushAt > 0 && state.timeLeft <= state.rushAt) {
    state.rushAt = -1;
    state.rushLeft = 15;
    banner.classList.remove("hidden");
    beep(700, 0.15); setTimeout(() => beep(900, 0.15), 180); setTimeout(() => beep(700, 0.15), 360);
  }
  if (state.rushLeft > 0) {
    state.rushLeft -= dt;
    banner.textContent = `🚨 HORA DO RUSH! Pratos +25% · ${Math.ceil(state.rushLeft)}s`;
    if (state.rushLeft <= 0) banner.classList.add("hidden");
  }
}

function updateStoves(dt) {
  let changed = false;
  state.stoves.forEach((s, i) => {
    if (!s.dish) return;
    changed = true;
    if (!s.ready) {
      s.progress += dt;
      if (s.progress >= s.time) { s.ready = true; s.readyFor = 0; beep(1000, 0.05); }
      return;
    }
    if (lvl("helper") && state.hand.length < handMax()) {
      takeFromStove(s);
      renderHud();
      return;
    }
    s.readyFor += dt;
    if (s.readyFor >= burnTime()) {
      floatText($("stoves").children[i], `💨 ${s.dish.name} queimou!`, "#ff5252");
      Object.assign(s, { dish: null, progress: 0, ready: false, readyFor: 0 });
      state.stats.burned++;
      beep(120, 0.3);
      failMission("noburn");
      breakCombo("prato queimado");
    }
  });
  if (changed) renderStoves();
}

function spawnCustomer() {
  const free = state.tables.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  if (!free.length) return;
  const i = pick(free);
  const available = MENU.filter((d) => d.unlock <= state.day);
  const maxItems = Math.min(3, 1 + Math.floor(state.day / 2));
  const count = 1 + rand(maxItems);
  const order = Array.from({ length: count }, () => ({ id: pick(available).id, done: false }));
  const r = Math.random();
  const d = state.day;
  const type = d >= 3 && r < 0.07 ? "critic" : d >= 2 && r < 0.19 ? "vip" : d >= 2 && r < 0.34 ? "hurry" : "normal";
  const maxPatience = (Math.max(16, 34 - d * 2) + count * 6) * patienceMult() * CUSTOMER_TYPES[type].patience;
  state.tables[i] = { face: pick(FACES), type, order, patience: maxPatience, maxPatience, leaving: false };
  beep(type === "normal" ? 600 : 1000, 0.04);
  renderTables();
}

/* ---------- Pausa ---------- */
function togglePause() {
  if (!state || !state.running) return;
  state.paused ? resume() : pause();
}

function pause() {
  state.paused = true;
  cancelAnimationFrame(rafId);
  renderHud();
  showOverlay("⏸️ Jogo pausado",
    `<p>Dia ${state.day} · ${Math.ceil(state.timeLeft)}s restantes</p>
     <p>Faturamento do dia: R$ ${state.dayMoney} / ${state.goal}</p>
     <p>🪙 Caixa: R$ ${state.cash}</p>`,
    "▶️ Continuar", resume,
    "🛒 Loja", () => openShop("Voltar à pausa", pause));
}

function resume() {
  state.paused = false;
  renderHud();
  hideOverlay();
  startLoop();
}

/* ---------- Loja de melhorias ---------- */
function upgradeCost(u, shopDay) {
  if (u.unlock > shopDay) return null;
  if (u.repeatable) return state.lives >= MAX_LIVES ? null : u.costs[0] + (state.day - 1) * 10;
  const l = lvl(u.id);
  return l >= u.costs.length ? null : u.costs[l];
}

function buy(u, shopDay) {
  const cost = upgradeCost(u, shopDay);
  if (cost === null || state.cash < cost) return;
  state.cash -= cost;
  if (u.id === "heart") state.lives++;
  else state.upgrades[u.id] = lvl(u.id) + 1;
  beep(900, 0.06); setTimeout(() => beep(1300, 0.08), 80);
  applyLayout();
  renderMenu();
  renderHud();
}

function openShop(backText, onBack, intro = "") {
  const shopDay = state.running ? state.day : state.day + 1;
  const render = () => {
    const cards = UPGRADES.map((u) => {
      const cost = upgradeCost(u, shopDay);
      const locked = u.unlock > shopDay;
      const isNew = u.unlock === shopDay && u.unlock > 1;
      const level = u.repeatable ? `Corações: ${state.lives}/${MAX_LIVES}` : `Nível ${lvl(u.id)}/${u.costs.length}`;
      const label = locked ? `🔒 Dia ${u.unlock}` :
        cost === null ? (u.repeatable ? "Corações cheios" : "Máximo") :
        state.cash < cost ? `Faltam R$ ${cost - state.cash}` : `Comprar · R$ ${cost}`;
      const disabled = cost === null || state.cash < cost;
      return `<div class="upgrade${isNew ? " new" : ""}">
        <div class="u-head"><span class="u-icon">${u.icon}</span>${u.name}${isNew ? '<span class="tag-new">NOVO</span>' : ""}</div>
        <div class="u-desc">${u.desc}</div>
        <div class="u-level">${level}</div>
        <button data-up="${u.id}" ${disabled ? "disabled" : ""}>${label}</button>
      </div>`;
    }).join("");
    showOverlay("🛒 Loja de melhorias",
      `${intro}<div class="cash-line">🪙 Caixa: R$ ${state.cash}</div><div class="shop">${cards}</div>`,
      backText, onBack);
    $("overlay").querySelector(".panel").classList.add("wide");
    $("ov-text").querySelectorAll("[data-up]").forEach((b) =>
      b.addEventListener("click", () => { buy(UPGRADES.find((u) => u.id === b.dataset.up), shopDay); render(); }));
  };
  render();
}

/* ---------- Fim de dia / fim de jogo ---------- */
function endDay() {
  state.running = false;
  state.timeLeft = 0;
  state.rushLeft = 0;
  $("banner").classList.add("hidden");
  state.missions.forEach((m) => { if (m.endOnly && !m.failed && !m.done) completeMission(m); });
  renderMissions();
  renderHud();
  if (state.dayMoney < state.goal) {
    return gameOver(`Você não bateu a meta (R$ ${state.dayMoney} de R$ ${state.goal}).`);
  }
  const ratio = state.dayMoney / state.goal;
  const stars = ratio >= 1.8 ? 3 : ratio >= 1.4 ? 2 : 1;
  const starBonus = (stars - 1) * (10 + state.day * 5);
  state.cash += starBonus;
  state.total += starBonus;
  state.totalStars += stars;
  renderHud();
  const st = state.stats;
  beep(1000, 0.1); setTimeout(() => beep(1300, 0.15), 120);
  openShop(`Começar Dia ${state.day + 1} ▶️`, () => { state.day++; startDay(); },
    `<p>🎉 <b>Fim do Dia ${state.day}!</b> Você faturou <b>R$ ${state.dayMoney}</b> (meta: R$ ${state.goal}).</p>
     <div class="stars">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>
     <p><small>2★ = 140% da meta · 3★ = 180% da meta</small></p>
     <div class="summary">
       <div>Atendidos<b>${st.served}</b></div>
       <div>Perdidos<b>${st.lost}</b></div>
       <div>Queimados<b>${st.burned}</b></div>
       <div>Maior combo<b>${st.maxCombo}</b></div>
       <div>Missões<b>${st.missions}/3 · +R$${st.missionCash}</b></div>
       <div>Bônus estrelas<b>+R$${starBonus}</b></div>
     </div>
     <p>Amanhã: meta maior, clientes mais rápidos${nextUnlock()}. Invista nas melhorias!</p>`);
}

function nextUnlock() {
  const d = state.day + 1;
  const news = [];
  const dish = MENU.find((m) => m.unlock === d);
  if (dish) news.push(`${dish.emoji} ${dish.name} no cardápio`);
  if (d === 2) news.push("clientes VIP 👑 e apressados ⏰", "hora do rush 🚨");
  if (d === 3) news.push("críticos gastronômicos 🕵️");
  return news.length ? ` e novidades: ${news.join(", ")}` : "";
}

/* ---------- Ranking ---------- */
function loadRanking() {
  try { return JSON.parse(localStorage.getItem(RANKING_KEY)) || []; } catch { return []; }
}

function qualifies(score) {
  const r = loadRanking();
  return score > 0 && (r.length < 5 || score > r[r.length - 1].score);
}

function saveScore(name) {
  const entry = { name: (name || "Anônimo").slice(0, 16), score: state.total, day: state.day, stars: state.totalStars, id: Date.now() };
  const r = [...loadRanking(), entry].sort((a, b) => b.score - a.score).slice(0, 5);
  localStorage.setItem(RANKING_KEY, JSON.stringify(r));
  localStorage.setItem("restaurante-name", entry.name);
  return entry.id;
}

function rankingHtml(highlightId) {
  const r = loadRanking();
  if (!r.length) return "";
  const medals = ["🥇", "🥈", "🥉", "4º", "5º"];
  return `<h3>🏆 Ranking</h3><table class="ranking">
    <tr><th></th><th>Nome</th><th>Dia</th><th>⭐</th><th>R$</th></tr>
    ${r.map((e, i) => `<tr class="${e.id === highlightId ? "me" : ""}"><td>${medals[i]}</td><td>${escapeHtml(e.name)}</td><td>${e.day}</td><td>${e.stars || 0}</td><td>${e.score}</td></tr>`).join("")}
  </table>`;
}

function gameOver(reason) {
  state.running = false;
  cancelAnimationFrame(rafId);
  $("banner").classList.add("hidden");
  let savedId = null;
  const render = () => {
    const canSave = !savedId && qualifies(state.total);
    showOverlay(
      "💀 Fim de jogo",
      `<p>${reason}</p>
       <p>Você chegou ao <b>Dia ${state.day}</b> com <b>${state.totalStars}⭐</b> e faturou <b>R$ ${state.total}</b>.</p>
       ${canSave ? `<p>🎉 Você entrou no Top 5! Seu nome:</p>
         <input id="player-name" maxlength="16" value="${escapeHtml(localStorage.getItem("restaurante-name") || "")}" placeholder="Seu nome" />` : ""}
       ${rankingHtml(savedId)}`,
      "Jogar novamente",
      () => { if (!savedId && qualifies(state.total)) saveScore($("player-name")?.value.trim()); newGame(); },
      canSave ? "💾 Salvar no ranking" : null,
      () => { savedId = saveScore($("player-name").value.trim()); render(); }
    );
    if (canSave) $("player-name").focus();
  };
  render();
  beep(300, 0.2); setTimeout(() => beep(200, 0.3), 200);
}

/* ---------- Overlay ---------- */
function showOverlay(title, html, btnText, onClick, btn2Text, onClick2) {
  $("overlay").querySelector(".panel").classList.remove("wide");
  $("ov-title").textContent = title;
  $("ov-text").innerHTML = html;
  const btn = $("ov-btn");
  btn.textContent = btnText;
  btn.onclick = onClick;
  const btn2 = $("ov-btn2");
  btn2.classList.toggle("hidden", !btn2Text);
  btn2.textContent = btn2Text || "";
  btn2.onclick = onClick2 || null;
  $("overlay").classList.remove("hidden");
}

function hideOverlay() { $("overlay").classList.add("hidden"); }

/* ---------- Utilidades ---------- */
function dishById(id) { return MENU.find((d) => d.id === id); }

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function floatText(targetEl, text, color) {
  const r = restaurantEl.getBoundingClientRect();
  const t = targetEl.getBoundingClientRect();
  const f = document.createElement("div");
  f.className = "float";
  f.textContent = text;
  f.style.color = color;
  f.style.left = Math.max(0, t.left - r.left + 10) + "px";
  f.style.top = Math.max(0, t.top - r.top + 10) + "px";
  restaurantEl.appendChild(f);
  setTimeout(() => f.remove(), 1000);
}

function shake(el) {
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

let audioCtx;
function beep(freq, dur, delay = 0) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "square";
    o.frequency.value = freq;
    g.gain.value = 0.04;
    o.connect(g).connect(audioCtx.destination);
    const t = audioCtx.currentTime + delay;
    o.start(t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.stop(t + dur + 0.02);
  } catch (e) { /* sem áudio */ }
}

$("trash").addEventListener("click", () => {
  if (!state || !state.running || state.paused || !state.hand.length) return;
  state.hand = [];
  beep(250, 0.1);
  renderHud();
});

$("pause").addEventListener("click", togglePause);
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (e.key === "p" || e.key === "P" || e.key === "Escape") togglePause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state && state.running && !state.paused) pause();
});

$("start-ranking").innerHTML = rankingHtml();
$("ov-btn").onclick = newGame;
