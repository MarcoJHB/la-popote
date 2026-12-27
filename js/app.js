import * as C from './core.js';
import * as Db from './store.js';
import { makeDiary } from './diary.js';
import { KEYS, readValues } from './nutri.js';
const $ = (s, r = document) => r.querySelector(s), view = $('#view'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="icons/sprite.svg#i-${n}"/></svg>`;
let ING = {}, BASE = [], LOCAL = {}, ALL = [], E = new Map(), TXT = new Map();
const blank = () => ({ q: '', course: '', protein: [], veg: false, local: false, time: 0, equip: [], fav: false, made: '', stars: 0 });
let F = blank(), savedTab = 'fav', homeY = 0, cookAt = 0, lastRoute = '';
const S = () => Db.S;
const keep = () => { if (!Db.save()) toast("Couldn't save. This browser's storage is full or blocked."); };

/* ---------- data ---------- */
function index() {
  const mine = S().custom.map(r => { try { const x = C.clean(r, ING); x.id = r.id; return x; } catch { return null; } }).filter(Boolean);
  ALL = [...mine, ...BASE]; E = new Map(ALL.map(r => [r.id, r.ing.map(x => C.entry(x, ING))])); TXT = new Map(ALL.map(r => [r.id, C.searchText(r, E.get(r.id))]));
}
const get = id => ALL.find(r => r.id === id);
const factor = r => servesOf(r) / r.serves;
const servesOf = r => { const n = +S().serves[r.id]; return n >= 1 && n <= 100 ? n : C.defaultServes(r, S().people); };

/* ---------- photos: own photo, then the copy in this repo, then Wikimedia ---------- */
const enc = f => encodeURIComponent(f).replace(/'/g, '%27');
function remote(p, w) {
  const b = 'https://upload.wikimedia.org/wikipedia/commons/';
  return p.w && p.w <= w ? `${b}${p.h}/${enc(p.f)}` : `${b}thumb/${p.h}/${enc(p.f)}/${w}px-${enc(p.f)}`;
}
const sources = (p, w) => p ? [...(LOCAL[p.k] ? [`img/${p.k}-${w}.jpg`, ...(w > 500 ? [`img/${p.k}-500.jpg`] : [])] : []), remote(p, w)] : [];
const rSources = (r, w) => [Db.urls.get(r.id), r.photo, ...sources(r.img, w)].filter(Boolean);
function pic(src, alt, cls = '', lazy = true) {
  if (!src.length) return `<div class="ph none ${cls}" role="img" aria-label="${esc(alt || 'No photo yet')}"></div>`;
  return `<div class="ph ${cls}"><img src="${esc(src[0])}" data-next="${esc(src.slice(1).join('\n'))}" alt="${esc(alt)}" ${/^https:/.test(src[0]) ? 'crossorigin="anonymous"' : ''} ${lazy ? 'loading="lazy"' : ''} decoding="async"></div>`;
}
document.addEventListener('error', e => {
  const im = e.target; if (im.tagName !== 'IMG' || im.dataset.next === undefined) return;
  const n = im.dataset.next.split('\n').filter(Boolean), u = n.shift();
  if (u) { im.dataset.next = n.join('\n'); if (/^https:/.test(u)) im.crossOrigin = 'anonymous'; else im.removeAttribute('crossorigin'); im.src = u; }
  else { im.parentElement.classList.add('none'); im.remove(); }
}, true);
const commons = p => `https://commons.wikimedia.org/wiki/File:${enc(p.f)}`;
const credit = p => { const c = LOCAL[p.k]; return `Photo: <a href="${commons(p)}" target="_blank" rel="noopener">${c?.a ? esc(c.a) + ', ' + esc(c.l) : 'Wikimedia Commons, see author and licence'}</a>`; };

/* ---------- small parts ---------- */
const favB = (r, c) => `<button class="${c}" data-act="fav" data-id="${esc(r.id)}" aria-pressed="${!!S().fav[r.id]}" aria-label="Favourite: ${esc(r.name)}">${ic('heart')}</button>`;
const starsB = r => { const n = S().rate[r.id] || 0; return `<div class="stars" role="group" aria-label="Your rating: ${n || 'none'}">${[1, 2, 3, 4, 5].map(i => `<button data-act="rate" data-id="${esc(r.id)}" data-n="${i}" class="${i <= n ? 'on' : ''}" aria-label="${i} star${i > 1 ? 's' : ''}" aria-pressed="${i === n}">${ic('star')}</button>`).join('')}</div>`; };
const madeB = r => `<button class="madeb" data-act="made" data-id="${esc(r.id)}" aria-pressed="${!!S().made[r.id]}"><span class="bx">${ic('check')}</span>${S().made[r.id] ? 'Made it' : 'Tick if made'}</button>`;
function card(r, cls = '') {
  const n = C.nutrition(r, E.get(r.id)), s = S().rate[r.id];
  return `<article class="card ${cls}"><a href="#r-${esc(r.id)}">${pic(rSources(r, 500), r.name)}<h3>${esc(r.name)}</h3>${r.fr ? `<p class="fr" lang="fr">${esc(r.fr)}</p>` : ''}<p class="meta">${s ? `<span class="st">${ic('star', 's')}${s}</span>` : ''}<span>${ic('clock', 's')}${C.mins(C.totalTime(r))}</span>${n?.v[0] != null && n.known === n.total ? `<span>${ic('flame', 's')}${Math.round(n.v[0])} kcal</span>` : ''}</p></a>${favB(r, 'fav')}${S().made[r.id] ? `<span class="badge" style="bottom:auto;top:10px">${ic('check', 's')}Made</span>` : ''}</article>`;
}
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }
function openSheet(html) { $('#sheetbody').innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
const closeSheet = () => sheet.open && sheet.close();
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
const head = t => `<div class="sh"><h2>${t}</h2><button class="ib" data-act="close" aria-label="Close">${ic('x')}</button></div>`;

/* ---------- home ---------- */
const nFilters = () => F.protein.length + F.equip.length + !!F.veg + !!F.local + !!F.time + !!F.fav + !!F.made + !!F.stars;
const filtered = () => ALL.filter(r => C.matches(r, F, S(), TXT.get(r.id)));
const FACE = { apero: 'gougeres', starter: 'soupe-oignon', breakfast: 'crepes', main: 'boeuf-bourguignon', dessert: 'tarte-tatin' };
function home() {
  view.innerHTML = `<section class="hero"><div class="wrap"><h1>What are we cooking?</h1><div class="search"><label>${ic('search')}<span class="vh">Search recipes or ingredients</span><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Recipe or ingredient, EN or FR" value="${esc(F.q)}"></label><button class="fbtn" data-act="filters" aria-label="All filters">${ic('sliders-horizontal')}<em id="fn" hidden></em></button></div></div></section>
  <div class="wrap"><div class="row courses" role="group" aria-label="Type of dish">${[['', 'All'], ...Object.entries(C.COURSES)].map(([k, l]) => { const r = k ? get(FACE[k]) : get('poulet-roti'); return `<button class="course" data-act="course" data-v="${k}">${pic(sources(r.img, 250), '')}${l}</button>`; }).join('')}</div>
  <div class="row chips" role="group" aria-label="Protein"><button class="chip" data-act="veg">${ic('leaf', 's')}Veggie</button>${Object.entries(C.PROTEINS).filter(([k]) => k !== 'none').map(([k, l]) => `<button class="chip" data-act="protein" data-v="${k}">${l}</button>`).join('')}</div><div id="res"></div></div>`;
  results(); banner();
}
function results() {
  const n = nFilters(), any = n || F.q || F.course, list = filtered();
  document.querySelectorAll('.course').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === F.course));
  document.querySelectorAll('.chip[data-act=protein]').forEach(b => b.setAttribute('aria-pressed', F.protein.includes(b.dataset.v)));
  $('.chip[data-act=veg]')?.setAttribute('aria-pressed', F.veg);
  const fn = $('#fn'); if (fn) { fn.hidden = !n; fn.textContent = n; }
  const el = $('#res'); if (!el) return;
  const loc = ALL.filter(r => r.local), quick = ALL.filter(r => C.totalTime(r) <= 20);
  const strip = (t, l, act) => l.length ? `<div class="sec"><h2>${t}</h2><button class="lk" data-act="${act}">See all</button></div><div class="row">${l.map(r => card(r, 'wide')).join('')}</div>` : '';
  el.innerHTML = any
    ? `<div class="sec"><h2 aria-live="polite">${list.length} recipe${list.length === 1 ? '' : 's'}</h2><button class="lk" data-act="clear">Clear all</button></div>${list.length ? `<div class="grid">${list.map(r => card(r)).join('')}</div>` : `<div class="empty"><h2>Nothing matches</h2><p>Try fewer filters, or search for one ingredient you have at home.</p><button class="btn p" data-act="clear">Clear all filters</button></div>`}`
    : strip('From around La Rochelle', loc, 'seelocal') + strip('Ready in 20 minutes', quick, 'seequick') + `<div class="sec"><h2>All ${ALL.length} recipes</h2></div><div class="grid">${ALL.map(r => card(r)).join('')}</div>`;
}
function filterSheet() {
  const o = (act, v, l, on) => `<button class="chip" data-act="fs" data-k="${act}" data-v="${v}" aria-pressed="${!!on}">${l}</button>`;
  const y = sheet.open ? sheet.scrollTop : 0;
  openSheet(`${head('Filters')}
  <fieldset class="fs"><legend>Type of dish</legend><div class="opts">${Object.entries(C.COURSES).map(([k, l]) => o('course', k, l, F.course === k)).join('')}</div></fieldset>
  <fieldset class="fs"><legend>Protein</legend><div class="opts">${o('veg', '1', 'Veggie', F.veg)}${Object.entries(C.PROTEINS).map(([k, l]) => o('protein', k, l, F.protein.includes(k))).join('')}</div></fieldset>
  <fieldset class="fs"><legend>Total time</legend><div class="opts">${[20, 30, 60].map(m => o('time', m, m < 60 ? `${m} min or less` : '1 hour or less', F.time === m)).join('')}</div></fieldset>
  <fieldset class="fs"><legend>Your kit</legend><div class="opts">${Object.entries(C.EQUIP).map(([k, l]) => o('equip', k, l, F.equip.includes(k))).join('')}</div></fieldset>
  <fieldset class="fs"><legend>Yours</legend><div class="opts">${o('fav', '1', 'Favourites', F.fav)}${o('made', 'yes', 'Made', F.made === 'yes')}${o('made', 'no', 'Not made yet', F.made === 'no')}${o('local', '1', 'Local dish', F.local)}</div></fieldset>
  <fieldset class="fs"><legend>My rating</legend><div class="opts">${[3, 4, 5].map(n => o('stars', n, n === 5 ? '5 stars' : n + ' stars and up', F.stars === n)).join('')}</div></fieldset>
  <div class="foot"><button class="btn" data-act="clearsheet">Clear</button><button class="btn p" data-act="close">Show ${filtered().length} recipes</button></div>`);
  sheet.scrollTop = y;
}

/* ---------- recipe ---------- */
const ingRow = (e, k, i) => { const a = C.amount(e, k, S().units), info = !e.def.custom && e.id !== 'water', inner = `${pic(sources(e.def.img, 250), '')}<span><b>${esc(C.label(e, k))}</b>${e.def.fr ? `<span class="f" lang="fr">${esc(e.def.fr)}</span>` : ''}${e.note ? `<span class="n">${esc(C.noteFor(e.note, k))}</span>` : ''}</span><span class="a">${esc(a)}</span>`; return `<li>${info ? `<button data-act="ing" data-id="${e.id}">${inner}</button>` : `<div class="r">${inner}</div>`}</li>`; };
const stepHTML = (s, r) => C.stepParts(s[0], E.get(r.id), factor(r), S().units).map(p => p.e ? `<strong>${esc(p.t)}</strong>` : esc(p.t)).join('');
const timerB = (r, i) => { const m = r.steps[i][1]; return m ? `<button class="tb" data-act="timer" data-m="${m}" data-l="${esc(r.name)}, step ${i + 1}">${ic('timer')}Start ${C.mins(m)} timer</button>` : ''; };
const awakeB = () => { const ok = 'wakeLock' in navigator; return `<button class="awake" role="switch" data-act="awake" aria-checked="${wantAwake}"><span>Keep the screen on<small>${ok ? 'So you never unlock your phone with floury hands' : "This browser can't do it. Change auto-lock in your phone settings"}</small></span><span class="sw"></span></button>`; };
function recipe(id) {
  const r = get(id);
  if (!r) { view.innerHTML = `<div class="empty"><h2>That recipe isn't here</h2><p>It may have been removed, or it was added on another device.</p><a class="btn p" href="#home">Back to recipes</a></div>`; return; }
  const own = Db.urls.has(r.id);
  document.title = r.name + ' · La Popote';
  view.innerHTML = `<article><div class="rh"><div class="bar"><button class="rb" data-act="back" aria-label="Back">${ic('arrow-left')}</button><button class="rb" data-act="pdf" data-id="${esc(r.id)}" aria-label="Download as PDF">${ic('file-down')}</button>${favB(r, 'rb')}</div>${pic(rSources(r, 960), r.name, '', false)}<label class="addph">${ic('camera')}<span>${own ? 'Change my photo' : 'Add my photo'}</span><input class="vh" type="file" accept="image/*" data-photo="${esc(r.id)}"></label></div>
  <div class="rbody"><div class="wrap"><div class="rtop"><h1>${esc(r.name)}</h1>${r.fr ? `<p class="fr" lang="fr">${esc(r.fr)}${sayB(r.fr)}</p>` : ''}${r.blurb ? `<p class="blurb">${esc(r.blurb)}</p>` : ''}
  <ul class="facts"><li>${ic('clock', 's')}${C.mins(C.totalTime(r))} total</li>${r.prep ? `<li>Prep ${C.mins(r.prep)}</li>` : ''}${r.cook ? `<li>Cook ${C.mins(r.cook)}</li>` : ''}${r.rest ? `<li>Rest ${C.mins(r.rest)}</li>` : ''}${r.oven ? `<li class="hot">${ic('thermometer', 's')}Oven ${r.oven.c}°C${r.oven.mode ? ' ' + esc(r.oven.mode) : ''} · ${C.thermostat(r.oven.c)}</li>` : ''}${r.airfryer ? `<li class="hot">${ic('thermometer', 's')}Air fryer ${r.airfryer.c}°C</li>` : ''}<li>${C.COURSE_ONE[r.course]}</li>${r.protein !== 'none' ? `<li>${C.PROTEINS[r.protein]}</li>` : ''}${r.veg ? `<li>${ic('leaf', 's')}Veggie</li>` : ''}${(r.equip || []).map(x => `<li>${C.EQUIP[x]}</li>`).join('')}</ul>
  <div class="track">${starsB(r)}${madeB(r)}</div><div class="cta"><button class="btn p full" data-act="cook" data-id="${esc(r.id)}">${ic('chef-hat')}Start cooking</button></div></div>
  <div class="cols"><section><h2>Ingredients</h2><div class="ctl"><div class="step"><button data-act="less" data-id="${esc(r.id)}" aria-label="Fewer servings">${ic('minus')}</button><b id="sv" aria-live="polite"></b><button data-act="more" data-id="${esc(r.id)}" aria-label="More servings">${ic('plus')}</button></div><div class="seg" role="group" aria-label="Units">${[['spoons', 'Spoons'], ['ml', 'ml'], ['g', 'g']].map(([k, l]) => `<button data-act="units" data-v="${k}">${l}</button>`).join('')}</div></div><div id="pp"></div><p class="note" id="un"></p><ul class="ings" id="ings"></ul><p class="note" style="margin-top:10px">Tap an ingredient to see it bigger and where to buy it.</p>
  <div class="acts"><button class="btn d full" data-act="tolist" data-id="${esc(r.id)}">${ic('shopping-basket')}Add to shopping list</button><button class="btn full" data-act="ate" data-id="${esc(r.id)}">${ic('apple')}I ate this, add to diary</button><button class="btn full" data-act="pdf" data-id="${esc(r.id)}">${ic('file-down')}One-page PDF</button></div></section>
  <section><h2>Method</h2><ol class="steps" id="steps"></ol>${awakeB()}
  ${r.tip ? `<div class="box"><h3>${ic('lightbulb')}Tip</h3><p>${esc(r.tip)}</p></div>` : ''}${r.history ? `<div class="box hist"><h3>${ic('landmark')}A bit of history</h3><p>${esc(r.history)}</p></div>` : ''}<div class="box" id="nut"></div>
  ${own ? `<div class="acts"><button class="btn danger" data-act="delphoto" data-id="${esc(r.id)}">${ic('trash-2')}Remove my photo</button></div>` : r.img ? `<p class="credit">${credit(r.img)}</p>` : ''}
  ${r.custom ? `<div class="acts g2"><a class="btn" href="#edit-${esc(r.id)}">${ic('pencil')}Edit</a><button class="btn danger" data-act="del" data-id="${esc(r.id)}">${ic('trash-2')}Delete</button></div>` : ''}</section></div></div></div></article>`;
  amounts(r); setAwake();
}
function amounts(r) {
  const k = factor(r), n = servesOf(r), en = E.get(r.id), nu = C.nutrition(r, en);
  $('#sv').textContent = `${n} serving${n > 1 ? 's' : ''}`; $('[data-act=less]').disabled = n <= 1;
  $('#pp').innerHTML = C.isBatch(r) ? (S().people && n === r.serves && n !== S().people ? '<p class="note" style="margin-bottom:6px">Made as one whole batch, so it opens at its normal size.</p>' : '') : n !== S().people && n <= 20 ? `<button class="lk2" data-act="usual" data-n="${n}">Always open recipes for ${n}</button>` : '';
  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S().units));
  $('#un').textContent = !en.some(C.canConvert) ? '' : { spoons: '1 tbsp = 15 ml (cuillère à soupe), 1 tsp = 5 ml (cuillère à café). Bigger amounts stay in g or ml.', ml: 'Anything you can pour or spoon is in ml. Meat and veg stay in g.', g: 'Everything you can weigh is in grams, even the liquids.' }[S().units];
  $('#ings').innerHTML = en.map((e, i) => ingRow(e, k, i)).join('');
  $('#steps').innerHTML = r.steps.map((s, i) => `<li><div><p>${stepHTML(s, r)}</p>${timerB(r, i)}</div></li>`).join('');
  $('#nut').innerHTML = `<h3>${ic('flame')}Nutrition per serving</h3>` + (nu ? `<dl class="nut">${['Energy', 'Protein', 'Carbs', 'Fat', 'Fibre', 'Salt'].map((l, i) => nu.v[i] == null ? '' : `<div><dt>${l}</dt><dd>${i ? nu.v[i].toFixed(i === 5 ? 1 : 0) + ' g' : Math.round(nu.v[i]) + ' kcal'}</dd></div>`).join('')}</dl><p class="note">${nu.given ? 'Figures that came with the recipe.' : `Estimate from the raw ingredients, using the French food agency's Ciqual 2025 table.${nu.known < nu.total ? ` Only covers ${nu.known} of ${nu.total} ingredients, so the real figures are higher.` : ''}`}</p>` : '<p class="note">Not available. None of these ingredients are in the nutrition table yet.</p>');
}
const sayB = fr => 'speechSynthesis' in window ? `<button class="say" data-act="say" data-t="${esc(fr)}" aria-label="Hear it in French">${ic('volume-2')}</button>` : '';
function ingSheet(id) {
  const d = ING[id], w = C.WHERE[d.where];
  openSheet(`<div class="ip">${head(esc(C.short(d.en)))}${pic(sources(d.img, 500), d.en, '', false)}<p class="frn" lang="fr"><span>${esc(d.fr)}</span>${sayB(d.fr)}</p>
  <div class="kv"><div>${ic('map-pin')}<span><b>${w[0]}</b><br><span lang="fr">${w[1]}</span>${['market', 'fish', 'butcher', 'cheese'].includes(d.where) ? '<br><span class="note">The Marché central in La Rochelle is on every morning. Wednesday and Saturday are the big ones.</span>' : ''}</span></div>${d.tip ? `<div>${ic('lightbulb')}<span>${esc(d.tip)}</span></div>` : ''}${d.d ? `<div>${ic('utensils')}<span>1 tbsp is about ${Math.round(d.d * 15) || 1} g, 1 tsp is about ${+(d.d * 5).toFixed(1)} g</span></div>` : ''}${d.pc && d.pc >= 1 ? `<div>${ic('utensils')}<span>Counted as about ${d.pc} g each</span></div>` : ''}</div>
  <p class="credit">${d.note ? esc(d.note) + ' ' : ''}${d.img ? credit(d.img) : ''}</p></div>`);
}

/* ---------- cook mode ---------- */
function cook(id) {
  const r = get(id); if (!r) return go('home');
  document.body.classList.add('incook'); document.title = 'Cooking: ' + r.name;
  const N = r.steps.length; cookAt = Math.min(Math.max(cookAt, 0), N);
  const s = r.steps[cookAt], last = cookAt === N, used = s ? [...new Set(C.stepParts(s[0], E.get(id), 1, 'g').filter(p => p.e).map(p => p.e))].filter(e => e.id !== 'water') : [];
  view.innerHTML = `<div class="cook"><div class="ck"><button class="ib" data-act="endcook" data-id="${esc(id)}" aria-label="Stop cooking">${ic('x')}</button><span class="ttl">${esc(r.name)}</span><button class="wake" role="switch" data-act="awake" aria-checked="${wantAwake}" aria-label="Keep the screen on">${ic('sun', 's')}<span>${wantAwake ? 'Screen stays on' : 'Screen can sleep'}</span></button></div>
  <div class="pg" role="img" aria-label="${last ? 'All steps done' : `Step ${cookAt + 1} of ${N}`}">${r.steps.map((_, i) => `<i class="${i <= cookAt ? 'on' : ''}"></i>`).join('')}</div>
  ${last ? `<div class="stage done"><h1>Bon appétit !</h1><p class="blurb">How did it go?</p><div class="track">${starsB(r)}${madeB(r)}</div><button class="btn d" data-act="ate" data-id="${esc(id)}">${ic('apple')}Add to my food diary</button><label class="btn">${ic('camera')}Add my photo<input class="vh" type="file" accept="image/*" data-photo="${esc(id)}"></label></div>`
    : `<div class="stage"><p class="no">Step ${cookAt + 1} of ${N}</p><p class="big" id="big" tabindex="-1">${stepHTML(s, r)}</p>${used.length ? `<div class="used">${used.map(e => `<button data-act="ing" data-id="${e.id}">${pic(sources(e.def.img, 250), '')}<span><b>${esc(C.amount(e, factor(r), S().units))}</b><small lang="fr">${esc(e.def.fr)}</small></span></button>`).join('')}</div>` : ''}${timerB(r, cookAt)}</div>`}
  <div class="nav"><button class="btn" data-act="prev" aria-label="Previous step" ${cookAt ? '' : 'disabled style="visibility:hidden"'}>${ic('arrow-left')}</button><button class="btn p" data-act="${last ? 'endcook' : 'next'}" data-id="${esc(id)}">${last ? 'Finish' : cookAt === N - 1 ? 'Done' : 'Next step'}${last ? '' : ic('arrow-right')}</button></div></div>`;
  setAwake();
}
const turn = d => { const id = route().id, N = get(id).steps.length; const n = Math.min(Math.max(cookAt + d, 0), N); if (n === cookAt) return; cookAt = n; cook(id); scrollTo(0, 0); $('#big')?.focus({ preventScroll: true }); };
let tx0 = null; view.addEventListener('touchstart', e => { tx0 = route().name === 'cook' && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
view.addEventListener('touchend', e => { if (!tx0) return; const dx = e.changedTouches[0].clientX - tx0[0], dy = e.changedTouches[0].clientY - tx0[1]; tx0 = null; if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx < 0 ? 1 : -1); }, { passive: true });
addEventListener('keydown', e => { if (route().name !== 'cook' || sheet.open || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); });

/* ---------- screen on ---------- */
let wantAwake = false, lock = null;
async function setAwake() {
  const n = route().name, need = wantAwake && (n === 'r' || n === 'cook');
  if (need && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') try { const l = lock = await navigator.wakeLock.request('screen'); l.addEventListener('release', () => { if (lock === l) lock = null; }); } catch { lock = null; }
  if (!need && lock) { const l = lock; lock = null; l.release().catch(() => {}); }
}
document.addEventListener('visibilitychange', setAwake);

/* ---------- timers ---------- */
let timers = [], tick, ac, beep;
function startTimer(m, l) {
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { /* no sound, the timer still shows */ }
  timers.push({ id: Date.now() + Math.random(), l, end: Date.now() + m * 6e4 }); toast(`${C.mins(m)} timer started`); drawTimers(); tick ||= setInterval(drawTimers, 500);
}
function ding() { if (!ac) return; for (let i = 0; i < 3; i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .28; o.frequency.value = 880; o.connect(g).connect(ac.destination); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .24); o.start(t); o.stop(t + .26); } navigator.vibrate?.([300, 150, 300]); }
function drawTimers() {
  const now = Date.now(), box = $('#timers'); let ring = false;
  for (const t of timers) { if (t.end <= now && !t.rang) { t.rang = now; toast(`Timer done: ${t.l}`); } if (t.rang && now - t.rang < 6e4) ring = true; }
  if (ring && !beep) { ding(); beep = setInterval(ding, 2500); } if (!ring && beep) { clearInterval(beep); beep = null; }
  if (!timers.length) { clearInterval(tick); tick = null; }
  if (box.childElementCount !== timers.length || timers.some(t => t.rang && !t.drawn)) box.innerHTML = timers.map(t => { if (t.rang) t.drawn = 1; return `<div class="tm ${t.rang ? 'end' : ''}"><b data-t="${t.id}"></b><span>${esc(t.l)}</span><button class="ib" data-act="stop" data-id="${t.id}" aria-label="Stop timer">${ic('x')}</button></div>`; }).join('');
  for (const t of timers) { const s = Math.max(0, Math.ceil((t.end - now) / 1e3)), h = Math.floor(s / 3600), b = box.querySelector(`[data-t="${t.id}"]`); if (b) b.textContent = t.rang ? 'Done!' : (h ? h + ':' : '') + String(Math.floor(s % 3600 / 60)).padStart(h ? 2 : 1, '0') + ':' + String(s % 60).padStart(2, '0'); }
}

/* ---------- saved ---------- */
function saved() {
  const s = S(), rated = ALL.filter(r => s.rate[r.id]).sort((a, b) => s.rate[b.id] - s.rate[a.id]);
  const T = { fav: ['Favourites', ALL.filter(r => s.fav[r.id]), 'No favourites yet', 'Tap the heart on any recipe and it lands here.'], made: ['Made', ALL.filter(r => s.made[r.id]).sort((a, b) => String(s.made[b.id]).localeCompare(String(s.made[a.id]))), 'Nothing ticked yet', 'Cook something, then tick it off on the recipe.'], rate: ['Rated', rated, 'No ratings yet', 'Give a recipe some stars and your best ones show up first.'], mine: ['My own', ALL.filter(r => r.custom), 'No recipes of your own yet', 'Add one by hand or send one to Claude.'] };
  const [, l, h, p] = T[savedTab];
  view.innerHTML = `<div class="page"><div class="wrap"><h1>Saved</h1><div class="row chips">${Object.entries(T).map(([k, v]) => `<button class="chip" data-act="stab" data-v="${k}" aria-pressed="${k === savedTab}">${v[0]} ${v[1].length}</button>`).join('')}</div><div style="margin-top:18px">${l.length ? `<div class="grid">${l.map(r => card(r)).join('')}</div>` : `<div class="empty"><h2>${h}</h2><p>${p}</p><a class="btn p" href="#${savedTab === 'mine' ? 'add' : 'home'}">${savedTab === 'mine' ? 'Add a recipe' : 'Find something to cook'}</a></div>`}</div></div></div>`;
}

/* ---------- shopping list ---------- */
const itemE = it => it.i && Object.hasOwn(ING, it.i) ? C.entry({ i: it.i, q: it.q, u: it.u }, ING) : C.entry({ en: it.en, fr: it.fr, q: it.q, u: it.u }, ING);
function toList(r) {
  const k = factor(r), l = S().list; let n = 0;
  for (const e of E.get(r.id)) {
    if (e.id === 'water') continue; n++;
    const key = e.id || C.norm(e.def.en), it = l.find(x => !x.done && (x.i || C.norm(x.en)) === key && (x.u === e.u || (e.def.d && x.u !== 'pc' && e.u !== 'pc')) && (x.q == null) === (e.q == null));
    let q = e.q == null ? null : e.q * k;
    if (it) { if (q != null) it.q += it.u === e.u ? q : it.u === 'g' ? q * e.def.d : q / e.def.d; if (!it.from.includes(r.name)) it.from.push(r.name); }
    else l.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ...(e.id ? { i: e.id } : { en: e.def.en, fr: e.def.fr }), q, u: e.u, from: [r.name], done: false });
  }
  keep(); badge(); toast(`${n} ingredients added to your list`);
}
const need = e => e.q == null ? '' : e.u === 'pc' ? (e.id === 'garlic' ? C.amount(e, 1, 'g') : C.frac(Math.ceil(e.q * 2) / 2)) : (e.def.d && e.u === 'g' && e.q < 12) || (e.def.d && e.u === 'ml' && e.q < 30) ? C.amount(e, 1, 'spoons') : C.amount({ ...e, def: { ...e.def, d: undefined } }, 1, e.u);
function list() {
  const l = S().list, by = {}; for (const it of l) (by[itemE(it).def.where || 'other'] ||= []).push(it);
  view.innerHTML = `<div class="page"><div class="wrap"><h1>Shopping list</h1>${l.length ? `<p class="note">In French, sorted by shop. Tick things off as you go.</p><div class="ctl"><button class="btn" data-act="copylist">${ic('copy')}Copy in French</button><button class="btn" data-act="cleardone" ${l.some(x => x.done) ? '' : 'disabled'}>Remove ticked</button><button class="btn danger" data-act="clearlist">Empty list</button></div>
  <div class="lg">${Object.keys(C.WHERE).filter(w => by[w]).map(w => `<section><h2>${C.WHERE[w][1]}<span>${C.WHERE[w][0]}</span></h2>${by[w].map(it => { const e = itemE(it), fr = e.def.fr ? C.noArticle(e.def.fr) : e.def.en; return `<div class="li ${it.done ? 'dn' : ''}"><button class="ck1" data-act="tick" data-id="${esc(it.id)}" aria-pressed="${!!it.done}" aria-label="Got ${esc(e.def.en)}"><i>${ic('check')}</i></button><div><b lang="fr">${esc(fr[0].toUpperCase() + fr.slice(1))}</b><small>${esc(C.short(C.label(e)))}${it.from?.length ? ' · ' + esc(it.from.join(', ')) : ''}</small></div><span class="q">${esc(need(e))}</span><button class="x" data-act="rm" data-id="${esc(it.id)}" aria-label="Remove ${esc(e.def.en)}">${ic('x', 's')}</button></div>`; }).join('')}</section>`).join('')}</div>` : `<div class="empty"><h2>Your list is empty</h2><p>Open a recipe and tap “Add to shopping list”. Everything shows up in French, sorted by shop.</p><a class="btn p" href="#home">Pick a recipe</a></div>`}</div></div>`;
}
const listText = () => { const by = {}; for (const it of S().list) if (!it.done) (by[itemE(it).def.where || 'other'] ||= []).push(it); return Object.keys(C.WHERE).filter(w => by[w]).map(w => C.WHERE[w][1].toUpperCase() + '\n' + by[w].map(it => { const e = itemE(it), a = need(e).replace(/cloves?/, m => m === 'clove' ? 'gousse' : 'gousses').replace(/tbsp/g, 'c. à s.').replace(/tsp/g, 'c. à c.').replace('a pinch', 'une pincée'); return '- ' + (e.def.fr ? C.noArticle(e.def.fr) : e.def.en) + (a ? ' : ' + a : ''); }).join('\n')).join('\n\n'); };
function badge() { const n = S().list.filter(x => !x.done).length, b = $('#listn'); b.hidden = !n; b.textContent = n; }

/* ---------- add and edit ---------- */
function add() {
  view.innerHTML = `<div class="page"><div class="wrap"><h1>Add a recipe</h1><div class="two"><section class="box"><h3>${ic('share-2')}Send it to Claude</h3><p>Seen something on Instagram, in a book or on a website? Claude turns it into a proper recipe with French names, metric amounts and nutrition.</p><ol class="nums"><li>Copy the instructions below.</li><li>Paste them into a Claude chat with your link, photo or text.</li><li>Paste the code Claude gives you here.</li></ol><button class="btn p full" data-act="prompt">${ic('copy')}Copy the instructions</button>
  <div class="form" style="margin-top:18px"><label for="imp">Code from Claude<textarea id="imp" rows="5" spellcheck="false" autocapitalize="off" placeholder='{"name":"…"}'></textarea></label><p class="err" id="imperr" role="alert"></p><button class="btn d full" data-act="import">Add to my recipes</button></div></section>
  <section class="box"><h3>${ic('pencil')}Write it yourself</h3><p>Type or paste the ingredients one per line, like “250 g flour” or “2 eggs”. If I know the ingredient you get the French name, photo and conversions.</p><a class="btn full" href="#edit-new">${ic('plus')}New blank recipe</a></section></div></div></div>`;
}
function edit(id) {
  const n = id === 'new', r = n ? { course: 'main', protein: 'none', serves: 4, ing: [], steps: [], equip: [] } : get(id);
  if (!r || (!n && !r.custom)) return go('add');
  const o = (m, v) => Object.entries(m).map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join(''), num = (k, l, v, max) => `<label>${l}<input name="${k}" type="number" inputmode="numeric" min="0" max="${max}" value="${v ?? ''}"></label>`;
  view.innerHTML = `<div class="page"><div class="wrap"><h1>${n ? 'New recipe' : 'Edit recipe'}</h1><form class="form" id="form" data-id="${esc(id)}" style="margin-top:18px" novalidate>
  <label>Name<input name="name" required maxlength="120" value="${esc(r.name)}"></label><label>French name <small>Optional</small><input name="fr" lang="fr" maxlength="120" value="${esc(r.fr)}"></label>
  <div class="g2"><label>Type<select name="course">${o(C.COURSE_ONE, r.course)}</select></label><label>Protein<select name="protein">${o(C.PROTEINS, r.protein)}</select></label></div>
  <div class="g2">${num('serves', 'Serves', r.serves, 100)}${num('prep', 'Prep (min)', r.prep, 2880)}${num('cook', 'Cook (min)', r.cook, 2880)}${num('rest', 'Rest (min)', r.rest, 5760)}${num('ovenc', 'Oven °C', r.oven?.c, 300)}${num('airc', 'Air fryer °C', r.airfryer?.c, 300)}</div>
  <label>Ingredients <small>One per line, for example: 250 g flour, sifted</small><textarea name="ing" rows="8" required>${esc(n ? '' : E.get(r.id).map(C.lineOf).join('\n'))}</textarea></label>
  <label>Steps <small>One per line. Add “(10 min)” at the end to get a timer</small><textarea name="steps" rows="8" required>${esc(r.steps.map(s => C.stepParts(s[0], n ? [] : E.get(r.id), 1, 'g').map(p => p.t).join('') + (s[1] ? ` (${s[1]} min)` : '')).join('\n'))}</textarea></label>
  <label>Short description <small>Optional</small><textarea name="blurb" rows="2" maxlength="600">${esc(r.blurb)}</textarea></label><label>Tip <small>Optional</small><textarea name="tip" rows="2" maxlength="600">${esc(r.tip)}</textarea></label><label>History <small>Optional, for French dishes</small><textarea name="history" rows="2" maxlength="600">${esc(r.history)}</textarea></label>
  <fieldset class="fs" style="margin:0"><legend>Nutrition per serving</legend><p class="note" style="margin-bottom:10px">Optional. Leave it empty and the site works it out from ingredients it knows.</p><div class="g2">${[['kcal', 'Energy (kcal)'], ['protein', 'Protein (g)'], ['carbs', 'Carbs (g)'], ['fat', 'Fat (g)'], ['fibre', 'Fibre (g)'], ['salt', 'Salt (g)']].map(([k, l]) => `<label>${l}<input name="n_${k}" inputmode="decimal" autocomplete="off" value="${r.nutrition?.[k] ?? ''}"></label>`).join('')}</div></fieldset>
  <label class="tick"><input type="checkbox" name="veg" ${r.veg ? 'checked' : ''}>Veggie</label><fieldset class="fs"><legend>Kit you need</legend><div class="opts">${Object.entries(C.EQUIP).map(([k, l]) => `<label class="tick chip"><input type="checkbox" name="equip" value="${k}" ${(r.equip || []).includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</div></fieldset>
  <p class="err" id="ferr" role="alert"></p><div class="g2"><a class="btn" href="#${n ? 'add' : 'r-' + esc(id)}">Cancel</a><button class="btn p">Save recipe</button></div></form></div></div>`;
}
function freeId(id) { let x = id, i = 2; while (get(x)) x = id + '-' + i++; return x; }
function submit(form) {
  const d = new FormData(form), id = form.dataset.id, old = id !== 'new' && S().custom.find(r => r.id === id), lines = k => String(d.get(k)).split('\n').map(x => x.trim()).filter(Boolean);
  try {
    const raw = { name: d.get('name'), fr: d.get('fr'), course: d.get('course'), protein: d.get('protein'), veg: d.has('veg'), equip: d.getAll('equip'), serves: d.get('serves') || 4, prep: d.get('prep'), cook: d.get('cook'), rest: d.get('rest'), blurb: d.get('blurb'), tip: d.get('tip'), history: d.get('history'), ing: lines('ing'), steps: lines('steps').map(s => { const m = s.match(/^(.*?)\s*\((\d+)\s*min(?:ute)?s?\)\.?$/i); return m ? [m[1], +m[2]] : [s]; }) };
    if (+d.get('ovenc')) raw.oven = { c: d.get('ovenc'), mode: old?.oven?.mode }; if (+d.get('airc')) raw.airfryer = { c: d.get('airc') };
    const nv = readValues(k => d.get('n_' + k)); if (nv.some(v => v != null)) { if (nv[0] == null) throw Error('If you add nutrition, fill in the energy too.'); raw.nutrition = Object.fromEntries(KEYS.map((k, i) => [k, nv[i]]).filter(v => v[1] != null)); }
    if (old) { raw.photo = old.photo; raw.local = old.local; raw.yield = old.yield;
      // keep the French names of ingredients that aren't in the built-in list
      const fr = Object.fromEntries(old.ing.filter(x => x.en && x.fr).map(x => [C.norm(C.short(x.en)), x.fr])); raw.ing = raw.ing.map(l => { const p = C.parseLine(l, ING); if (p && p.en && fr[C.norm(p.en)]) p.fr = fr[C.norm(p.en)]; return p; }).filter(Boolean);
      // amounts in the steps go back to being live, so they still follow servings and units
      const live = E.get(id).filter(e => e.id && raw.ing.some(x => x.i === e.id)).map(e => [C.phrase(e, 1, 'g'), e.id]).sort((a, b) => b[0].length - a[0].length); for (const st of raw.steps) for (const [t, i] of live) st[0] = st[0].replace(t, () => `{${i}}`); }
    const r = C.clean(raw, ING);
    if (old) { r.id = old.id; S().custom = S().custom.map(x => x.id === old.id ? r : x); } else { r.id = freeId(r.id); S().custom.unshift(r); }
    keep(); index(); toast('Recipe saved'); old && lastRoute === 'in' ? history.back() : location.replace('#r-' + r.id);
  } catch (e) { $('#ferr').textContent = e.message; }
}

/* ---------- settings, backup ---------- */
const peopleB = () => { const n = S().people; return `<div class="step" id="people"><button data-act="pless" aria-label="Fewer people" ${n ? '' : 'disabled'}>${ic('minus')}</button><b aria-live="polite">${n ? n + (n > 1 ? ' people' : ' person') : 'Each recipe decides'}</b><button data-act="pmore" aria-label="More people" ${n >= 20 ? 'disabled' : ''}>${ic('plus')}</button></div>`; };
function people(n) { S().people = Math.min(20, Math.max(0, n)); keep(); const r = route().name === 'r' && get(route().id); if (r) amounts(r); }
function settings() {
  const all = [...BASE.filter(r => r.img).map(r => [r.name, r.img]), ...Object.entries(ING).filter(([, d]) => d.img).map(([, d]) => [C.short(d.en), d.img])];
  openSheet(`${head('Settings')}<h3 style="margin:0 0 8px">How many of you usually eat?</h3>${peopleB()}<p class="note" style="margin:8px 0 18px">Recipes open for this many people. Cakes, tarts, dips and other whole batches keep their own size. You can still change it on each recipe.</p><div class="acts" style="margin-top:0">${awakeB()}</div>
  <h3 style="margin:24px 0 8px">App</h3><div id="appbox"></div>
  <h3 style="margin:24px 0 6px">Backup</h3><p class="note">Favourites, ratings, your food diary, your photos and your own recipes are saved on this device only. To move them to another phone or laptop, download a backup here and open it there.</p><div class="acts"><button class="btn" data-act="backup">${ic('download')}Download backup</button><label class="btn">${ic('upload')}Restore a backup<input class="vh" type="file" accept="application/json,.json" id="restore"></label></div><p class="note" style="margin-top:8px">Restoring replaces what's on this device.</p>
  <h3 style="margin:24px 0 6px">Credits</h3><p class="note">Nutrition: Anses, Ciqual table 2025. Icons: Lucide. Photos: Wikimedia Commons. Each link opens the photo's author and licence. Photos are resized, nothing else.</p><details><summary>All photo credits</summary><ul class="links">${all.map(([n, p]) => `<li><a href="${commons(p)}" target="_blank" rel="noopener">${esc(n)}</a>${LOCAL[p.k]?.a ? `<br><span class="note">${esc(LOCAL[p.k].a)}, ${esc(LOCAL[p.k].l)}</span>` : ''}</li>`).join('')}</ul></details>`);
  appBox(); countPhotos();
}
function download(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function pdf(r, b) {
  document.querySelectorAll('[data-act=pdf]').forEach(x => x.disabled = true); toast('Making your PDF…');
  try { const { makePDF } = await import('./pdf.js'), o = await makePDF(r, E.get(r.id), { serves: servesOf(r), units: S().units, photos: rSources(r, 960) }); download(o.blob, C.slug(r.name) + '.pdf'); toast(o.fits ? 'PDF ready' : 'PDF ready, but this recipe is too long for one page'); }
  catch (e) { console.error(e); toast("Couldn't make the PDF. Check your connection and try again."); }
  document.querySelectorAll('[data-act=pdf]').forEach(x => x.disabled = false);
}
async function copy(t, ok) { try { await navigator.clipboard.writeText(t); toast(ok); } catch { openSheet(`${head('Copy this')}<div class="form"><label>Select it all and copy<textarea rows="12" readonly>${esc(t)}</textarea></label></div>`); const a = $('#sheetbody textarea'); a.focus(); a.select(); } }
const ask = (t, p, yes, act, id = '') => openSheet(`${head(t)}<p>${p}</p><div class="g2" style="margin-top:18px"><button class="btn" data-act="close">Keep it</button><button class="btn d" data-act="${act}" data-id="${esc(id)}">${yes}</button></div>`);

const Diary = makeDiary({ $, esc, ic, S, keep, toast, head, openSheet, closeSheet, view, get, route: () => route(), entries: id => E.get(id), all: () => ALL, ing: () => ING });
/* ---------- events ---------- */
const flip = (k, v) => { F[k] = F[k] === v ? (typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : '') : v; }, flipIn = (k, v) => { F[k] = F[k].includes(v) ? F[k].filter(x => x !== v) : [...F[k], v]; };
const repaint = (sel, html) => document.querySelectorAll(sel).forEach(x => { x.outerHTML = html; });
const A = { ...Diary.actions,
  close: closeSheet, filters: filterSheet, settings, clear() { F = blank(); home(); }, clearsheet() { F = { ...blank(), q: F.q }; filterSheet(); results(); },
  async install() {
    if (prompt_) { const p = prompt_; prompt_ = null; p.prompt(); await p.userChoice.catch(() => {}); banner(); appBox(); return; }
    openSheet(`${head('Install La Popote')}<ol class="nums" style="font-size:17px">${isIOS ? '<li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>' : '<li>Open this page in <b>Chrome</b> or <b>Edge</b>.</li><li>Open the browser menu.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li>'}</ol>${isIOS ? "<p class=\"note\" style=\"margin-top:12px\">On iPhone the installed app keeps its own data. If you've already saved things in Safari, download a backup in Settings first and restore it in the app.</p>" : ''}`);
  },
  noinstall() { setNote('popote.noinstall'); banner(); }, offline: () => savePhotos(true),
  course: b => { F.course = b.dataset.v; results(); }, protein: b => { flipIn('protein', b.dataset.v); results(); }, veg() { F.veg = !F.veg; results(); },
  seelocal() { F.local = true; results(); scrollTo(0, 0); }, seequick() { F.time = 20; results(); scrollTo(0, 0); },
  fs(b) { const { k, v } = b.dataset; if (k === 'protein' || k === 'equip') flipIn(k, v); else if (k === 'time' || k === 'stars') flip(k, +v); else if (k === 'course' || k === 'made') flip(k, v); else F[k] = !F[k]; filterSheet(); results(); sheet.querySelector(`[data-k="${k}"][data-v="${v}"]`)?.focus(); },
  fav(b) { const id = b.dataset.id, s = S(); if (s.fav[id]) delete s.fav[id]; else s.fav[id] = today(); keep(); document.querySelectorAll(`[data-act=fav][data-id="${CSS.escape(id)}"]`).forEach(x => x.setAttribute('aria-pressed', !!s.fav[id])); if (route().name === 'saved') saved(); else if (route().name === 'home' && F.fav) results(); },
  rate(b) { const id = b.dataset.id, n = +b.dataset.n, s = S(); if (s.rate[id] === n) delete s.rate[id]; else s.rate[id] = n; keep(); repaint('.stars', starsB(get(id))); $(`.stars [data-n="${n}"]`)?.focus(); },
  made(b) { const id = b.dataset.id, s = S(); if (s.made[id]) delete s.made[id]; else { s.made[id] = today(); toast('Nice one, ticked off'); } keep(); repaint('.madeb', madeB(get(id))); $('.madeb')?.focus(); },
  pless(b) { people(S().people - 1); $('#people').outerHTML = peopleB(); ($('[data-act=pless]:enabled') || $('[data-act=pmore]')).focus(); }, pmore() { people(S().people + 1); $('#people').outerHTML = peopleB(); ($('[data-act=pmore]:enabled') || $('[data-act=pless]')).focus(); },
  usual(b) { const r = get(route().id); delete S().serves[r.id]; people(+b.dataset.n); toast(`Recipes now open for ${b.dataset.n}`); },
  less: b => serve(b, -1), more: b => serve(b, 1), units(b) { S().units = b.dataset.v; keep(); amounts(get(route().id)); },
  ing: b => ingSheet(b.dataset.id), say(b) { const u = new SpeechSynthesisUtterance(b.dataset.t); u.lang = 'fr-FR'; u.rate = .85; const v = speechSynthesis.getVoices().find(v => /^fr/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); },
  back() { lastRoute === 'in' ? history.back() : go('home'); }, cook(b) { cookAt = 0; go('cook-' + b.dataset.id); }, endcook: b => { document.body.classList.remove('incook'); lastRoute === 'in' ? history.back() : location.replace('#r-' + b.dataset.id); }, next: () => turn(1), prev: () => turn(-1),
  awake() { wantAwake = !wantAwake; S().awake = wantAwake; keep(); setAwake(); document.querySelectorAll('[data-act=awake]').forEach(x => { x.setAttribute('aria-checked', wantAwake); const s = x.matches('.wake') && x.querySelector('span'); if (s) s.textContent = wantAwake ? 'Screen stays on' : 'Screen can sleep'; }); },
  timer: b => startTimer(+b.dataset.m, b.dataset.l), stop(b) { timers = timers.filter(t => String(t.id) !== b.dataset.id); drawTimers(); },
  tolist: b => toList(get(b.dataset.id)), tick(b) { const it = S().list.find(x => x.id === b.dataset.id); it.done = !it.done; keep(); badge(); list(); $(`[data-act=tick][data-id="${it.id}"]`)?.focus(); }, rm(b) { S().list = S().list.filter(x => x.id !== b.dataset.id); keep(); badge(); list(); }, cleardone() { S().list = S().list.filter(x => !x.done); keep(); badge(); list(); }, clearlist: () => ask('Empty the list?', 'Everything on it goes, ticked or not.', 'Empty it', 'clearlist2'), clearlist2() { S().list = []; keep(); badge(); closeSheet(); list(); }, copylist: () => copy(listText(), 'List copied, in French'),
  stab(b) { savedTab = b.dataset.v; saved(); }, pdf: b => pdf(get(b.dataset.id)),
  prompt: () => copy(C.claudePrompt(ING), 'Copied. Now paste it to Claude with your recipe'),
  import() { try { const l = C.readImport($('#imp').value, ING); for (const r of l) { r.id = freeId(r.id); S().custom.unshift(r); index(); } keep(); toast(l.length > 1 ? `${l.length} recipes added` : 'Recipe added'); if (l.length > 1) { savedTab = 'mine'; go('saved'); } else go('r-' + l[0].id); } catch (e) { $('#imperr').textContent = e.message; } },
  del: b => ask('Delete this recipe?', "It's gone for good, along with your photo and rating of it.", 'Delete', 'del2', b.dataset.id), async del2(b) { const id = b.dataset.id, s = S(); s.custom = s.custom.filter(r => r.id !== id); for (const k of ['fav', 'made', 'rate', 'serves']) delete s[k][id]; keep(); await Db.delPhoto(id).catch(() => {}); index(); closeSheet(); toast('Recipe deleted'); location.replace('#home'); },
  async delphoto(b) { await Db.delPhoto(b.dataset.id).catch(() => {}); toast('Your photo is removed'); recipe(b.dataset.id); },
  async backup() { try { const d = { app: 'la-popote', version: 1, date: today(), state: S(), photos: await Db.allPhotos() }; download(new Blob([JSON.stringify(d)], { type: 'application/json' }), `popote-backup-${today()}.json`); toast('Backup downloaded'); } catch { toast("Couldn't make the backup"); } },
};
function serve(b, d) { const r = get(b.dataset.id), n = Math.min(100, Math.max(1, servesOf(r) + d)); if (n === C.defaultServes(r, S().people)) delete S().serves[r.id]; else S().serves[r.id] = n; keep(); amounts(r); }
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled && A[b.dataset.act]) A[b.dataset.act](b); });
let qt; document.addEventListener('input', e => { if (e.target.id === 'q') { F.q = e.target.value; clearTimeout(qt); qt = setTimeout(results, 120); } });
document.addEventListener('keydown', e => { if (e.target.id === 'q' && e.key === 'Enter') { e.target.blur(); } });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'form') submit(e.target); else Diary.submit(e.target); });
document.addEventListener('change', async e => {
  const t = e.target, f = t.files?.[0]; if (!f) return;
  if (t.dataset.photo) { const id = t.dataset.photo; toast('Saving your photo…'); try { await Db.setPhoto(id, await Db.shrink(f)); toast('Your photo is saved'); const n = route(); if (n.id === id && n.name === 'r') recipe(id); } catch { toast("Couldn't read that photo. Try a JPEG or PNG."); } t.value = ''; }
  if (t.id === 'restore') { try { const d = JSON.parse(await f.text()); if (d.app !== 'la-popote' || !d.state) throw 0; Db.replace(d.state); await Db.restorePhotos(d.photos); wantAwake = S().awake; index(); badge(); closeSheet(); render(); toast('Backup restored'); } catch { toast("That isn't a La Popote backup file"); } t.value = ''; }
});

/* ---------- installing as an app, and photos for offline ---------- */
let prompt_ = null, off = { done: 0, all: 0, busy: false };
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const note = k => { try { return localStorage.getItem(k); } catch { return '1'; } }, setNote = k => { try { localStorage.setItem(k, '1'); } catch { /* fine */ } };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt_ = e; banner(); appBox(); });
addEventListener('appinstalled', () => { prompt_ = null; banner(); appBox(); toast('Installed. Find it with your other apps'); savePhotos(); });
function banner() {
  $('#inst')?.remove(); if (installed() || note('popote.noinstall') || !(prompt_ || isIOS) || route().name !== 'home') return;
  $('.hero')?.insertAdjacentHTML('afterend', `<div class="wrap" id="inst"><div class="box inst"><img src="icons/icon-192.png" alt="" width="52" height="52"><div><b>Install La Popote</b><p class="note">Opens like an app and works offline.</p></div><button class="btn d" data-act="install">Install</button><button class="ib" data-act="noinstall" aria-label="Not now">${ic('x')}</button></div></div>`);
}
const photoList = () => [...new Set([...BASE.map(r => r.img), ...Object.values(ING).map(d => d.img)].filter(p => p && LOCAL[p.k]).flatMap(p => [`img/${p.k}-250.jpg`, `img/${p.k}-500.jpg`]))];
async function savePhotos(force) {
  if (off.busy || !('caches' in window) || (!force && (!installed() || navigator.connection?.saveData))) return;
  off.busy = true; const l = photoList(); off.all = l.length; off.done = 0; let fail = false;
  try {
    const c = await caches.open('popote-photos-v1');
    for (let i = 0; i < l.length && !fail; i += 6) { await Promise.all(l.slice(i, i + 6).map(async u => { if (!(await c.match(u))) { const r = await fetch(u); if (!r.ok) throw Error(u); await c.put(u, r); } off.done++; })).catch(() => { fail = true; }); appBox(); }
    if (!fail) navigator.storage?.persist?.().catch(() => {});
  } catch { fail = true; }
  off.busy = false; appBox(fail);
}
function appBox(fail) {
  const b = $('#appbox'); if (!b) return; const full = off.all && off.done >= off.all;
  b.innerHTML = (installed() ? '<p class="note">Installed on this device.</p>' : `<div class="acts" style="margin-top:0"><button class="btn d" data-act="install">${ic('download')}Install on this device</button></div>`)
    + `<p class="note" style="margin:12px 0 8px">${off.busy ? `Saving photos, ${off.done} of ${off.all}…` : full ? 'Everything works offline on this device, photos included.' : fail ? "Couldn't save all the photos. Check your connection and try again." : 'Recipes, diary and list already work offline. Photos do too once you save them, about 8 MB.'}</p>${off.busy || full ? '' : `<button class="btn full" data-act="offline">${ic('download')}Save photos for offline</button>`}`;
}
async function countPhotos() { try { const c = await caches.open('popote-photos-v1'), have = new Set((await c.keys()).map(r => r.url)), l = photoList(); if (!off.busy) { off.all = l.length; off.done = l.filter(u => have.has(new URL(u, location.href).href)).length; } appBox(); } catch { /* no cache storage */ } }

/* ---------- router ---------- */
const route = () => { let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch { /* keep as is */ } const m = h.match(/^(r|cook|edit)-(.+)$/); return m ? { name: m[1], id: m[2] } : { name: ['saved', 'list', 'add', 'diary'].includes(h) ? h : 'home' }; };
const go = h => { location.hash = h; };
let cur = '';
function render() {
  const r = route(); document.body.classList.toggle('incook', r.name === 'cook'); document.body.classList.toggle('inrec', r.name === 'r'); document.title = 'La Popote'; closeSheet();
  ({ home, saved, list, add, diary: Diary.open, r: () => recipe(r.id), cook: () => cook(r.id), edit: () => edit(r.id) })[r.name]();
  const tab = { r: 'home', cook: 'home', edit: 'add' }[r.name] || r.name;
  document.querySelectorAll('#tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); setAwake();
}
addEventListener('scroll', () => { if (route().name === 'home' && cur === 'home') homeY = scrollY; }, { passive: true });
addEventListener('hashchange', () => { const y = homeY; lastRoute = 'in'; cur = ''; render(); const n = route().name; scrollTo({ top: n === 'home' ? y : 0, behavior: 'instant' }); cur = n; if (n !== 'home') view.focus({ preventScroll: true }); });

/* ---------- start ---------- */
(async () => {
  history.scrollRestoration = 'manual';
  try {
    const j = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.json(); };
    [ING, BASE, LOCAL] = await Promise.all([j('data/ingredients.json'), j('data/recipes.json'), j('img/manifest.json').catch(() => ({}))]);
    Db.load(); wantAwake = S().awake; index(); await Db.loadPhotos(); badge(); render(); cur = route().name; setTimeout(savePhotos, 4000);
  } catch (e) { console.error(e); view.innerHTML = `<div class="empty"><h2>The recipes didn't load</h2><p>${location.protocol === 'file:' ? 'Open the site through a web server, not by double-clicking the file. The README shows how.' : 'Check your connection, then reload the page.'}</p></div>`; }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
