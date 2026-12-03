'use strict';

/* ---------- Utils ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const fromMin = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const ml = (v) => `${Math.round(v).toLocaleString('pt-BR')} ml`;
const liters = (v) => `${(v / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} L`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round50 = (v) => Math.round(v / 50) * 50;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const durLabel = (min) => {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}h${pad(m)}` : `${h}h`;
};

const ICON = {
  drop: '<svg viewBox="0 0 24 24"><path d="M12 2.5C9 7 5.5 10.5 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.5 15 7 12 2.5z" fill="currentColor"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  alert: '<svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  calc: '<svg viewBox="0 0 24 24"><path d="M12 2.5C9 7 5.5 10.5 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.5 15 7 12 2.5z" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M5 20V11M12 20V5M19 20v-6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
};

function cupSvg(size, max) {
  const f = clamp(size / max, 0.15, 1);
  const top = 6, bottom = 38, h = bottom - top;
  const y = bottom - h * f;
  return `<svg viewBox="0 0 30 40"><defs><clipPath id="c${size}"><path d="M4 4h22l-3 34H7z"/></clipPath></defs>
    <rect x="0" y="${y}" width="30" height="40" clip-path="url(#c${size})" fill-opacity="1" style="fill:#4fc3f7"/>
    <path d="M4 4h22l-3 34H7z" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

/* ---------- State ---------- */
const STORE = 'hidrata.v1';
const DEFAULTS = {
  profile: null,
  settings: { cups: [150, 250, 350, 500], customGoal: null, interval: 'auto', notify: false, sound: true, remindersSetup: false, hideInstall: false },
  logs: {},
  goals: {},
  lastNotified: null,
};
let state = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s) return { ...structuredClone(DEFAULTS), ...s, settings: { ...DEFAULTS.settings, ...s.settings } };
  } catch (_) { /* ignore */ }
  return structuredClone(DEFAULTS);
}
function save() { localStorage.setItem(STORE, JSON.stringify(state)); }

/* ---------- Hydration science ---------- */
const ACTIVITY = {
  sedentario: { label: 'Sedentário', desc: 'Pouco ou nenhum exercício', add: 0 },
  leve: { label: 'Leve', desc: 'Exercício 1–3x/semana', add: 350 },
  moderado: { label: 'Moderado', desc: 'Exercício 3–5x/semana', add: 500 },
  intenso: { label: 'Intenso', desc: 'Diário ou trabalho físico', add: 800 },
};
const CLIMATE = {
  ameno: { label: 'Ameno', add: 0 },
  quente: { label: 'Quente', add: 300 },
  muito: { label: 'Muito quente', add: 600 },
};
const CONDITION = {
  nenhuma: { label: 'Nenhuma', add: 0 },
  gestante: { label: 'Gestante', add: 300 },
  lactante: { label: 'Amamentando', add: 700 },
};
const perKg = (age) => (age <= 17 ? 40 : age <= 55 ? 35 : age <= 65 ? 30 : 25);

function calcGoal(p) {
  const k = perKg(p.age);
  const parts = [{ label: `${p.weight.toLocaleString('pt-BR')} kg × ${k} ml (idade ${p.age})`, ml: Math.round(p.weight * k) }];
  const a = ACTIVITY[p.activity]; if (a.add) parts.push({ label: `Atividade ${a.label.toLowerCase()}`, ml: a.add });
  const c = CLIMATE[p.climate]; if (c.add) parts.push({ label: `Clima ${c.label.toLowerCase()}`, ml: c.add });
  if (p.sex === 'f' && p.condition && CONDITION[p.condition].add) parts.push({ label: CONDITION[p.condition].label, ml: CONDITION[p.condition].add });
  const sum = parts.reduce((s, x) => s + x.ml, 0);
  return { total: round50(clamp(sum, 1500, 5000)), parts, sum };
}
const goalToday = () => state.settings.customGoal || calcGoal(state.profile).total;

function buildSchedule(goal = goalToday(), p = state.profile, interval = state.settings.interval) {
  const start = toMin(p.wake);
  let end = toMin(p.sleep) - 60;
  if (end <= start) end += 1440;
  const span = Math.max(60, end - start);
  let step;
  if (interval === 'auto') {
    const n = Math.max(4, Math.round(goal / 300));
    step = Math.max(30, Math.round(span / (n - 1) / 15) * 15);
  } else step = +interval;
  const times = [];
  for (let t = start; t <= start + span + 1; t += step) times.push(t);
  const n = times.length;
  const per = Math.floor(goal / n / 10) * 10;
  const extra = Math.round((goal - per * n) / 10);
  let cum = 0;
  return times.map((t, i) => {
    const amount = per + (i < extra ? 10 : 0);
    cum += amount;
    return { min: t, ml: amount, cum };
  });
}

function nowMin() {
  const d = new Date();
  let m = d.getHours() * 60 + d.getMinutes();
  const p = state.profile;
  if (p && toMin(p.sleep) < toMin(p.wake) && m < toMin(p.wake) - 60) m += 1440;
  return m;
}

const todayLogs = () => (state.logs[dayKey()] ||= []);
const totalOf = (k) => (state.logs[k] || []).reduce((s, x) => s + x.ml, 0);

/* ---------- Audio ---------- */
let audioCtx;
function playDrop() {
  if (!state.settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(1400, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(audioCtx.destination);
    o.start(t); o.stop(t + 0.3);
  } catch (_) { /* ignore */ }
}

/* ---------- Toast & celebration ---------- */
let toastTimer;
function toast(msg, action, onAction, ms = 3500) {
  const el = $('#toast');
  el.innerHTML = `<span>${msg}</span>${action ? `<button>${action}</button>` : ''}`;
  el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  if (action) el.querySelector('button').onclick = () => { el.hidden = true; onAction(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}

function celebrate() {
  const box = $('#bubbles');
  for (let i = 0; i < 36; i++) {
    const b = document.createElement('i');
    const s = 10 + Math.random() * 34;
    b.className = 'bubble';
    b.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;animation-duration:${2.2 + Math.random() * 2}s;animation-delay:${Math.random() * 0.6}s;--dx:${(Math.random() - 0.5) * 120}px`;
    box.appendChild(b);
    setTimeout(() => b.remove(), 5000);
  }
}

/* ---------- Actions ---------- */
function addWater(amount) {
  const goal = goalToday();
  const before = totalOf(dayKey());
  const entry = { t: Date.now(), ml: amount };
  todayLogs().push(entry);
  save();
  playDrop();
  render();
  const tank = $('#tank'); tank.classList.remove('pop'); void tank.offsetWidth; tank.classList.add('pop');
  const after = before + amount;
  if (before < goal && after >= goal) {
    celebrate();
    toast('Meta do dia batida! Seu corpo agradece.', 'Desfazer', () => removeEntry(entry.t), 5000);
  } else {
    toast(`+${ml(amount)} registrados`, 'Desfazer', () => removeEntry(entry.t));
  }
}

function removeEntry(t) {
  const k = dayKey();
  state.logs[k] = (state.logs[k] || []).filter((x) => x.t !== t);
  save();
  render();
}

/* ---------- Render: Hoje ---------- */
function greeting() {
  const h = new Date().getHours();
  const g = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const name = (state.profile.name || '').trim().split(' ')[0];
  return name ? `${g}, ${esc(name)}` : g;
}

function renderHome() {
  const goal = goalToday();
  const drank = totalOf(dayKey());
  const pct = Math.round((drank / goal) * 100);
  const dateStr = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#today-date').textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
  $('#greeting').innerHTML = greeting();
  $('#tank').style.setProperty('--level', `${clamp(pct, 0, 100) * 0.9 + (pct > 0 ? 6 : 0)}%`);
  $('#pct').textContent = `${pct}%`;
  $('#drank').textContent = ml(drank);
  $('#goal-of').textContent = `de ${ml(goal)}`;

  // Next card
  const slots = buildSchedule(goal);
  const now = nowMin();
  const expected = slots.filter((s) => s.min <= now).reduce((m, s) => s.cum, 0);
  const next = slots.find((s) => s.min > now);
  const diff = drank - expected;
  let badge, title, text, btn = '';
  if (drank >= goal) {
    badge = `<div class="badge ok">${ICON.check}</div>`;
    title = 'Meta batida!';
    text = `Você bebeu <b>${ml(drank)}</b> hoje. Continue bebendo quando sentir sede.`;
  } else if (diff < -100) {
    const catchUp = Math.min(500, round50(-diff) || 50);
    badge = `<div class="badge warn">${ICON.alert}</div>`;
    title = `${ml(-diff)} atrás do ritmo`;
    text = next ? `Beba um copo agora. Próximo lembrete às <b>${fromMin(next.min)}</b>.` : `Faltam <b>${ml(goal - drank)}</b> para a meta de hoje.`;
    btn = `<button class="btn small" data-add="${catchUp}">+${catchUp}</button>`;
  } else if (next) {
    const inMin = next.min - now;
    badge = `<div class="badge">${ICON.clock}</div>`;
    title = `Próximo às ${fromMin(next.min)}`;
    text = `Beba <b>${ml(next.ml)}</b> em ${durLabel(inMin)}. ${diff >= 0 ? 'Você está em dia.' : ''}`;
  } else {
    badge = `<div class="badge">${ICON.moon}</div>`;
    title = 'Agenda do dia encerrada';
    text = `Faltam <b>${ml(goal - drank)}</b> para a meta. Evite beber muito perto de dormir.`;
  }
  $('#next-card').innerHTML = `${badge}<div class="info"><strong>${title}</strong><p>${text}</p></div>${btn}`;

  // Quick add
  const cups = state.settings.cups;
  const max = Math.max(...cups);
  const names = ['Copo pequeno', 'Copo', 'Copo grande', 'Garrafa'];
  $('#quick-add').innerHTML = cups.map((c, i) => `<button class="cup" data-add="${c}" aria-label="Adicionar ${c} ml">${cupSvg(c, max)}<span>${c} ml</span><small>${names[i] || ''}</small></button>`).join('')
    + `<button class="cup" id="btn-custom" aria-label="Outra quantidade"><svg viewBox="0 0 30 40"><circle cx="15" cy="21" r="12" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="2"/><path d="M15 15v12M9 21h12" stroke="#1e88e5" stroke-width="2.6" stroke-linecap="round"/></svg><span>Outro</span><small>Escolher</small></button>`;

  // Setup reminders + install
  $('#setup-reminders').hidden = state.settings.remindersSetup || state.settings.notify;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  $('#install-hint').hidden = !isIOS || standalone || state.settings.hideInstall;

  // Log list
  const logs = [...todayLogs()].sort((a, b) => b.t - a.t);
  $('#today-log').innerHTML = logs.length
    ? logs.map((l) => `<div class="log-item"><div class="dot">${ICON.drop}</div><div class="grow"><strong>${ml(l.ml)}</strong><small>${new Date(l.t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small></div><button class="icon-btn" data-del="${l.t}" aria-label="Remover">${ICON.trash}</button></div>`).join('')
    : '<p class="empty">Nenhum registro ainda hoje. Que tal começar com um copo agora?</p>';
}

/* ---------- Render: Agenda ---------- */
function renderAgenda() {
  const goal = goalToday();
  const drank = totalOf(dayKey());
  const slots = buildSchedule(goal);
  const now = nowMin();
  const step = slots.length > 1 ? slots[1].min - slots[0].min : 0;
  $('#agenda-summary').innerHTML = `
    <div><strong>${slots.length}</strong><small>lembretes</small></div>
    <div><strong>${durLabel(step)}</strong><small>intervalo</small></div>
    <div><strong>${liters(goal)}</strong><small>meta</small></div>`;
  let nextMarked = false;
  $('#timeline').innerHTML = slots.map((s) => {
    let cls = 'pending', chip = 'Pendente';
    if (drank >= s.cum) { cls = 'done'; chip = 'Feito'; }
    else if (s.min <= now) { cls = 'late'; chip = 'Atrasado'; }
    else if (!nextMarked) { cls = 'next'; chip = `em ${durLabel(s.min - now)}`; nextMarked = true; }
    return `<button class="slot ${cls}" ${cls !== 'done' ? `data-add="${s.ml}"` : ''}><span class="time">${fromMin(s.min)}</span><span class="node"><i></i></span><span class="body"><strong>${ml(s.ml)}</strong><span class="chip">${chip}</span></span></button>`;
  }).join('');
  $('#toggle-notify').checked = !!state.settings.notify;
}

/* ---------- Render: Histórico ---------- */
function renderHistory() {
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const days = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const k = dayKey(d);
    const goal = state.goals[k] || goalToday();
    days.push({ d, k, total: totalOf(k), goal });
  }
  const week = days.slice(-7);
  const weekTotal = week.reduce((s, x) => s + x.total, 0);
  const tracked = days.filter((x) => x.total > 0);
  const avg = tracked.length ? Math.round(tracked.slice(-7).reduce((s, x) => s + x.total, 0) / Math.min(7, tracked.length)) : 0;
  const metWeek = week.filter((x) => x.total >= x.goal).length;

  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].total >= days[i].goal) streak++;
    else if (i === days.length - 1) continue;
    else break;
  }
  let best = 0, run = 0;
  const allKeys = Object.keys(state.logs).sort();
  if (allKeys.length) {
    const d = new Date(allKeys[0] + 'T12:00:00');
    while (d <= today) {
      const k = dayKey(d);
      run = totalOf(k) >= (state.goals[k] || goalToday()) ? run + 1 : 0;
      best = Math.max(best, run);
      d.setDate(d.getDate() + 1);
    }
  }

  $('#stats').innerHTML = `
    <div class="stat"><small>Sequência</small><strong>${streak} ${streak === 1 ? 'dia' : 'dias'}</strong><span>recorde: ${best}</span></div>
    <div class="stat"><small>Média diária</small><strong>${liters(avg)}</strong><span>dias com registro</span></div>
    <div class="stat"><small>Metas na semana</small><strong>${metWeek}/7</strong><span>dias</span></div>
    <div class="stat"><small>Hoje</small><strong>${Math.round((totalOf(dayKey()) / goalToday()) * 100)}%</strong><span>da meta</span></div>`;
  $('#week-total').textContent = `${liters(weekTotal)} no total`;

  const max = Math.max(...week.map((x) => Math.max(x.total, x.goal)));
  $('#bars').innerHTML = week.map((x, i) => {
    const h = (x.total / max) * 100, g = (x.goal / max) * 100;
    const wd = x.d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '').slice(0, 3);
    return `<div class="bar ${x.total >= x.goal ? 'met' : ''} ${i === 6 ? 'today' : ''}">
      <span class="val">${x.total ? (x.total / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : ''}</span>
      <div class="col"><div class="goal-mark" style="bottom:${g}%"></div><div class="fill" style="height:${h}%"></div></div>
      <small>${wd}</small></div>`;
  }).join('');

  // Heat map aligned to weekday columns (Sun..Sat)
  const first = days[0].d.getDay();
  const pre = Array.from({ length: first }, () => '<div class="cell future"></div>');
  const cells = days.map((x, i) => {
    const p = clamp(x.total / x.goal, 0, 1);
    const cls = [p >= 1 ? 'full' : '', p >= 0.6 && p < 1 ? 'hot' : '', i === days.length - 1 ? 'today' : ''].join(' ');
    return `<div class="cell ${cls}" style="--p:${p.toFixed(2)}" title="${x.k}: ${ml(x.total)}">${x.d.getDate()}</div>`;
  });
  $('#heat').innerHTML = pre.concat(cells).join('');
}

/* ---------- Profile form (shared) ---------- */
function seg(field, options, value) {
  return `<div class="seg" data-field="${field}">${Object.entries(options).map(([v, o]) => `<button type="button" data-value="${v}" class="${v === value ? 'active' : ''}">${o.label ?? o}</button>`).join('')}</div>`;
}
function optionCards(field, options, value) {
  return `<div class="options seg-like" data-field="${field}">${Object.entries(options).map(([v, o]) => `<button type="button" data-value="${v}" class="${v === value ? 'active' : ''}"><strong>${o.label}</strong><small>${o.desc}</small></button>`).join('')}</div>`;
}
const FIELDS = {
  name: (p) => `<div class="field"><label for="f-name">Seu nome</label><input id="f-name" data-field="name" type="text" placeholder="Como quer ser chamado?" value="${esc(p.name)}" maxlength="30"></div>`,
  body: (p) => `<div class="grid2">
      <div class="field"><label for="f-weight">Peso</label><div class="with-unit"><input id="f-weight" data-field="weight" type="number" inputmode="decimal" min="30" max="250" step="0.5" value="${p.weight ?? ''}" placeholder="70"><em>kg</em></div></div>
      <div class="field"><label for="f-age">Idade</label><div class="with-unit"><input id="f-age" data-field="age" type="number" inputmode="numeric" min="10" max="110" value="${p.age ?? ''}" placeholder="30"><em>anos</em></div></div>
    </div>`,
  sex: (p) => `<div class="field"><span class="field-label">Sexo</span>${seg('sex', { m: 'Masculino', f: 'Feminino' }, p.sex)}</div>
    <div class="field" data-show-if="sex=f"><span class="field-label">Condição especial</span>${seg('condition', CONDITION, p.condition || 'nenhuma')}</div>`,
  activity: (p) => `<div class="field"><span class="field-label">Nível de atividade física</span>${optionCards('activity', ACTIVITY, p.activity)}</div>`,
  climate: (p) => `<div class="field"><span class="field-label">Clima onde você vive</span>${seg('climate', CLIMATE, p.climate)}</div>`,
  times: (p) => `<div class="grid2">
      <div class="field"><label for="f-wake">Acordo às</label><input id="f-wake" data-field="wake" type="time" value="${p.wake}"></div>
      <div class="field"><label for="f-sleep">Durmo às</label><input id="f-sleep" data-field="sleep" type="time" value="${p.sleep}"></div>
    </div>`,
};

function bindForm(root, onChange) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-field] > button');
    if (!b) return;
    $$('button', b.parentElement).forEach((x) => x.classList.toggle('active', x === b));
    syncShowIf(root);
    onChange();
  });
  root.addEventListener('input', onChange);
  root.addEventListener('change', onChange);
  syncShowIf(root);
}
function syncShowIf(root) {
  const p = readForm(root);
  $$('[data-show-if]', root).forEach((el) => {
    const [k, v] = el.dataset.showIf.split('=');
    el.hidden = p[k] !== v;
  });
}
function readForm(root, base = {}) {
  const p = { ...base };
  $$('[data-field]', root).forEach((el) => {
    const f = el.dataset.field;
    if (el.tagName === 'DIV') { const a = $('.active', el); if (a) p[f] = a.dataset.value; }
    else if (el.type === 'number') { const v = parseFloat(String(el.value).replace(',', '.')); p[f] = Number.isFinite(v) ? v : null; }
    else p[f] = el.value;
  });
  return p;
}
const validProfile = (p) => p.weight >= 30 && p.weight <= 250 && p.age >= 10 && p.age <= 110 && p.sex && p.activity && p.climate && p.wake && p.sleep;

/* ---------- Settings ---------- */
function renderGoalBreakdown() {
  const g = calcGoal(state.profile);
  const custom = state.settings.customGoal;
  $('#goal-breakdown').innerHTML = `
    <small>${custom ? 'Meta personalizada' : 'Sua meta diária'}</small>
    <div class="big">${liters(goalToday())}</div>
    <ul>${g.parts.map((x) => `<li><span>${x.label}</span><span>+${ml(x.ml)}</span></li>`).join('')}
    <li><span>Recomendado para você</span><span>${ml(g.total)}</span></li></ul>`;
}

function renderSettings() {
  const p = state.profile;
  const form = $('#settings-form');
  form.innerHTML = FIELDS.name(p) + FIELDS.body(p) + FIELDS.sex(p) + FIELDS.activity(p) + FIELDS.climate(p) + FIELDS.times(p);
  syncShowIf(form);
  renderGoalBreakdown();
  $('#toggle-custom').checked = !!state.settings.customGoal;
  $('#custom-goal-field').hidden = !state.settings.customGoal;
  $('#custom-goal').value = state.settings.customGoal || calcGoal(p).total;
  $('#interval').value = state.settings.interval;
  $('#toggle-sound').checked = state.settings.sound;
  $('#cups-edit').innerHTML = state.settings.cups.map((c, i) => `<input type="number" inputmode="numeric" min="30" max="2000" step="10" value="${c}" data-cup="${i}" aria-label="Copo ${i + 1}">`).join('');
}

function setupSettings() {
  const form = $('#settings-form');
  bindForm(form, () => {
    const p = readForm(form, state.profile);
    if (!validProfile(p)) return;
    state.profile = p;
    save();
    renderGoalBreakdown();
    render();
  });
  $('#toggle-custom').addEventListener('change', (e) => {
    state.settings.customGoal = e.target.checked ? round50(+$('#custom-goal').value || calcGoal(state.profile).total) : null;
    $('#custom-goal-field').hidden = !e.target.checked;
    save(); renderGoalBreakdown(); render();
  });
  $('#custom-goal').addEventListener('change', (e) => {
    const v = round50(clamp(+e.target.value || 0, 500, 8000));
    e.target.value = v;
    state.settings.customGoal = v;
    save(); renderGoalBreakdown(); render();
  });
  $('#interval').addEventListener('change', (e) => { state.settings.interval = e.target.value; save(); render(); });
  $('#toggle-sound').addEventListener('change', (e) => { state.settings.sound = e.target.checked; save(); if (e.target.checked) playDrop(); });
  $('#cups-edit').addEventListener('change', (e) => {
    const i = +e.target.dataset.cup;
    const v = Math.round(clamp(+e.target.value || 0, 30, 2000) / 10) * 10;
    e.target.value = v;
    state.settings.cups[i] = v;
    state.settings.cups.sort((a, b) => a - b);
    save(); renderSettings(); render();
  });
  $('#btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const file = new File([blob], `hidrata-backup-${dayKey()}.json`, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Backup Hidrata' }).catch(() => {});
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); }
  });
  $('#input-import').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.profile || !data.logs) throw new Error('inválido');
      state = { ...structuredClone(DEFAULTS), ...data, settings: { ...DEFAULTS.settings, ...data.settings } };
      save(); renderSettings(); render(); toast('Dados importados com sucesso');
    } catch (_) { toast('Arquivo inválido'); }
    e.target.value = '';
  });
  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('Apagar todos os seus dados e recomeçar?')) return;
    localStorage.removeItem(STORE);
    state = structuredClone(DEFAULTS);
    $('#app').hidden = true;
    startOnboarding();
  });
}

/* ---------- Reminders ---------- */
function buildICS() {
  const slots = buildSchedule();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const base = new Date(); base.setHours(0, 0, 0, 0);
  const local = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hidrata//Lembretes de agua//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Hidrata'];
  slots.forEach((s) => {
    const d = new Date(base.getTime() + s.min * 60000);
    lines.push(
      'BEGIN:VEVENT',
      `UID:hidrata-${fromMin(s.min).replace(':', '')}-${stamp}@hidrata`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${local(d)}`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:💧 Beber água · ${s.ml} ml`,
      `DESCRIPTION:Hora de beber ${s.ml} ml de água. Abra o Hidrata e registre seu copo.`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:Beber ${s.ml} ml de água`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT'
    );
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function markRemindersSetup() { state.settings.remindersSetup = true; save(); render(); }

function addToCalendar() {
  const ics = buildICS();
  markRemindersSetup();
  // On iOS Safari a text/calendar data URL opens the native "Adicionar todos" screen.
  window.location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
}

async function shareICS() {
  const file = new File([buildICS()], 'hidrata-lembretes.ics', { type: 'text/calendar' });
  markRemindersSetup();
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Lembretes Hidrata' }); } catch (_) { /* cancelled */ }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  }
}

async function toggleNotify(on) {
  if (on) {
    if (!('Notification' in window)) {
      toast('No iPhone, os avisos só funcionam com o app instalado na Tela de Início.', null, null, 5000);
      $('#toggle-notify').checked = false; return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      toast('Permissão negada. Ative em Ajustes do iPhone › Notificações › Hidrata.', null, null, 5000);
      $('#toggle-notify').checked = false; return;
    }
    state.settings.notify = true;
    save(); render();
    notify('Avisos ativados', 'Vamos te lembrar nas horas certas.');
  } else {
    state.settings.notify = false; save(); render();
  }
}

async function notify(title, body) {
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg) return reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'hidrata', renotify: true });
    new Notification(title, { body, icon: 'icons/icon-192.png' });
  } catch (_) { /* ignore */ }
}

function checkReminder() {
  if (!state.profile) return;
  const goal = goalToday();
  const drank = totalOf(dayKey());
  const now = nowMin();
  const due = buildSchedule(goal).filter((s) => s.min <= now && now - s.min <= 20).pop();
  if (!due) return;
  const key = `${dayKey()}-${due.min}`;
  if (state.lastNotified === key || drank >= due.cum) return;
  state.lastNotified = key; save();
  const amount = Math.min(due.ml + Math.max(0, due.cum - due.ml - drank), 500);
  const amt = round50(amount) || due.ml;
  if (state.settings.notify && document.visibilityState !== 'visible') notify('Hora de beber água', `Beba ${amt} ml agora para manter o ritmo.`);
  if (document.visibilityState === 'visible') toast(`Hora de beber água! ${amt} ml`, `Bebi ${amt} ml`, () => addWater(amt), 15000);
}

/* ---------- Onboarding ---------- */
let obStep = 0;
let obProfile = {};
let obBound = false;
function startOnboarding() {
  obStep = 0;
  obProfile = { name: '', weight: null, age: null, sex: null, condition: 'nenhuma', activity: 'leve', climate: 'quente', wake: '07:00', sleep: '23:00' };
  const ob = $('#onboarding');
  ob.hidden = false;
  const feats = [
    [ICON.calc, 'Meta calculada pelo seu peso, idade, atividade e clima'],
    [ICON.clock, 'Horários distribuídos ao longo do seu dia'],
    [ICON.bell, 'Lembretes no iPhone, mesmo com o app fechado'],
    [ICON.chart, 'Histórico, sequência de dias e progresso'],
  ];
  $('#ob-steps').innerHTML = `
    <div class="ob-step" data-step="0"><div class="ob-hero">
      <img src="icons/icon-512.png" alt="">
      <h2>Hidrata</h2>
      <p style="color:var(--muted);font-size:17px;line-height:1.45">Beba a quantidade de água que seu corpo precisa, nas horas certas.</p>
      <div class="ob-feats">${feats.map(([i, t]) => `<div><b>${i}</b>${t}</div>`).join('')}</div>
    </div></div>
    <div class="ob-step" data-step="1">
      <h2>Sobre você</h2><p>Usamos esses dados apenas para calcular sua meta. Tudo fica salvo somente no seu iPhone.</p>
      ${FIELDS.name(obProfile)}${FIELDS.body(obProfile)}${FIELDS.sex(obProfile)}
    </div>
    <div class="ob-step" data-step="2">
      <h2>Sua rotina</h2><p>Atividade e calor aumentam a perda de líquidos pelo suor.</p>
      ${FIELDS.activity(obProfile)}${FIELDS.climate(obProfile)}${FIELDS.times(obProfile)}
    </div>
    <div class="ob-step ob-result" data-step="3" id="ob-result"></div>`;
  if (!obBound) {
    obBound = true;
    bindForm($('#ob-steps'), () => { obProfile = readForm($('#ob-steps'), obProfile); updateObButtons(); });
  } else syncShowIf($('#ob-steps'));
  showObStep();
}

function updateObButtons() {
  const next = $('#ob-next');
  let ok = true;
  if (obStep === 1) ok = obProfile.weight >= 30 && obProfile.weight <= 250 && obProfile.age >= 10 && obProfile.age <= 110 && !!obProfile.sex;
  next.disabled = !ok;
  next.style.opacity = ok ? 1 : 0.45;
  next.textContent = obStep === 0 ? 'Começar' : obStep === 3 ? 'Ir para o app' : obStep === 2 ? 'Calcular minha meta' : 'Continuar';
  $('#ob-back').style.visibility = obStep === 0 ? 'hidden' : 'visible';
}

function showObStep() {
  $$('.ob-step').forEach((s) => s.classList.toggle('active', +s.dataset.step === obStep));
  $('#ob-bar').style.width = `${(obStep / 3) * 100}%`;
  if (obStep === 3) {
    const g = calcGoal(obProfile);
    const slots = buildSchedule(g.total, obProfile, 'auto');
    $('#ob-result').innerHTML = `
      <p style="color:var(--muted);font-weight:700;text-transform:uppercase;font-size:13px;letter-spacing:.06em;margin-top:4vh">Sua meta diária</p>
      <div class="big">${liters(g.total)}</div>
      <p style="color:var(--muted)">${g.parts.map((x) => `${x.label}: ${ml(x.ml)}`).join(' · ')}</p>
      <div class="card" style="text-align:left;margin-top:8px">
        <div class="card-head"><strong>${slots.length} lembretes por dia</strong><small>≈ ${ml(slots[0].ml)} cada</small></div>
        <div class="mini-slots">${slots.map((s) => `<span>${fromMin(s.min)}</span>`).join('')}</div>
      </div>
      <p style="color:var(--muted);font-size:13px">Você pode ajustar tudo depois em Ajustes.</p>`;
  }
  updateObButtons();
  $('#ob-steps').scrollTop = 0;
}

function obNext() {
  if ($('#ob-next').disabled) return;
  obProfile = readForm($('#ob-steps'), obProfile);
  if (obStep < 3) { obStep++; showObStep(); return; }
  state.profile = obProfile;
  state.settings.interval = 'auto';
  save();
  $('#onboarding').hidden = true;
  boot();
}

/* ---------- Navigation & boot ---------- */
function go(tab) {
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${tab}`));
  if (tab === 'ajustes') renderSettings();
  window.scrollTo({ top: 0 });
}

function render() {
  if (!state.profile) return;
  const k = dayKey();
  const g = goalToday();
  if (state.goals[k] !== g) { state.goals[k] = g; save(); }
  renderHome();
  renderAgenda();
  renderHistory();
}

let booted = false;
function boot() {
  $('#app').hidden = false;
  render();
  if (booted) return;
  booted = true;
  setupSettings();
}

function openSheet() {
  const sheet = $('#sheet');
  const range = $('#sheet-range');
  const upd = () => {
    $('#sheet-value').textContent = range.value;
    range.style.setProperty('--fill', `${((range.value - range.min) / (range.max - range.min)) * 100}%`);
  };
  $('#sheet-chips').innerHTML = [100, 200, 300, 400, 600, 750, 1000].map((v) => `<button data-v="${v}">${v} ml</button>`).join('');
  upd();
  range.oninput = upd;
  $('#toast').hidden = true;
  sheet.hidden = false;
}

document.addEventListener('click', (e) => {
  const add = e.target.closest('[data-add]');
  if (add) { addWater(+add.dataset.add); return; }
  const del = e.target.closest('[data-del]');
  if (del) {
    const t = +del.dataset.del;
    const entry = todayLogs().find((x) => x.t === t);
    removeEntry(t);
    if (entry) toast(`${ml(entry.ml)} removidos`, 'Desfazer', () => { todayLogs().push(entry); save(); render(); });
    return;
  }
  const tab = e.target.closest('[data-tab]');
  if (tab) { go(tab.dataset.tab); return; }
  const gotoBtn = e.target.closest('[data-goto]');
  if (gotoBtn) { go(gotoBtn.dataset.goto); return; }
  if (e.target.closest('#btn-custom')) { openSheet(); return; }
  const chip = e.target.closest('#sheet-chips button');
  if (chip) { $('#sheet-range').value = chip.dataset.v; $('#sheet-range').oninput(); return; }
  if (e.target.id === 'sheet' || e.target.closest('#sheet-cancel')) { $('#sheet').hidden = true; return; }
  if (e.target.closest('#sheet-ok')) { $('#sheet').hidden = true; addWater(+$('#sheet-range').value); }
});

$('#ob-next').addEventListener('click', obNext);
$('#ob-back').addEventListener('click', () => { if (obStep > 0) { obStep--; showObStep(); } });
$('#btn-ics').addEventListener('click', addToCalendar);
$('#btn-ics-share').addEventListener('click', shareICS);
$('#toggle-notify').addEventListener('change', (e) => toggleNotify(e.target.checked));
$('#install-close').addEventListener('click', () => { state.settings.hideInstall = true; save(); render(); });

let lastDay = dayKey();
function tick() {
  if (!state.profile) return;
  if (dayKey() !== lastDay) lastDay = dayKey();
  render();
  checkReminder();
}
setInterval(tick, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

if (state.profile) boot();
else startOnboarding();
