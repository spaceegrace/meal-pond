/* Meal Pond 🥗🐢: a meal-plan-first carb and exercise log.
   Everything lives in localStorage under MealPond_V1. No build step. */
(function () {
  'use strict';

  const KEY = 'MealPond_V1';
  const SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
  const SLOT_EMOJI = { Breakfast: '🌅', Lunch: '☀️', Dinner: '🌙', Snack: '🍓' };
  const ACTIVITIES = [
    ['walk', '🚶 Walk'], ['run', '🏃 Run'], ['cycle', '🚴 Cycling'], ['strength', '🏋️ Strength'],
    ['yoga', '🧘 Yoga'], ['swim', '🏊 Swim'], ['dance', '💃 Dance'], ['sports', '⚽ Sports'],
    ['hike', '🥾 Hike'], ['other', '✨ Other']
  ];
  const INTENSITY = { light: '🌿 light', moderate: '🌼 moderate', vigorous: '🔥 vigorous' };
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Rough starting estimates; the user is told to edit them to match their own portions.
  const STARTERS = [
    ['🥣', 'Overnight oats with berries', 'Breakfast', 55, 'Rolled oats\nMilk\nChia seeds\nBlueberries'],
    ['🍳', 'Veggie egg scramble + toast', 'Breakfast', 25, 'Eggs\nSpinach\nBell pepper\nWhole-grain bread'],
    ['🥞', 'Banana pancakes', 'Breakfast', 60, 'Pancake mix\nBananas\nEggs\nMilk'],
    ['🍓', 'Greek yogurt parfait', 'Breakfast', 40, 'Greek yogurt\nGranola\nStrawberries\nHoney'],
    ['🥑', 'Avocado toast with egg', 'Breakfast', 30, 'Whole-grain bread\nAvocados\nEggs'],
    ['🥗', 'Chicken quinoa bowl', 'Lunch', 50, 'Chicken breast\nQuinoa\nCucumber\nCherry tomatoes\nFeta'],
    ['🌯', 'Turkey & hummus wrap', 'Lunch', 45, 'Tortilla wraps\nTurkey slices\nHummus\nLettuce'],
    ['🍲', 'Lentil soup with bread', 'Lunch', 55, 'Red lentils\nCarrots\nOnion\nVegetable stock\nCrusty bread'],
    ['🥪', 'Tuna sandwich + apple', 'Lunch', 55, 'Whole-grain bread\nCanned tuna\nMayo\nApples'],
    ['🍱', 'Leftovers bowl', 'Lunch', 45, ''],
    ['🍝', 'Pasta with turkey meatballs', 'Dinner', 75, 'Pasta\nGround turkey\nMarinara sauce\nParmesan'],
    ['🐟', 'Salmon, rice & broccoli', 'Dinner', 50, 'Salmon fillets\nBrown rice\nBroccoli\nLemons'],
    ['🌮', 'Black bean tacos', 'Dinner', 60, 'Tortillas\nBlack beans\nSalsa\nAvocados\nCheese'],
    ['🍛', 'Chickpea curry with rice', 'Dinner', 70, 'Chickpeas\nCoconut milk\nCurry paste\nBasmati rice\nSpinach'],
    ['🥘', 'Sheet-pan chicken & potatoes', 'Dinner', 45, 'Chicken thighs\nPotatoes\nGreen beans\nOlive oil'],
    ['🍜', 'Tofu stir-fry with noodles', 'Dinner', 65, 'Tofu\nNoodles\nStir-fry vegetables\nSoy sauce'],
    ['🍎', 'Apple & peanut butter', 'Snack', 25, 'Apples\nPeanut butter'],
    ['🥕', 'Hummus & veggie sticks', 'Snack', 15, 'Hummus\nCarrots\nCucumber'],
    ['🍌', 'Banana', 'Snack', 27, 'Bananas'],
    ['🧀', 'Cheese & crackers', 'Snack', 20, 'Cheese\nCrackers'],
    ['🥜', 'Trail mix', 'Snack', 20, 'Trail mix'],
    ['🍫', 'Dark chocolate square', 'Snack', 10, 'Dark chocolate']
  ];

  const QUOTES = [
    '🐢 Every journey starts with one little step.',
    '🥗 A plan is just a kind note to future you.',
    '🌿 Fuel the turtle, then go explore.',
    '🚶 A short walk still counts. Slow and steady!',
    '🍓 Progress, not perfection, little turtle.',
    '🪷 Plan your plates, then enjoy them.',
    '🌱 Small steps every day add up.',
    '💧 Sip some water, stretch those legs.',
    '🍽️ Listen to your tummy; it knows the pond.',
    '🐢 Off-plan days are part of the plan.',
    '🌼 Movement is a celebration, not a punishment.',
    '🥕 Crunchy snacks, happy shell.'
  ];

  // ---------- helpers ----------
  const $ = (s, root) => (root || document).querySelector(s);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const todayKey = () => keyOf(new Date());
  const round = n => Math.round(n);
  const sum = arr => arr.reduce((a, b) => a + b, 0);
  const shortDate = k => parseKey(k).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const longDate = k => parseKey(k).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  // ---------- state ----------
  function defaults() {
    return {
      version: 1,
      settings: { carbTarget: 200, moveGoal: 30, weekStart: 1, split: { Breakfast: 25, Lunch: 30, Dinner: 30, Snack: 15 }, planSlots: ['Dinner'], darkMode: null },
      // Fixed ids, so two fresh devices' starter meals line up when they sync.
      library: STARTERS.map(([emoji, name, slot, carbs, ing], i) => ({
        id: 'starter-' + (i + 1), emoji, name, slot, carbs, ingredients: ing ? ing.split('\n') : [], notes: ''
      })),
      days: {},
      templates: {},
      grocery: {}
    };
  }
  function normalize(s) {
    if (!s || typeof s !== 'object' || !s.settings) return defaults();
    s = Object.assign(defaults(), s);
    s.settings = Object.assign(defaults().settings, s.settings);
    delete s.lastQuote; // kept on this device only (see showQuote), so it isn't synced
    migrateStarterIds(s);
    return s;
  }
  // Early versions gave starter meals random ids. Give them their fixed "starter-N" ids
  // (and update plans that point to them), so two devices don't end up with two copies.
  function migrateStarterIds(s) {
    const remap = {};
    STARTERS.forEach(([, name], i) => {
      const id = 'starter-' + (i + 1);
      if (s.library.some(m => m.id === id)) return;
      const m = s.library.find(x => x.name === name && !String(x.id).startsWith('starter-'));
      if (m) { remap[m.id] = id; m.id = id; }
    });
    if (!Object.keys(remap).length) return;
    const fix = it => { if (it && remap[it.mealId]) it.mealId = remap[it.mealId]; };
    Object.values(s.days || {}).forEach(d => (d.items || []).forEach(fix));
    Object.values(s.templates || {}).forEach(week => (week || []).forEach(day => (day || []).forEach(fix)));
  }
  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return defaults(); }
  }
  let state = load();
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('⚠️ Could not save (storage full?)'); return; }
    document.dispatchEvent(new Event('meal:saved')); // tells cloud sync something changed
  };
  // True once this data holds anything beyond a fresh install (used by cloud sync's first sync).
  function hasOwnData(s) {
    if (!s || typeof s !== 'object') return false;
    const d = defaults();
    const days = Object.values(s.days || {}).some(x => x && ((x.items || []).length || (x.exercise || []).length));
    const settings = Object.assign({}, s.settings, { darkMode: null });
    return days || Object.keys(s.templates || {}).length > 0 ||
      Object.values(s.grocery || {}).some(g => g && (g.extras || []).length) ||
      JSON.stringify(s.library) !== JSON.stringify(d.library) ||
      JSON.stringify(settings) !== JSON.stringify(d.settings);
  }

  const getDay = k => (state.days[k] = state.days[k] || { items: [], exercise: [] });
  // Your carbs for an item: your own portion (set on Today) if you changed it, else the plan's.
  const myCarbs = i => (i.portion != null ? i.portion : i.carbs);
  const peekDay = k => state.days[k] || { items: [], exercise: [] };
  const mealById = id => state.library.find(m => m.id === id);
  const weekStartOf = k => { const d = parseKey(k); const diff = (d.getDay() - state.settings.weekStart + 7) % 7; d.setDate(d.getDate() - diff); return keyOf(d); };
  const weekDays = wk => Array.from({ length: 7 }, (_, i) => addDays(wk, i));

  const dayStats = k => {
    const day = peekDay(k);
    return {
      planned: sum(day.items.filter(i => i.planned).map(i => i.carbs)),
      eaten: sum(day.items.filter(i => i.eaten).map(myCarbs)),
      move: sum(day.exercise.map(e => e.minutes)),
      logged: day.items.some(i => i.eaten) || day.exercise.length > 0
    };
  };

  // ---------- Shared plan (see cloud.js) ----------
  // Shared between partners: the meal library, planned meals, saved weekly plans and groceries.
  // Personal: what you ate (ticks), your portions, unplanned food, exercise and settings.
  const PLAN_FIELDS = ['id', 'slot', 'mealId', 'emoji', 'name', 'carbs'];
  function sharedPart(raw) {
    const s = normalize(JSON.parse(JSON.stringify(raw || null)));
    const plan = {};
    Object.keys(s.days).forEach(k => {
      const items = (s.days[k].items || []).filter(i => i.planned)
        .map(i => Object.fromEntries(PLAN_FIELDS.map(f => [f, f === 'mealId' ? (i.mealId || null) : i[f]])));
      if (items.length) plan[k] = items;
    });
    return { library: s.library, templates: s.templates, grocery: s.grocery, plan };
  }
  // Puts a shared part into saved data, keeping this person's ticks and portions.
  function applyShared(raw, part) {
    const s = normalize(JSON.parse(JSON.stringify(raw || null)));
    s.library = part.library || [];
    s.templates = part.templates || {};
    s.grocery = part.grocery || {};
    const plan = part.plan || {};
    const keys = new Set([...Object.keys(plan), ...Object.keys(s.days).filter(k => (s.days[k].items || []).some(i => i.planned))]);
    keys.forEach(k => {
      const day = s.days[k] || (s.days[k] = { items: [], exercise: [] });
      day.items = day.items || []; day.exercise = day.exercise || [];
      const mine = new Map(day.items.filter(i => i.planned).map(i => [i.id, i]));
      const planned = (plan[k] || []).map(p => {
        const m = mine.get(p.id);
        const it = Object.assign({}, p, { planned: true, eaten: !!(m && m.eaten) });
        if (m && m.portion != null) it.portion = m.portion;
        return it;
      });
      day.items = planned.concat(day.items.filter(i => !i.planned));
    });
    return s;
  }
  function hasOwnShared(part) {
    if (!part) return false;
    return Object.keys(part.plan || {}).length > 0 || Object.keys(part.templates || {}).length > 0 ||
      Object.values(part.grocery || {}).some(g => g && (g.extras || []).length) ||
      JSON.stringify(part.library) !== JSON.stringify(defaults().library);
  }

  // Which meals the Plan tab plans (Settings → Meals to plan). Today still logs every meal.
  const planSlots = () => {
    const chosen = SLOTS.filter(s => (state.settings.planSlots || []).includes(s));
    return chosen.length ? chosen : ['Dinner'];
  };
  // Carbs a day's plan aims for: the planned meals' share of the daily target.
  const planTarget = () => {
    const split = state.settings.split, total = sum(SLOTS.map(s => +split[s] || 0)) || 100;
    return round(state.settings.carbTarget * sum(planSlots().map(s => +split[s] || 0)) / total);
  };
  // "dinner" / "dinners" when only one meal is planned, else "meal" / "meals".
  const planWord = plural => {
    const ps = planSlots();
    const w = ps.length === 1 ? ps[0].toLowerCase() : 'meal';
    return plural ? w + 's' : w;
  };
  const plannedCarbs = k => sum(peekDay(k).items.filter(i => i.planned && planSlots().includes(i.slot)).map(i => i.carbs));

  // ---------- UI state ----------
  let currentDay = todayKey();
  let planWeek = weekStartOf(currentDay);
  let groceryWeek = planWeek;
  let trendRange = 7;
  let chart = null;
  let dialogCtx = null; // { day, slot, mode: 'today' | 'plan' }

  // ---------- toasts & quotes ----------
  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    $('#toastArea').appendChild(el);
    setTimeout(() => { el.classList.add('leaving'); setTimeout(() => el.remove(), 500); }, 2600);
  }
  function showQuote() {
    const QKEY = 'MealPond_lastQuote';
    let i = Math.floor(Math.random() * QUOTES.length);
    if (String(i) === localStorage.getItem(QKEY)) i = (i + 1) % QUOTES.length;
    localStorage.setItem(QKEY, String(i));
    $('#motivationText').textContent = QUOTES[i];
    $('#bannerClose').onclick = () => { $('#motivationBar').hidden = true; };
  }

  // ---------- dark mode ----------
  function applyDark() {
    let dark = state.settings.darkMode;
    if (dark == null) { // until you choose, follow the phone or computer's own setting
      dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    document.body.classList.toggle('dark-mode', dark);
    $('#darkModeToggle').checked = dark;
  }
  function initDark() {
    applyDark();
    const t = $('#darkModeToggle');
    t.addEventListener('change', () => {
      state.settings.darkMode = t.checked; save();
      document.body.classList.toggle('dark-mode', t.checked);
      if (!$('#panel-trends').hidden) renderTrends();
    });
  }

  // ---------- tabs ----------
  function initTabs() {
    const tabs = [...document.querySelectorAll('.tab')];
    const select = tab => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
        $('#' + t.getAttribute('aria-controls')).hidden = !on;
      });
      renderTab(tab.dataset.tab);
      window.scrollTo({ top: 0 });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); select(n); }
      });
    });
  }
  function renderTab(name) {
    ({ today: renderToday, plan: renderPlan, meals: renderLibrary, grocery: renderGrocery, trends: renderTrends, settings: renderSettings })[name]();
  }
  const visibleTab = () => $('.tab[aria-selected="true"]').dataset.tab;
  const refresh = () => { save(); renderTab(visibleTab()); };

  // ================= TODAY =================
  function initToday() {
    $('#dayInput').addEventListener('change', e => { if (e.target.value) { currentDay = e.target.value; renderToday(); } });
    $('#dayPrev').onclick = () => { currentDay = addDays(currentDay, -1); renderToday(); };
    $('#dayNext').onclick = () => { currentDay = addDays(currentDay, 1); renderToday(); };
    $('#dayNow').onclick = () => { currentDay = todayKey(); renderToday(); };
    $('#exType').innerHTML = ACTIVITIES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
    $('#exerciseForm').addEventListener('submit', e => {
      e.preventDefault();
      const minutes = parseInt($('#exMinutes').value, 10);
      if (!(minutes > 0)) return;
      getDay(currentDay).exercise.push({ id: uid(), type: $('#exType').value, minutes, intensity: $('#exIntensity').value });
      $('#exMinutes').value = '';
      const before = dayStats(currentDay).move - minutes;
      refresh();
      if (before < state.settings.moveGoal && before + minutes >= state.settings.moveGoal) toast('🎉 Movement goal reached! Slow and steady wins!');
      else toast(`🐢 ${minutes} min logged`);
    });
  }

  function renderToday() {
    const k = currentDay, t = todayKey();
    $('#dayInput').value = k;
    $('#dayTitle').textContent = k === t ? 'Today' : k === addDays(t, -1) ? 'Yesterday' : k === addDays(t, 1) ? 'Tomorrow' : shortDate(k);
    $('#todayLabel').textContent = longDate(t);
    $('#dayNow').hidden = k === t;

    const s = dayStats(k), target = state.settings.carbTarget, goal = state.settings.moveGoal;
    const fill = $('#carbFill');
    fill.style.width = Math.min(100, s.eaten / target * 100) + '%';
    fill.classList.toggle('over', s.eaten > target * 1.15);
    $('#carbLabel').textContent = `${round(s.eaten)} / ${target} g`;
    const mark = $('#carbPlanMark');
    mark.hidden = !s.planned;
    mark.style.left = Math.min(100, s.planned / target * 100) + '%';
    $('#carbNote').textContent = s.planned
      ? `Planned ${round(s.planned)} g (the dark tick). ${s.eaten >= s.planned ? 'Plan complete 🌿' : round(s.planned - s.eaten) + ' g of planned meals still to go.'}`
      : 'Nothing planned for this day yet. Add meals below or on the Plan tab.';
    $('#moveFill').style.width = Math.min(100, s.move / goal * 100) + '%';
    $('#moveLabel').textContent = `${s.move} / ${goal} min`;

    const day = peekDay(k);
    $('#todayMeals').innerHTML = SLOTS.map(slot => {
      const items = day.items.filter(i => i.slot === slot);
      const eaten = sum(items.filter(i => i.eaten).map(myCarbs));
      return `<div class="slot">
        <div class="slot-head"><h3>${SLOT_EMOJI[slot]} ${slot}</h3><span class="slot-total">${items.length ? round(eaten) + ' g eaten' : ''}</span></div>
        <ul class="item-list">${items.map(i => `
          <li class="${i.eaten ? 'eaten' : ''}" data-id="${i.id}">
            <input type="checkbox" ${i.eaten ? 'checked' : ''} aria-label="Ate ${esc(i.name)}" data-act="eat">
            <span class="meal-emoji">${esc(i.emoji || '🍽️')}</span>
            <span class="item-name">${esc(i.name)}</span>
            <button class="carb-btn" type="button" data-act="carbs" data-where="today" aria-label="Carbs for ${esc(i.name)}, tap to change">${round(myCarbs(i))} g</button>
            <button class="btn-x" type="button" data-act="del" aria-label="Remove ${esc(i.name)}">×</button>
          </li>`).join('')}
        </ul>
        <button class="add-chip add-slot-btn" type="button" data-slot="${slot}">+ Add to ${slot}</button>
      </div>`;
    }).join('');

    $('#exerciseList').innerHTML = day.exercise.length ? day.exercise.map(e => {
      const label = (ACTIVITIES.find(a => a[0] === e.type) || ACTIVITIES[ACTIVITIES.length - 1])[1];
      return `<li data-id="${e.id}"><span class="item-name">${label}</span><span class="item-meta">${INTENSITY[e.intensity] || ''}</span>
        <strong>${e.minutes} min</strong><button class="btn-x" type="button" data-act="del-ex" aria-label="Remove">×</button></li>`;
    }).join('') : '<li class="muted">No movement logged yet. Every step counts! 🐢</li>';
  }

  function itemAction(e, dayKeyGetter) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const li = btn.closest('[data-id]'); const k = dayKeyGetter(btn);
    const day = getDay(k); const id = li.dataset.id;
    const act = btn.dataset.act;
    if (act === 'del-ex') { day.exercise = day.exercise.filter(x => x.id !== id); return refresh(); }
    const item = day.items.find(x => x.id === id);
    if (!item) return;
    if (act === 'eat') { item.eaten = btn.checked; return refresh(); }
    if (act === 'del') { day.items = day.items.filter(x => x !== item); return refresh(); }
    if (act === 'carbs') {
      // On Today, a planned meal's grams are your own portion (they stay personal in a shared plan);
      // on the Plan tab they change the plan itself.
      const portion = btn.dataset.where === 'today' && item.planned;
      const input = document.createElement('input');
      input.type = 'number'; input.min = 0; input.max = 500; input.className = 'input carb-input'; input.value = round(portion ? myCarbs(item) : item.carbs);
      input.setAttribute('aria-label', 'Carbs in grams');
      btn.replaceWith(input); input.focus(); input.select();
      let done = false;
      const commit = ok => {
        if (done) return; done = true;
        const v = parseFloat(input.value);
        if (ok && v >= 0) {
          if (!portion) item.carbs = v;
          else if (v === item.carbs) delete item.portion;
          else item.portion = v;
        }
        refresh();
      };
      input.addEventListener('keydown', ev => { if (ev.key === 'Enter') commit(true); if (ev.key === 'Escape') commit(false); });
      input.addEventListener('blur', () => commit(true));
    }
  }

  // ================= ADD DIALOG =================
  function openAdd(day, slot, mode) {
    dialogCtx = { day, slot, mode };
    $('#addDialogTitle').textContent = `${mode === 'plan' ? 'Plan' : 'Add'} ${SLOT_EMOJI[slot]} ${slot} · ${shortDate(day)}`;
    $('#addSearch').value = ''; $('#quickName').value = ''; $('#quickCarbs').value = '';
    renderChoices();
    $('#addDialog').showModal();
    $('#addSearch').focus();
  }
  function renderChoices() {
    const q = $('#addSearch').value.trim().toLowerCase();
    const slot = dialogCtx.slot;
    const list = state.library
      .filter(m => !q || m.name.toLowerCase().includes(q))
      .sort((a, b) => (b.slot === slot) - (a.slot === slot) || a.name.localeCompare(b.name));
    $('#addChoices').innerHTML = list.length ? list.map(m =>
      `<li><button type="button" data-id="${m.id}"><span class="meal-emoji">${esc(m.emoji || '🍽️')}</span>${esc(m.name)}<span class="item-meta">${m.slot !== slot ? esc(m.slot) + ' · ' : ''}${round(m.carbs)} g</span></button></li>`
    ).join('') : '<li class="muted small">No matching meals. Use a quick one-off below, or add it on the Meals tab.</li>';
  }
  function addItem(fields) {
    const { day, slot, mode } = dialogCtx;
    getDay(day).items.push(Object.assign({ id: uid(), slot, planned: mode === 'plan', eaten: mode !== 'plan' }, fields));
    $('#addDialog').close();
    refresh();
    toast(`${fields.emoji || '🍽️'} ${fields.name} added`);
  }
  function initDialog() {
    $('#addSearch').addEventListener('input', renderChoices);
    // Enter picks the first match instead of submitting (and closing) the dialog.
    $('#addSearch').addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const first = $('#addChoices button[data-id]'); if (first) first.click();
    });
    $('#quickName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#quickCarbs').focus(); } });
    $('#addChoices').addEventListener('click', e => {
      const b = e.target.closest('button[data-id]'); if (!b) return;
      const m = mealById(b.dataset.id);
      addItem({ mealId: m.id, emoji: m.emoji, name: m.name, carbs: m.carbs });
    });
    $('#quickAdd').addEventListener('click', () => {
      const name = $('#quickName').value.trim(); const carbs = parseFloat($('#quickCarbs').value);
      if (!name) { $('#quickName').focus(); return; }
      if (!(carbs >= 0)) { $('#quickCarbs').focus(); return; }
      addItem({ mealId: null, emoji: '🍽️', name, carbs });
    });
    $('#quickCarbs').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#quickAdd').click(); } });
  }

  // ================= PLAN =================
  function initPlan() {
    $('#weekPrev').onclick = () => { planWeek = addDays(planWeek, -7); renderPlan(); };
    $('#weekNext').onclick = () => { planWeek = addDays(planWeek, 7); renderPlan(); };
    $('#weekNow').onclick = () => { planWeek = weekStartOf(todayKey()); renderPlan(); };
    $('#weekGrid').addEventListener('click', e => {
      const add = e.target.closest('.add-chip');
      if (add) return openAdd(add.dataset.day, add.dataset.slot, 'plan');
      itemAction(e, el => el.closest('[data-day]').dataset.day);
    });
    $('#autoPlanBtn').onclick = autoPlan;
    $('#copyWeekBtn').onclick = () => {
      const src = weekDays(addDays(planWeek, -7)).map(k => peekDay(k).items.filter(i => i.planned));
      if (!src.some(d => d.length)) return toast('Last week has no planned meals to copy.');
      if (weekHasPlan(planWeek) && !confirm('Replace the meals planned for this week? Meals you already ticked as eaten stay.')) return;
      applyWeek(planWeek, src); toast('📋 Copied last week\'s plan');
    };
    $('#saveTemplateBtn').onclick = () => {
      if (!weekHasPlan(planWeek)) return toast('Plan a few meals first, then save the week.');
      const name = (prompt('Name this weekly plan (e.g. "Busy week", "Training week"):') || '').trim();
      if (!name) return;
      if (state.templates[name] && !confirm(`Overwrite the saved plan "${name}"?`)) return;
      state.templates[name] = weekDays(planWeek).map(k => peekDay(k).items.filter(i => i.planned)
        .map(({ slot, mealId, emoji, name, carbs }) => ({ slot, mealId, emoji, name, carbs })));
      refresh(); toast(`💾 Saved "${name}"`);
    };
    $('#applyTemplateBtn').onclick = () => {
      const name = $('#templateSelect').value;
      if (!name || !state.templates[name]) return toast('Save a week as a plan first.');
      if (weekHasPlan(planWeek) && !confirm(`Replace this week's plan with "${name}"? Meals you already ticked as eaten stay.`)) return;
      applyWeek(planWeek, state.templates[name]); toast(`🗓️ Using "${name}"`);
    };
    $('#clearWeekBtn').onclick = () => {
      if (!weekHasPlan(planWeek) || !confirm('Clear this week\'s planned meals? Meals ticked as eaten stay.')) return;
      weekDays(planWeek).forEach(k => { if (state.days[k]) state.days[k].items = state.days[k].items.filter(i => i.eaten); });
      refresh();
    };
  }
  const weekHasPlan = wk => weekDays(wk).some(k => peekDay(k).items.some(i => i.planned && !i.eaten));

  function applyWeek(wk, perDay) {
    weekDays(wk).forEach((k, i) => {
      const day = getDay(k);
      day.items = day.items.filter(it => it.eaten);
      (perDay[i] || []).forEach(src => {
        if (day.items.some(it => it.slot === src.slot && it.name === src.name)) return;
        day.items.push({ id: uid(), slot: src.slot, mealId: src.mealId || null, emoji: src.emoji, name: src.name, carbs: src.carbs, planned: true, eaten: false });
      });
    });
    refresh();
  }

  function autoPlan() {
    const split = state.settings.split; const total = sum(SLOTS.map(s => +split[s] || 0)) || 100;
    const t = todayKey(); let added = 0, skippedSlots = new Set();
    const used = {};
    weekDays(planWeek).forEach(k => peekDay(k).items.forEach(i => { if (i.mealId) used[i.mealId] = (used[i.mealId] || 0) + 1; }));
    weekDays(planWeek).forEach(k => {
      if (k < t) return; // don't rewrite the past
      const day = getDay(k);
      const yesterday = peekDay(addDays(k, -1)).items.map(i => i.mealId);
      planSlots().forEach(slot => {
        if (day.items.some(i => i.slot === slot)) return;
        const share = state.settings.carbTarget * (+split[slot] || 0) / total;
        if (!share) return;
        const pool = state.library.filter(m => m.slot === slot);
        if (!pool.length) { skippedSlots.add(slot); return; }
        const scored = pool.map(m => ({
          m,
          score: Math.abs(m.carbs - share)
            + (day.items.some(i => i.mealId === m.id) ? 60 : 0)
            + (yesterday.includes(m.id) ? 35 : 0)
            + (used[m.id] || 0) * 12
            + Math.random() * 10
        })).sort((a, b) => a.score - b.score);
        const m = scored[Math.floor(Math.random() * Math.min(3, scored.length))].m;
        day.items.push({ id: uid(), slot, mealId: m.id, emoji: m.emoji, name: m.name, carbs: m.carbs, planned: true, eaten: false });
        used[m.id] = (used[m.id] || 0) + 1; added++;
      });
    });
    refresh();
    if (added) toast(`🎲 Planned ${added} ${planWord(added !== 1)}`);
    else toast(weekDays(planWeek)[6] < t ? 'That week is already over.' : `Every day already has a ${planWord(false)} planned. 🌿`);
    if (skippedSlots.size) toast(`Add some ${[...skippedSlots].join(' / ')} meals to your library to plan those too.`);
  }

  function renderPlan() {
    const t = todayKey(), target = planTarget(), days = weekDays(planWeek), slots = planSlots();
    const end = days[6];
    $('#weekTitle').textContent = planWeek === weekStartOf(t) ? 'This week' : `${shortDate(planWeek)} – ${shortDate(end)}`;
    $('#weekNow').hidden = planWeek === weekStartOf(t);
    $('#autoPlanBtn').textContent = '🎲 Fill empty ' + (slots.length === 1 ? planWord(true) : 'slots');

    const stats = days.map(dayStats);
    const filled = sum(days.map(k => slots.filter(s => peekDay(k).items.some(i => i.slot === s && i.planned)).length));
    const planned = days.map(plannedCarbs);
    const plannedDays = planned.filter(Boolean);
    $('#weekStats').innerHTML = [
      [`${filled}/${7 * slots.length}`, planWord(true) + ' planned'],
      [plannedDays.length ? round(sum(plannedDays) / plannedDays.length) + ' g' : '–', 'planned / day'],
      [round(sum(stats.map(s => s.eaten))) + ' g', 'eaten so far'],
      [sum(stats.map(s => s.move)) + ' min', 'movement']
    ].map(([v, l]) => `<div class="stat-tile"><strong>${v}</strong><span>${l}</span></div>`).join('');

    const names = Object.keys(state.templates);
    $('#templateSelect').innerHTML = names.length
      ? names.map(n => `<option>${esc(n)}</option>`).join('')
      : '<option value="">No saved plans yet</option>';

    $('#weekGrid').innerHTML = days.map((k, idx) => {
      const day = peekDay(k), p = planned[idx];
      const cls = !p ? 'low' : p < target * 0.85 ? 'low' : p > target * 1.15 ? 'high' : '';
      return `<section class="card day-card ${k === t ? 'is-today' : ''}" data-day="${k}">
        <div class="card-head">
          <h3>${DAY_NAMES[parseKey(k).getDay()]} <small>${shortDate(k)}</small></h3>
          <span class="day-total ${cls}" title="Planned carbs vs the ${target} g ${planWord(false)} share of your daily target">${round(p)} / ${target} g</span>
        </div>
        ${slots.map(slot => {
          const items = day.items.filter(i => i.slot === slot && i.planned);
          return `<div class="plan-slot"><h4><span>${SLOT_EMOJI[slot]} ${slot}</span></h4>
            ${items.map(i => `<div class="plan-chip ${i.eaten ? 'eaten' : ''}" data-id="${i.id}">
              <span>${esc(i.emoji || '🍽️')}</span><span class="item-name">${esc(i.name)}${i.eaten ? ' ✓' : ''}</span>
              <button class="carb-btn" type="button" data-act="carbs" aria-label="Carbs for ${esc(i.name)}">${round(i.carbs)} g</button>
              <button class="btn-x" type="button" data-act="del" aria-label="Remove ${esc(i.name)}">×</button>
            </div>`).join('')}
            <button class="add-chip" type="button" data-day="${k}" data-slot="${slot}">+ ${slot}</button>
          </div>`;
        }).join('')}
      </section>`;
    }).join('');
  }

  // ================= MEAL LIBRARY =================
  function initLibrary() {
    $('#mealSlot').innerHTML = SLOTS.map(s => `<option>${s}</option>`).join('');
    $('#mealSearch').addEventListener('input', renderLibrary);
    $('#mealForm').addEventListener('submit', e => {
      e.preventDefault();
      const id = $('#mealId').value;
      const fields = {
        emoji: $('#mealEmoji').value.trim() || '🍽️',
        name: $('#mealName').value.trim(),
        slot: $('#mealSlot').value,
        carbs: parseFloat($('#mealCarbs').value) || 0,
        ingredients: $('#mealIngredients').value.split('\n').map(s => s.trim()).filter(Boolean),
        notes: $('#mealNotes').value.trim()
      };
      if (!fields.name) return;
      if (id) {
        Object.assign(mealById(id), fields);
        // Update future, not-yet-eaten planned copies so the plan follows the recipe.
        const t = todayKey();
        Object.entries(state.days).forEach(([k, d]) => { if (k >= t) d.items.forEach(i => { if (i.mealId === id && !i.eaten) Object.assign(i, { emoji: fields.emoji, name: fields.name, carbs: fields.carbs }); }); });
        toast('✏️ Meal updated');
      } else {
        state.library.push(Object.assign({ id: uid() }, fields));
        toast(`${fields.emoji} ${fields.name} added to your meals`);
      }
      resetMealForm(); refresh();
    });
    $('#mealFormCancel').onclick = resetMealForm;
    $('#mealLibrary').addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const m = mealById(b.closest('[data-id]').dataset.id);
      if (b.dataset.act === 'edit') {
        $('#mealId').value = m.id; $('#mealEmoji').value = m.emoji; $('#mealName').value = m.name;
        $('#mealSlot').value = m.slot; $('#mealCarbs').value = m.carbs;
        $('#mealIngredients').value = m.ingredients.join('\n'); $('#mealNotes').value = m.notes || '';
        $('#mealFormTitle').textContent = '✏️ Edit meal'; $('#mealSubmit').textContent = 'Save changes';
        $('#mealFormCancel').hidden = false;
        $('#mealForm').scrollIntoView({ behavior: 'smooth' }); $('#mealName').focus();
      } else if (b.dataset.act === 'del-meal') {
        if (!confirm(`Delete "${m.name}" from your meals? Days already planned or logged keep their copy.`)) return;
        state.library = state.library.filter(x => x !== m); refresh();
      }
    });
  }
  function resetMealForm() {
    $('#mealForm').reset(); $('#mealId').value = '';
    $('#mealFormTitle').textContent = '➕ Add a meal'; $('#mealSubmit').textContent = 'Add meal';
    $('#mealFormCancel').hidden = true;
  }
  function renderLibrary() {
    const q = $('#mealSearch').value.trim().toLowerCase();
    const list = state.library.filter(m => !q || m.name.toLowerCase().includes(q) || m.ingredients.some(i => i.toLowerCase().includes(q)));
    $('#mealLibrary').innerHTML = SLOTS.map(slot => {
      const ms = list.filter(m => m.slot === slot).sort((a, b) => a.name.localeCompare(b.name));
      if (!ms.length) return '';
      return `<div class="library-group"><h3>${SLOT_EMOJI[slot]} ${slot}</h3><ul class="item-list">${ms.map(m => `
        <li class="library-item" data-id="${m.id}">
          <span class="meal-emoji">${esc(m.emoji)}</span><span class="item-name">${esc(m.name)}</span>
          <span class="item-meta">${round(m.carbs)} g</span>
          <button class="btn tiny ghost" type="button" data-act="edit">Edit</button>
          <button class="btn-x" type="button" data-act="del-meal" aria-label="Delete ${esc(m.name)}">×</button>
          ${m.ingredients.length || m.notes ? `<span class="item-sub">${esc(m.ingredients.join(', '))}${m.notes ? (m.ingredients.length ? ' · ' : '') + esc(m.notes) : ''}</span>` : ''}
        </li>`).join('')}</ul></div>`;
    }).join('') || '<p class="empty">No meals found.</p>';
  }

  // ================= GROCERIES =================
  const groceryFor = wk => (state.grocery[wk] = state.grocery[wk] || { checked: {}, extras: [] });
  function groceryItems(wk) {
    const map = new Map();
    weekDays(wk).forEach(k => peekDay(k).items.forEach(i => {
      if (!i.planned || !i.mealId) return;
      const m = mealById(i.mealId); if (!m) return;
      m.ingredients.forEach(ing => {
        const key = ing.toLowerCase();
        const cur = map.get(key) || { key, label: ing, count: 0 };
        cur.count++; map.set(key, cur);
      });
    }));
    (state.grocery[wk] ? state.grocery[wk].extras : []).forEach(x => {
      const key = x.toLowerCase();
      if (!map.has(key)) map.set(key, { key, label: x, count: 0, extra: true });
    });
    const checked = state.grocery[wk] ? state.grocery[wk].checked : {};
    return [...map.values()].map(x => Object.assign(x, { checked: !!checked[x.key] }))
      .sort((a, b) => a.checked - b.checked || a.label.localeCompare(b.label));
  }
  function initGrocery() {
    $('#gWeekPrev').onclick = () => { groceryWeek = addDays(groceryWeek, -7); renderGrocery(); };
    $('#gWeekNext').onclick = () => { groceryWeek = addDays(groceryWeek, 7); renderGrocery(); };
    $('#gWeekNow').onclick = () => { groceryWeek = weekStartOf(todayKey()); renderGrocery(); };
    $('#groceryAddForm').addEventListener('submit', e => {
      e.preventDefault();
      const v = $('#groceryExtra').value.trim(); if (!v) return;
      groceryFor(groceryWeek).extras.push(v); $('#groceryExtra').value = ''; refresh();
    });
    $('#groceryList').addEventListener('change', e => {
      const li = e.target.closest('[data-key]'); if (!li) return;
      groceryFor(groceryWeek).checked[li.dataset.key] = e.target.checked; refresh();
    });
    $('#groceryList').addEventListener('click', e => {
      const b = e.target.closest('[data-act="del-g"]'); if (!b) return;
      const key = b.closest('[data-key]').dataset.key; const g = groceryFor(groceryWeek);
      g.extras = g.extras.filter(x => x.toLowerCase() !== key); delete g.checked[key]; refresh();
    });
    $('#groceryUncheck').onclick = () => { groceryFor(groceryWeek).checked = {}; refresh(); };
    $('#groceryCopy').onclick = () => {
      const items = groceryItems(groceryWeek).filter(i => !i.checked);
      if (!items.length) return toast('Nothing left to buy 🎉');
      const text = items.map(i => '- ' + i.label + (i.count > 1 ? ' ×' + i.count : '')).join('\n');
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
        .then(() => toast('📋 List copied'), () => { prompt('Copy your list:', text.replace(/\n/g, ', ')); });
    };
  }
  function renderGrocery() {
    const t = todayKey();
    $('#groceryTitle').textContent = '🛒 Groceries · ' + (groceryWeek === weekStartOf(t) ? 'this week' : `${shortDate(groceryWeek)} – ${shortDate(addDays(groceryWeek, 6))}`);
    $('#gWeekNow').hidden = groceryWeek === weekStartOf(t);
    const items = groceryItems(groceryWeek);
    $('#groceryList').innerHTML = items.length ? items.map(i => `
      <li class="${i.checked ? 'checked' : ''}" data-key="${esc(i.key)}">
        <input type="checkbox" ${i.checked ? 'checked' : ''} aria-label="Got ${esc(i.label)}">
        <span class="item-name">${esc(i.label)}</span>
        ${i.count > 1 ? `<span class="count">×${i.count}</span>` : ''}
        ${i.extra ? '<button class="btn-x" type="button" data-act="del-g" aria-label="Remove">×</button>' : ''}
      </li>`).join('')
      : '<li class="muted">Plan some meals for this week and their ingredients will show up here. 🐢</li>';
  }

  // ================= TRENDS =================
  function initTrends() {
    document.querySelectorAll('input[name="trendRange"]').forEach(r => r.addEventListener('change', () => { trendRange = +r.value; renderTrends(); }));
  }
  function renderTrends() {
    const t = todayKey(), target = state.settings.carbTarget, goal = state.settings.moveGoal;
    const keys = Array.from({ length: trendRange }, (_, i) => addDays(t, i - trendRange + 1));
    const stats = keys.map(dayStats);
    const logged = stats.filter(s => s.logged);
    const ate = stats.filter(s => s.eaten > 0);
    const avgCarbs = ate.length ? round(sum(ate.map(s => s.eaten)) / ate.length) : null;
    const activeDays = stats.filter(s => s.move >= goal).length;

    $('#trendStats').innerHTML = [
      [avgCarbs != null ? avgCarbs + ' g' : '–', 'carbs / day'],
      [round(sum(stats.map(s => s.move)) / trendRange) + ' min', 'movement / day'],
      [`${activeDays}/${trendRange}`, 'goal days'],
      [`${logged.length}/${trendRange}`, 'days logged']
    ].map(([v, l]) => `<div class="stat-tile"><strong>${v}</strong><span>${l}</span></div>`).join('');

    // Chart
    const css = getComputedStyle(document.body);
    const c = n => css.getPropertyValue(n).trim();
    const labels = keys.map(k => trendRange <= 7 ? DAY_NAMES[parseKey(k).getDay()].slice(0, 3) : shortDate(k));
    const data = {
      labels,
      datasets: [
        { type: 'bar', label: 'Carbs eaten (g)', data: stats.map(s => s.eaten || null), backgroundColor: c('--accent'), borderRadius: 6, yAxisID: 'y', order: 2 },
        { type: 'bar', label: 'Carbs planned (g)', data: stats.map(s => s.planned || null), backgroundColor: 'transparent', borderColor: c('--accent'), borderWidth: 2, borderDash: [4, 3], borderRadius: 6, yAxisID: 'y', order: 3 },
        { type: 'line', label: 'Target (g)', data: keys.map(() => target), borderColor: c('--muted'), borderDash: [6, 4], borderWidth: 1.5, pointRadius: 0, yAxisID: 'y', order: 1 },
        { type: 'line', label: 'Movement (min)', data: stats.map(s => s.move), borderColor: c('--leaf'), backgroundColor: c('--leaf'), tension: .3, pointRadius: trendRange > 30 ? 0 : 3, yAxisID: 'y1', order: 0 }
      ]
    };
    const grid = c('--border'), text = c('--muted');
    const options = {
      responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: text, boxWidth: 12, font: { family: 'Nunito', weight: '700' } } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: text, maxRotation: 0, autoSkip: true } },
        y: { beginAtZero: true, position: 'left', title: { display: true, text: 'carbs (g)', color: text }, grid: { color: grid }, ticks: { color: text } },
        y1: { beginAtZero: true, position: 'right', title: { display: true, text: 'minutes', color: text }, grid: { display: false }, ticks: { color: text } }
      }
    };
    if (window.Chart) {
      if (chart) chart.destroy();
      chart = new Chart($('#trendChart').getContext('2d'), { type: 'bar', data, options });
    }

    // Insights
    const tips = [];
    if (logged.length < 3) tips.push('🌱 Log a few more days to see patterns here.');
    if (avgCarbs != null) {
      const diff = (avgCarbs - target) / target;
      tips.push(Math.abs(diff) <= 0.1 ? `🌿 You averaged ${avgCarbs} g of carbs a day, right around your ${target} g target.`
        : diff > 0 ? `🍞 You averaged ${avgCarbs} g a day, a bit above your ${target} g target. If that feels right for your energy, you could raise the target in Settings.`
        : `🥕 You averaged ${avgCarbs} g a day, a bit under your ${target} g target. Make sure you're fuelling enough for your movement.`);
    }
    const active = keys.map((k, i) => stats[i]).filter(s => s.move >= goal && s.eaten);
    const rest = keys.map((k, i) => stats[i]).filter(s => s.move < goal && s.eaten);
    if (active.length >= 2 && rest.length >= 2) {
      const a = round(sum(active.map(s => s.eaten)) / active.length), r = round(sum(rest.map(s => s.eaten)) / rest.length);
      tips.push(`🏃 On days you met your movement goal you ate ${a} g of carbs on average, vs ${r} g on lighter days.`);
    }
    const byDow = Array(7).fill(0), dowCount = Array(7).fill(0);
    keys.forEach((k, i) => { const d = parseKey(k).getDay(); byDow[d] += stats[i].move; dowCount[d]++; });
    if (trendRange >= 14 && sum(byDow)) {
      const best = byDow.map((m, d) => [m / (dowCount[d] || 1), d]).sort((a, b) => b[0] - a[0])[0];
      tips.push(`📅 ${DAY_NAMES[best[1]]}s are your most active days (${round(best[0])} min on average).`);
    }
    const exTypes = {};
    keys.forEach(k => peekDay(k).exercise.forEach(e => { exTypes[e.type] = (exTypes[e.type] || 0) + e.minutes; }));
    const fav = Object.entries(exTypes).sort((a, b) => b[1] - a[1])[0];
    if (fav) tips.push(`💪 Your favourite movement lately: ${(ACTIVITIES.find(a => a[0] === fav[0]) || ['', fav[0]])[1]} (${fav[1]} min).`);
    $('#trendInsights').innerHTML = tips.map(x => `<li>${esc(x)}</li>`).join('');

    const counts = {};
    keys.forEach(k => peekDay(k).items.forEach(i => { if (i.eaten) { const c0 = counts[i.name] || { n: 0, emoji: i.emoji }; c0.n++; counts[i.name] = c0; } }));
    const favs = Object.entries(counts).sort((a, b) => b[1].n - a[1].n).slice(0, 5);
    $('#trendFavs').innerHTML = favs.length ? favs.map(([name, v]) => `<li><span class="meal-emoji">${esc(v.emoji || '🍽️')}</span><span class="item-name">${esc(name)}</span><span class="item-meta">×${v.n}</span></li>`).join('')
      : '<li class="muted">Tick meals as eaten on the Today tab to see your favourites.</li>';
  }

  // ================= SETTINGS =================
  function initSettings() {
    $('#splitInputs').innerHTML = SLOTS.map(s => `<label>${SLOT_EMOJI[s]} ${s} <input class="input" type="number" min="0" max="100" step="5" data-split="${s}" /></label>`).join('');
    $('#planSlotInputs').innerHTML = SLOTS.map(s => `<label class="check-label"><input type="checkbox" data-plan-slot="${s}" /> ${SLOT_EMOJI[s]} ${s}</label>`).join('');
    $('#goalsForm').addEventListener('submit', e => {
      e.preventDefault();
      const st = state.settings;
      st.carbTarget = Math.max(20, parseInt($('#goalCarbs').value, 10) || 200);
      st.moveGoal = Math.max(5, parseInt($('#goalMove').value, 10) || 30);
      const ws = parseInt($('#goalWeekStart').value, 10);
      if (ws !== st.weekStart) { st.weekStart = ws; planWeek = weekStartOf(todayKey()); groceryWeek = planWeek; }
      document.querySelectorAll('[data-split]').forEach(i => { st.split[i.dataset.split] = Math.max(0, parseFloat(i.value) || 0); });
      const chosen = SLOTS.filter(s => $(`[data-plan-slot="${s}"]`).checked);
      st.planSlots = chosen.length ? chosen : ['Dinner'];
      const total = sum(SLOTS.map(s => st.split[s]));
      refresh();
      $('#goalsStatus').textContent = total === 100 ? 'Saved ✓' : `Saved ✓ (split adds to ${total}%, it'll be scaled to 100%)`;
      setTimeout(() => { $('#goalsStatus').textContent = ''; }, 4000);
    });
    $('#backupBtn').onclick = () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `meal-pond-backup-${todayKey()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $('#restoreInput').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(txt => {
        const data = JSON.parse(txt);
        if (!data || !data.settings || !Array.isArray(data.library) || typeof data.days !== 'object') throw new Error('bad');
        if (!confirm('Replace everything in Meal Pond on this device with this backup?')) return;
        state = normalize(data);
        refresh(); toast('💾 Backup restored');
      }).catch(() => toast('⚠️ That file isn\'t a Meal Pond backup.')).finally(() => { e.target.value = ''; });
    });
    $('#resetBtn').onclick = () => {
      if (!confirm('Erase all meals, plans and logs on this device (and in Google Drive, if cloud sync is on)? Download a backup first if you might want them.')) return;
      if (!confirm('Really erase everything? This can\'t be undone.')) return;
      if (window.MealPondCloud && window.MealPondCloud.leaveShared) window.MealPondCloud.leaveShared(); // never empty a shared plan
      state = defaults(); refresh(); toast('🌱 Fresh pond');
    };
  }
  function renderSettings() {
    const st = state.settings;
    $('#goalCarbs').value = st.carbTarget; $('#goalMove').value = st.moveGoal; $('#goalWeekStart').value = st.weekStart;
    document.querySelectorAll('[data-split]').forEach(i => { i.value = st.split[i.dataset.split]; });
    document.querySelectorAll('[data-plan-slot]').forEach(i => { i.checked = planSlots().includes(i.dataset.planSlot); });
  }

  // ---------- boot ----------
  showQuote();
  initDark();
  initTabs();
  initToday();
  initDialog();
  initPlan();
  initLibrary();
  initGrocery();
  initTrends();
  initSettings();
  $('#todayMeals').addEventListener('click', e => {
    const add = e.target.closest('.add-slot-btn');
    if (add) return openAdd(currentDay, add.dataset.slot, 'today');
    if (e.target.closest('[data-act]') && e.target.closest('[data-act]').dataset.act !== 'eat') itemAction(e, () => currentDay);
  });
  $('#todayMeals').addEventListener('change', e => { if (e.target.dataset.act === 'eat') itemAction(e, () => currentDay); });
  $('#exerciseList').addEventListener('click', e => itemAction(e, () => currentDay));
  renderToday();

  // For cloud.js: reload after synced data arrives, show messages, check for real data.
  window.MealPond = {
    reload() { state = load(); applyDark(); renderTab(visibleTab()); },
    toast,
    hasOwnData,
    sharedPart,
    applyShared,
    hasOwnShared
  };

  // A new day while the app sits open: move Today along if it was showing "today".
  let lastSeen = todayKey();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    const t = todayKey();
    if (t !== lastSeen) { if (currentDay === lastSeen) currentDay = t; lastSeen = t; renderTab(visibleTab()); }
  });
})();
