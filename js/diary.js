// The Diary tab: what you ate, against your daily targets.
import * as N from './nutri.js';
import * as C from './core.js';
export function makeDiary(x) { // x = helpers from app.js
  const { $, esc, ic, S, keep, toast, head, openSheet, closeSheet, view } = x;
  let day = null, mode = 'day', draft = null, items = [];
  const now = () => N.key(new Date()), cur = () => day || now(), goal = () => S().targets || N.REFERENCE, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const nice = k => { const t = now(); if (k === t) return 'Today'; if (k === N.shift(t, -1)) return 'Yesterday'; const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const unit = e => e.u === 'g' ? `${+e.q.toFixed(0)} g` : `${+e.q.toFixed(2)} ${e.u}${e.q > 1 ? 's' : ''}`;
  const bars = (t, past) => `<div class="nb">${N.NAMES.map((n, i) => { const g = goal()[i], v = N.verdict(t[i], g, i, past); return i ? `<div class="nr ${v.k}"><span><b>${n}</b><em>${v.t}</em></span><div class="tr"><i style="width:${Math.min(100, t[i] / g * 100)}%"></i></div><small>${N.show(t[i], i)} of ${i === 5 ? 'max ' : ''}${N.show(g, i)} g</small></div>` : ''; }).join('')}</div>`;
  const energy = (kc, past, label) => { const g = goal()[0], v = N.verdict(kc, g, 0, past); return `<div class="en ${v.k}"><p><b>${Math.round(kc)}</b> of ${g} kcal${label || ''}</p><div class="tr"><i style="width:${Math.min(100, kc / g * 100)}%"></i></div><p class="note">${v.t}</p></div>`; };

  function page() {
    const k = cur(), l = S().diary[k] || [], { t, miss } = N.totals(l), past = k < now(), gaps = N.NAMES.filter((_, i) => miss[i]);
    const tabs = `<div class="seg two2" role="group" aria-label="View">${[['day', 'Day'], ['week', 'Last 7 days']].map(([a, b]) => `<button data-act="dmode" data-v="${a}" aria-pressed="${mode === a}">${b}</button>`).join('')}</div>`;
    let body;
    if (mode === 'day') {
      body = `<div class="dn"><button class="ib" data-act="dday" data-n="-1" aria-label="Previous day">${ic('chevron-left')}</button><b aria-live="polite">${nice(k)}</b><button class="ib" data-act="dday" data-n="1" aria-label="Next day" ${k >= now() ? 'disabled' : ''}>${ic('chevron-right')}</button></div>
      <div class="dg"><section class="box">${energy(t[0], past)}${bars(t, past)}${gaps.length ? `<p class="note">Some food has no figure for ${gaps.join(', ').toLowerCase()}, so the real total is higher.</p>` : ''}</section>
      <section class="sl">${Object.entries(N.SLOTS).map(([s, n]) => { const e = l.filter(a => a.s === s), kc = N.totals(e).t[0]; return `<div><div class="sh2"><h2>${n}</h2>${e.length ? `<span>${Math.round(kc)} kcal</span>` : ''}<button class="ib" data-act="dadd" data-s="${s}" aria-label="Add to ${n.toLowerCase()}">${ic('plus')}</button></div>${e.map(a => `<button class="de" data-act="dedit" data-id="${esc(a.id)}"><span><b>${esc(a.t)}</b><small>${unit(a)}</small></span><span class="q">${a.v[0] == null ? '?' : Math.round(a.v[0] * a.q)} kcal</span></button>`).join('')}</div>`; }).join('')}<button class="btn p full" data-act="dadd">${ic('plus')}Add food</button></section></div>`;
    } else {
      const w = N.week(S().diary, now()), max = Math.max(goal()[0], ...w.days.map(d => d.t[0])) * 1.16, g = goal()[0];
      body = w.on ? `<div class="dg"><section class="box"><h3>Energy per day</h3><div class="wk" style="--gn:${g / max}">${w.days.map(d => `<button data-act="dgo" data-k="${d.k}" aria-label="${nice(d.k)}, ${d.l.length ? Math.round(d.t[0]) + ' kcal' : 'nothing logged'}"><i style="height:${d.t[0] / max * 100}%">${d.l.length ? `<small>${Math.round(d.t[0])}</small>` : ''}</i><span>${new Date(d.k + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short' })}</span></button>`).join('')}</div><p class="note">The line is your ${g} kcal target. Tap a day to open it.</p></section><section class="box"><h3>Your average day</h3>${energy(w.avg[0], true)}${bars(w.avg, true)}<p class="note">Based on the ${w.on} day${w.on > 1 ? 's' : ''} you logged. One day means little, a week tells you more.</p></section></div>`
        : `<div class="empty"><h2>Nothing logged this week</h2><p>Add a few meals and your averages show up here.</p><button class="btn p" data-act="dadd">Add food</button></div>`;
    }
    const m = S().meals;
    view.innerHTML = `<div class="page"><div class="wrap"><h1>Food diary</h1><div class="ctl">${tabs}</div>${body}
    <section class="mm"><div class="sec"><h2>My meals</h2><button class="lk" data-act="mnew">New meal</button></div>${m.length ? m.map(a => `<button class="de" data-act="medit" data-id="${esc(a.id)}"><span><b>${esc(a.name)}</b><small>${a.info ? esc(a.info) + ' · ' : ''}${N.show(a.v[1] ?? 0, 1)} g protein</small></span><span class="q">${Math.round(a.v[0])} kcal</span></button>`).join('') : '<p class="note">Save meals you eat often with their numbers, then log them in two taps.</p>'}</section>
    <section class="mm"><div class="sec"><h2>Daily targets</h2><button class="lk" data-act="tset">Change</button></div><p class="note">${S().targets ? 'Your own targets.' : 'Standard figures for an average adult. Set your own to make this about you.'} ${goal()[0]} kcal, ${goal()[1]} g protein, ${goal()[2]} g carbs, ${goal()[3]} g fat, ${goal()[4]} g fibre, ${goal()[5]} g salt at most.</p></section></div></div>`;
  }
  const refresh = () => { if (x.route().name === 'diary') page(); };

  /* adding food */
  const fromRecipe = r => { const n = C.nutrition(r, x.entries(r.id)); return n?.v[0] == null ? null : { t: r.name, u: 'portion', q: 1, v: n.v, r: r.id, part: n.known < n.total }; };
  function catalogue(q) {
    const w = C.norm(q).split(' ').filter(Boolean), hit = s => w.every(a => C.norm(s).includes(a)), out = [], put = (g, l) => l.length && out.push([g, l]);
    put('My meals', S().meals.filter(m => hit(m.name)).slice(0, 20).map(m => ({ t: m.name, sub: m.info || '1 portion', u: 'portion', q: 1, v: m.v })));
    if (!w.length) { const seen = new Set(S().meals.map(m => m.name)), rec = []; for (const k of Object.keys(S().diary).sort().reverse()) for (const e of [...S().diary[k]].reverse()) if (!seen.has(e.t) && rec.length < 8) { seen.add(e.t); rec.push({ ...e, sub: 'Last time: ' + unit(e) }); } put('Recent', rec); }
    put('Recipes', x.all().filter(r => hit(r.name + ' ' + r.fr)).map(r => { const f = fromRecipe(r); return f && { ...f, sub: '1 portion' }; }).filter(Boolean).slice(0, w.length ? 12 : 6));
    if (w.length) put('Single foods', Object.entries(x.ing()).filter(([id, d]) => id !== 'water' && hit(d.en + ' ' + (d.pl || '') + ' ' + d.fr)).slice(0, 12).map(([, d]) => { const pc = d.pc >= 20, k = (pc ? d.pc : 1) / 100 * (d.ed || 1); return { t: C.short(d.en), sub: pc ? `1 piece, about ${d.pc} g` : 'per 100 g, raw weight', u: pc ? 'piece' : 'g', q: pc ? 1 : 100, v: d.n.map(a => a * k) }; }));
    return out;
  }
  let slot = 'dinner', when = null;
  function addSheet(s, k) {
    slot = s || N.slotNow(new Date().getHours()); when = k || cur();
    openSheet(`${head('Add food')}<div class="form"><label class="vh" for="dq">Search food</label><input id="dq" type="search" placeholder="Search meals, recipes or foods" autocomplete="off"></div><button class="btn full" style="margin:12px 0 4px" data-act="mnew" data-log="1">${ic('pencil')}Type in a meal and its numbers</button><div id="dres"></div>`); results('');
  }
  function results(q) {
    items = []; const c = catalogue(q);
    $('#dres').innerHTML = c.map(([g, l]) => `<h3 class="gh">${g}</h3>${l.map(a => { items.push(a); return `<button class="de" data-act="dpick" data-n="${items.length - 1}"><span><b>${esc(a.t)}</b><small>${esc(a.sub)}</small></span><span class="q">${Math.round((a.v[0] || 0) * a.q)} kcal</span></button>`; }).join('')}`).join('') || '<p class="note" style="padding:18px 0">Not found. Type it in with the button above.</p>';
  }
  function portion(d, isNew = true) {
    draft = { ...d, s: d.s || slot, k: when || cur(), isNew };
    openSheet(`${head(esc(d.t))}<div class="form"><div class="lab">${d.u === 'g' ? 'How many grams?' : d.u === 'piece' ? 'How many?' : 'How many portions?'}<div class="step"><button type="button" data-act="dq1" data-n="-1" aria-label="Less">${ic('minus')}</button><input id="dqty" inputmode="decimal" aria-label="Amount" value="${+(+d.q).toFixed(2)}"><button type="button" data-act="dq1" data-n="1" aria-label="More">${ic('plus')}</button></div></div>
    <div class="lab">When<div class="opts">${Object.entries(N.SLOTS).map(([s, n]) => `<button type="button" class="chip" data-act="dslot" data-v="${s}" aria-pressed="${draft.s === s}">${n}</button>`).join('')}</div></div><p class="note">Logged for ${nice(draft.k).toLowerCase()}.</p>
    <dl class="nut" id="dnut"></dl>${d.part ? '<p class="note">Not every ingredient of this recipe has nutrition figures, so the real numbers are higher.</p>' : ''}<p class="err" id="derr" role="alert"></p><div class="g2">${isNew ? `<button type="button" class="btn" data-act="close">Cancel</button>` : `<button type="button" class="btn danger" data-act="ddel">${ic('trash-2')}Remove</button>`}<button type="button" class="btn p" data-act="dsave">${isNew ? 'Add' : 'Save'}</button></div></div>`);
    live();
  }
  function live() { const q = N.num($('#dqty').value), ok = q > 0 && q <= (draft.u === 'g' ? 5000 : 50); $('#dnut').innerHTML = N.NAMES.map((n, i) => `<div><dt>${n}</dt><dd>${!ok || draft.v[i] == null ? '?' : N.show(draft.v[i] * q, i) + (i ? ' g' : ' kcal')}</dd></div>`).join(''); return ok ? q : null; }

  /* my meals */
  const field = (k, l, v, u) => `<label>${l}<input name="${k}" inputmode="decimal" autocomplete="off" value="${v == null ? '' : +(+v).toFixed(2)}" placeholder="${u}"></label>`;
  function mealSheet(m, log) {
    openSheet(`${head(m ? 'Edit meal' : 'New meal')}<form class="form" id="mealform" data-id="${esc(m?.id || '')}" data-log="${log ? 1 : ''}" novalidate><label>Name<input name="name" maxlength="120" value="${esc(m?.name)}"></label><label>Portion <small>Optional, for example: 1 bowl</small><input name="info" maxlength="80" value="${esc(m?.info)}"></label>
    <fieldset class="fs" style="margin:0"><legend>The numbers are for</legend><div class="opts"><label class="tick chip"><input type="radio" name="basis" value="1" checked>1 portion</label><label class="tick chip"><input type="radio" name="basis" value="100">100 g, like on the pack</label></div></fieldset><label id="gwrap" hidden>One portion weighs (g)<input name="grams" inputmode="decimal" autocomplete="off"></label>
    <div class="g2">${field('kcal', 'Energy', m?.v[0], 'kcal')}${field('protein', 'Protein', m?.v[1], 'g')}${field('carbs', 'Carbs', m?.v[2], 'g')}${field('fat', 'Fat', m?.v[3], 'g')}${field('fibre', 'Fibre', m?.v[4], 'g')}${field('salt', 'Salt', m?.v[5], 'g')}</div><p class="note">Only the energy is a must. On French packs look for énergie (kcal), protéines, glucides, matières grasses, fibres and sel.</p><p class="err" id="merr" role="alert"></p>
    <div class="g2">${m ? `<button type="button" class="btn danger" data-act="mdel" data-id="${esc(m.id)}">${ic('trash-2')}Delete</button>` : '<button type="button" class="btn" data-act="close">Cancel</button>'}<button class="btn p">${log ? 'Save and log it' : 'Save meal'}</button></div></form>`);
  }
  function saveMeal(f) {
    const d = new FormData(f);
    try {
      const name = String(d.get('name')).trim(); if (!name) throw Error('Give it a name.');
      let v = N.readValues(k => d.get(k)); if (v[0] == null) throw Error('Fill in at least the energy in kcal.');
      const basis = d.get('basis'), g = N.num(d.get('grams')); if (basis === '100' && !(g > 0 && g <= 5000)) throw Error('How many grams is one portion?');
      if (basis === '100' && v.slice(1).some(a => a > 100)) throw Error("100 g of food can't have more than 100 g of something in it. Check the numbers.");
      v = N.perPortion(v, basis, g);
      const m = { id: f.dataset.id || uid(), name: name.slice(0, 120), info: String(d.get('info')).trim().slice(0, 80) || (basis === '100' ? `${+g.toFixed(1)} g` : ''), v };
      if (f.dataset.id) S().meals = S().meals.map(a => a.id === m.id ? m : a); else S().meals.unshift(m);
      keep(); refresh(); if (f.dataset.log) portion({ t: m.name, u: 'portion', q: 1, v }); else { closeSheet(); toast('Meal saved'); }
    } catch (e) { $('#merr').textContent = e.message; }
  }

  /* targets */
  function targetSheet(v = goal()) {
    openSheet(`${head('Daily targets')}<form class="form" id="calcform" novalidate><h3 style="margin:0">Work it out for me</h3><div class="g2"><label>Sex<select name="sex"><option value="m">Male</option><option value="f">Female</option></select></label><label>Age<input name="age" inputmode="numeric" autocomplete="off"></label><label>Height (cm)<input name="height" inputmode="decimal" autocomplete="off"></label><label>Weight (kg)<input name="weight" inputmode="decimal" autocomplete="off"></label></div><label>How active are you?<select name="activity">${N.ACTIVITY.map((a, i) => `<option value="${i}">${a[0]}</option>`).join('')}</select></label><p class="err" id="cerr" role="alert"></p><button class="btn d">Calculate</button><p class="note">Aims to keep your weight steady. Nothing you type here is saved, only the targets.</p></form>
    <form class="form" id="targetform" style="margin-top:26px" novalidate><h3 style="margin:0">Your targets per day</h3><div class="g2">${N.KEYS.map((k, i) => field(k, N.NAMES[i] + (i ? i === 5 ? ' (g, at most)' : i === 1 || i === 4 ? ' (g, at least)' : ' (g)' : ' (kcal)'), v[i], '')).join('')}</div><p class="err" id="terr" role="alert"></p><button class="btn p">Save targets</button><button type="button" class="btn" data-act="treset">Use standard adult figures</button><p class="note">These are rough guides, not medical advice. They aren't made for pregnancy, breastfeeding or a health condition, so ask a doctor or dietitian there.</p></form>`);
  }
  const submit = f => {
    if (f.id === 'mealform') saveMeal(f);
    if (f.id === 'calcform') { const d = new FormData(f); try { const t = N.targetsFor({ sex: d.get('sex'), age: N.num(d.get('age')), height: N.num(d.get('height')), weight: N.num(d.get('weight')), activity: +d.get('activity') }); $('#cerr').textContent = ''; N.KEYS.forEach((k, i) => { $('#targetform').elements[k].value = t[i]; }); $('#targetform').scrollIntoView({ block: 'start' }); toast('Filled in below. Check and save'); } catch (e) { $('#cerr').textContent = e.message; } }
    if (f.id === 'targetform') { const d = new FormData(f); try { S().targets = N.checkTargets(N.readValues(k => d.get(k))); keep(); closeSheet(); refresh(); toast('Targets saved'); } catch (e) { $('#terr').textContent = e.message; } }
  };
  const actions = {
    dmode(b) { mode = b.dataset.v; page(); $(`[data-act=dmode][data-v=${mode}]`)?.focus(); }, dday(b) { const k = N.shift(cur(), +b.dataset.n); day = k >= now() ? null : k; page(); ($(`[data-act=dday][data-n="${b.dataset.n}"]:enabled`) || $('[data-act=dday]')).focus(); }, dgo(b) { day = b.dataset.k === now() ? null : b.dataset.k; mode = 'day'; page(); scrollTo(0, 0); },
    dadd: b => addSheet(b.dataset.s), dpick(b) { const a = items[+b.dataset.n]; portion({ t: a.t, u: a.u, q: a.q, v: a.v, r: a.r, part: a.part }); },
    dedit(b) { const e = (S().diary[cur()] || []).find(a => a.id === b.dataset.id); if (e) { when = cur(); portion(e, false); } },
    dq1(b) { const st = draft.u === 'g' ? 10 : draft.u === 'piece' ? 1 : .5, q = N.num($('#dqty').value) || 0; $('#dqty').value = +Math.max(st === 1 ? 1 : st, q + st * b.dataset.n).toFixed(2); live(); }, dslot(b) { draft.s = b.dataset.v; document.querySelectorAll('[data-act=dslot]').forEach(a => a.setAttribute('aria-pressed', a === b)); },
    dsave() { const q = live(); if (!q) { $('#derr').textContent = 'Check the amount.'; return; } const l = S().diary[draft.k] ||= [], e = { id: draft.isNew ? uid() : draft.id, s: draft.s, t: draft.t, q, u: draft.u, v: draft.v, ...(draft.r ? { r: draft.r } : {}) }; if (draft.isNew) l.push(e); else l[l.findIndex(a => a.id === e.id)] = e; keep(); closeSheet(); refresh(); toast(draft.isNew ? `Added to ${N.SLOTS[e.s].toLowerCase()}` : 'Saved'); },
    ddel() { const l = S().diary[draft.k].filter(a => a.id !== draft.id); if (l.length) S().diary[draft.k] = l; else delete S().diary[draft.k]; keep(); closeSheet(); refresh(); toast('Removed'); },
    ate(b) { const r = x.get(b.dataset.id), f = fromRecipe(r); slot = N.slotNow(new Date().getHours()); when = now(); if (f) portion(f); else toast('No nutrition figures for this one yet. Add them with Edit'); },
    mnew: b => mealSheet(null, b.dataset.log), medit: b => mealSheet(S().meals.find(a => a.id === b.dataset.id)), mdel(b) { S().meals = S().meals.filter(a => a.id !== b.dataset.id); keep(); closeSheet(); refresh(); toast('Meal deleted. Days you logged it stay as they are'); },
    tset: () => targetSheet(), treset() { S().targets = null; keep(); closeSheet(); refresh(); toast('Back to the standard figures'); },
  };
  document.addEventListener('input', e => { if (e.target.id === 'dq') results(e.target.value); if (e.target.id === 'dqty') live(); });
  document.addEventListener('change', e => { if (e.target.name === 'basis') $('#gwrap').hidden = e.target.value !== '100'; });
  return { open() { day = null; mode = 'day'; page(); }, submit, actions };
}
