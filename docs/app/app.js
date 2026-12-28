import * as E from './engine.js';
const { toDay, toIso, nice, isSchengen } = E;
const N = window.Native, demo = new URLSearchParams(location.search).has('demo');
const KEY = demo ? 'paperkin-demo' : 'paperkin';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
const COLORS = ['#6b1f2e', '#1d3461', '#1f4d3a', '#2a2a30', '#7a3e12', '#47306b'];
const CODES = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
const dn = new Intl.DisplayNames(['en'], { type: 'region' }), cname = c => dn.of(c);
const COUNTRIES = CODES.map(c => [c, cname(c)]).sort((a, b) => a[1].localeCompare(b[1]));
const WEB_PLANS = [{ id: 'yearly', price: '$9.99', trial: { numberOfUnits: 14, unitString: 'day' } }, { id: 'monthly', price: '$3.99', trial: null }];

let S = { v: 1, people: [], trips: [], docs: [], reminders: false, plus: false }, tab = 'home';
const TYPES = E.DOC_TYPES;

function valid(d) {
  if (!d || d.v !== 1 || ![d.people, d.trips, d.docs].every(Array.isArray)) return false;
  const ids = d.people.map(p => p.id);
  return d.people.every(p => typeof p.id === 'string' && /^\w+$/.test(p.id) && typeof p.name === 'string' && ['free', 'visa', 'exempt'].includes(p.schengen) && (!p.home || CODES.includes(p.home)))
    && d.trips.every(t => /^\w+$/.test(t.id) && CODES.includes(t.country) && !E.badTrip(t) && Array.isArray(t.people) && t.people.every(i => ids.includes(i)))
    && d.docs.every(x => /^\w+$/.test(x.id) && x.type in TYPES && toDay(x.expiry) !== null && ids.includes(x.person));
}
async function save() {
  const text = JSON.stringify(S);
  try { localStorage.setItem(KEY, text); } catch {}
  if (N.isApp) await N.save(text);
  reminders();
}
async function load() {
  let text = N.isApp ? await N.load() : null;
  if (!text) try { text = localStorage.getItem(KEY); } catch {}
  try { const d = JSON.parse(text); if (valid(d)) S = d; } catch {}
  if (demo && !S.people.length) S = sample();
}
function sample() {
  const t = today(), d = k => toIso(t + k);
  return { v: 1, reminders: false, plus: true, people: [
    { id: 'maya', name: 'Maya', home: 'AE', awayLimit: 180, schengen: 'free' },
    { id: 'tom', name: 'Tom', home: 'AE', awayLimit: 180, schengen: 'visa' },
    { id: 'leo', name: 'Leo', home: 'AE', awayLimit: 180, schengen: 'free' }],
  trips: [
    { id: 't1', country: 'ES', from: d(-128), to: d(-73), people: ['maya', 'leo'] },
    { id: 't2', country: 'IT', from: d(-30), to: d(-19), people: ['maya', 'tom', 'leo'] },
    { id: 't3', country: 'FR', from: d(24), to: d(37), people: ['maya', 'tom', 'leo'] },
    { id: 't4', country: 'TH', from: d(75), to: d(85), people: ['maya', 'tom', 'leo'] }],
  docs: [
    { id: 'd1', person: 'maya', type: 'passport', issued: d(-1500), expiry: d(2150) },
    { id: 'd2', person: 'tom', type: 'passport', issued: d(-900), expiry: d(2750) },
    { id: 'd3', person: 'leo', type: 'passport', issued: d(-1715), expiry: d(112) },
    { id: 'd4', person: 'tom', type: 'schengen-visa', issued: d(-40), expiry: d(140), days: 45 },
    { id: 'd5', person: 'maya', type: 'residence', expiry: d(410) }, { id: 'd6', person: 'tom', type: 'residence', expiry: d(410) },
    { id: 'd7', person: 'leo', type: 'residence', expiry: d(410) }, { id: 'd8', person: 'tom', type: 'licence', expiry: d(38) }] };
}

const person = id => S.people.find(p => p.id === id);
const cover = (p, s = '') => `<span class="cover ${s}" style="--c:${COLORS[S.people.indexOf(p) % COLORS.length]}" aria-hidden="true"><b>${esc([...p.name][0].toUpperCase())}</b></span>`;
const locked = p => !S.plus && !S.sample && S.people.indexOf(p) > 0;
const lens = { ok: 'Good to go', warn: 'Check first', stop: 'Do not book yet' };
const ICON = { ok: 'M5 11l4 4 8-9', warn: 'M11 5v7M11 16v.1', stop: 'M6 6l10 10M16 6L6 16' };
const icon = l => `<svg class="${l}" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${{ ok: 'Fine', warn: 'Caution', stop: 'Problem' }[l]}"><path d="${ICON[l]}"/></svg>`;
function verdict(trip, trips = S.trips) {
  const all = trips.some(t => t.id === trip.id) ? trips : [...trips, trip];
  const per = trip.people.map(person).filter(Boolean).map(p => locked(p) ? { p, locked: true, level: 'warn', items: [] } : { p, ...E.checkPerson(p, trip, all, S.docs) });
  const level = per.some(r => r.level === 'stop') ? 'stop' : per.some(r => r.level === 'warn') ? 'warn' : 'ok';
  return { per, level };
}
const inDays = k => k === 0 ? 'today' : k === 1 ? 'tomorrow' : k > 0 ? `in ${k > 730 ? n(Math.floor(k / 365.25), 'year') : k > 90 ? n(Math.round(k / 30.4), 'month') : n(k, 'day')}` : `${n(-k, 'day')} ago`;
const range = t => `${nice(toDay(t.from))} to ${nice(toDay(t.to))}`;

function strip(days, t) {
  let used = '', free = '';
  for (let i = 0; i < 180; i++) { const x = i * 2 + .5; (days.has(t - 179 + i)) ? used += `M${x} 0v30` : free += `M${x} 9v12`; }
  return `<svg class="strip" viewBox="0 0 360 30" preserveAspectRatio="none" aria-hidden="true"><path d="${free}" stroke="var(--tick)"/><path d="${used}" stroke="var(--act)" stroke-width="1.5"/></svg>`;
}
function home() {
  const t = today(), next = S.trips.filter(x => toDay(x.to) >= t).sort((a, b) => a.from < b.from ? -1 : 1);
  const checks = next.map(x => ({ x, v: verdict(x) })), due = S.docs.map(d => ({ d, s: E.docStatus(d, t) })).filter(o => o.s.level !== 'ok').sort((a, b) => a.s.left - b.s.left);
  const bad = checks.filter(c => c.v.level === 'stop').length, count = bad + due.length;
  const cards = S.people.filter(p => p.schengen !== 'exempt').map(p => {
    const past = new Set([...E.schengenDays(S.trips, p.id)].filter(d => d <= t)), used = E.usedOn(past, t);
    const here = past.has(t), stay = here ? null : E.longestStay(past, t);
    return `<div class="card"><div class="row">${cover(p)}<div class="grow"><h3>${esc(p.name)}</h3><div class="big">${Math.max(0, 90 - used)} days left</div></div><span class="small soft">${used} of 90 used</span></div>${strip(past, t)}<div class="ends small soft"><span>${nice(t - 179)}</span><span>Today</span></div>${here || stay === 90 - used ? '' : `<p class="small soft" style="margin:8px 0 0">Old trips are dropping out of the count, so a stay starting today could last ${n(stay, 'day')}.</p>`}</div>`;
  }).join('');
  return `${S.sample ? '<div class="card"><p class="small" style="margin:0">You are looking at an invented family.</p><button class="link" data-do="fresh">Clear it and start your own</button></div>' : ''}<h1>${count ? `${n(count, 'thing')} to sort out` : 'Everyone is clear to travel'}</h1>
  <p class="soft">${next.length ? `Next: ${esc(cname(next[0].country))}, ${toDay(next[0].from) <= t ? 'happening now' : inDays(toDay(next[0].from) - t)}.` : 'No trips planned yet.'}</p>
  <button class="btn" data-do="trip">Check a trip</button>
  ${count ? `<h2>Needs attention</h2><div class="list">${checks.filter(c => c.v.level === 'stop').map(({ x, v }) => `<button class="row" data-do="see" data-id="${x.id}">${icon('stop')}<span class="grow"><b>${esc(cname(x.country))} trip</b><br><span class="small soft">${esc(v.per.filter(r => r.level === 'stop').map(r => `${r.p.name}: ${r.items.find(i => i.level === 'stop').title}`).join('. '))}</span></span></button>`).join('')}${due.map(({ d, s }) => `<button class="row" data-do="doc" data-id="${d.id}">${icon(s.level)}<span class="grow"><b>${esc(person(d.person).name)}: ${TYPES[d.type].name}</b><br><span class="small soft">${s.left < 0 ? 'Expired' : 'Expires'} ${nice(toDay(d.expiry))}, ${inDays(s.left)}</span></span></button>`).join('')}</div>` : ''}
  ${cards ? `<h2>Schengen days today</h2>${cards}` : ''}`;
}
function trips() {
  const t = today(), row = x => { const v = verdict(x), past = toDay(x.to) < t;
    return `<button class="row" data-do="${past ? 'edit' : 'see'}" data-id="${x.id}"><span class="grow"><b>${esc(cname(x.country))}</b><br><span class="small soft">${range(x)}</span><span class="covers" style="margin-top:6px">${x.people.map(i => cover(person(i), 's')).join('')}</span></span>${past ? '' : `<span class="tag ${v.level}">${lens[v.level]}</span>`}</button>`; };
  const s = [...S.trips].sort((a, b) => a.from < b.from ? -1 : 1), up = s.filter(x => toDay(x.to) >= t), old = s.filter(x => toDay(x.to) < t).reverse();
  return `<h1>Trips</h1><p class="soft">Add past trips too. The Schengen count looks back 180 days.</p><button class="btn" data-do="trip">Add or check a trip</button>
  ${up.length ? `<h2>Coming up</h2><div class="list">${up.map(row).join('')}</div>` : ''}${old.length ? `<h2>Past</h2><div class="list">${old.map(row).join('')}</div>` : ''}`;
}
const STATUS = { free: 'Visits without a visa, 90-day limit', visa: 'Needs a Schengen visa', exempt: 'No Schengen limit' };
function family() {
  const t = today();
  return `<h1>Family</h1>${S.people.map(p => `<div class="card"><div class="row">${cover(p)}<div class="grow"><h3>${esc(p.name)}</h3><span class="small soft">${p.home ? 'Lives in ' + esc(cname(p.home)) + '. ' : ''}${STATUS[p.schengen]}</span></div><button class="link" data-do="person" data-id="${p.id}" aria-label="Edit ${esc(p.name)}">Edit</button></div>
  ${S.docs.filter(d => d.person === p.id).sort((a, b) => a.expiry < b.expiry ? -1 : 1).map(d => { const s = E.docStatus(d, t); return `<button class="why row" style="width:100%" data-do="doc" data-id="${d.id}"><span class="grow"><b>${TYPES[d.type].name}</b><span class="small soft">${nice(toDay(d.expiry))}</span></span><span class="tag ${s.level}">${s.left < 0 ? 'Expired' : inDays(s.left)}</span></button>`; }).join('')}
  <button class="link" data-do="doc" data-person="${p.id}">Add a document</button></div>`).join('')}<button class="btn alt" data-do="person">Add a family member</button>`;
}
function more() {
  return `<h1>More</h1><div class="list">
  <button data-do="plus"><b>Paperkin Plus</b><br><span class="small soft">${S.plus ? 'Active. Thank you.' : 'Check trips for the whole family'}</span></button>
  <label class="row"><span class="grow"><b>Expiry reminders</b><br><span class="small soft">${N.isApp ? 'Sent by this iPhone, even offline' : 'Work in the iPhone app'}</span></span><input type="checkbox" id="rem" style="width:24px;height:24px;accent-color:var(--act)" ${S.reminders ? 'checked' : ''} ${N.isApp ? '' : 'disabled'}></label>
  <button data-do="report"><b>Export travel record</b><br><span class="small soft">Every trip and day count, as a spreadsheet file</span></button></div>
  <h2>Your data</h2><p class="soft">Everything stays on this device. Paperkin has no account and no server, and never asks for document numbers.</p>
  <div class="list"><button data-do="backup"><b>Save a backup</b></button><button data-do="restoreFile"><b>Restore from a backup</b></button><button data-do="wipe" class="stop"><b>Delete everything</b></button></div><input type="file" id="file" accept=".json,application/json" hidden>
  <h2>How it counts</h2><div class="card small"><p>Schengen: up to 90 days in any 180. The days you arrive and leave both count.</p><p>Passport: issued under 10 years before you arrive, and valid three months after you leave.</p><p>Time away: every day of back-to-back trips, both travel days included.</p><p>Not covered: transit visas, country-by-country visa rules, and older bilateral agreements that some countries still honour.</p>
  <p>Paperkin is a planning aid, not legal advice. Border officers decide. Rules last checked 29 December 2026.</p>
  <p><a href="https://home-affairs.ec.europa.eu/policies/schengen/schengen-visas/short-stay-calculator_en" target="_blank" rel="noopener">EU short-stay calculator</a><br><a href="https://europa.eu/youreurope/citizens/travel/entry-exit/non-eu-nationals" target="_blank" rel="noopener">EU passport rules</a><br><a href="https://u.ae/en/information-and-services/visa-and-emirates-id/residence-visas/visa-rules-for-uae-residence-visa-holders-travelling-abroad" target="_blank" rel="noopener">UAE time-away rule</a></p></div>
  <p class="small"><a href="${SITE}privacy.html" target="_blank" rel="noopener">Privacy</a> &nbsp; <a href="${SITE}terms.html" target="_blank" rel="noopener">Terms</a> &nbsp; <a href="${SITE}support.html" target="_blank" rel="noopener">Support</a></p>`;
}
const SITE = 'https://jaybaner.github.io/paperkin/';
function welcome() {
  return `<div class="covers" style="margin:26px 0 22px">${COLORS.slice(0, 3).map(c => `<span class="cover" style="--c:${c}"><b></b></span>`).join('')}</div><h1>Can we all take this trip?</h1>
  <p class="soft">Paperkin checks everyone’s Schengen days, passport dates and residence permits before you book.</p>
  <button class="btn" data-do="person">Start with yourself</button><button class="btn alt" data-do="sample">Look around with a sample family</button><p class="small soft" style="margin-top:16px">No account. Nothing leaves your phone.</p>`;
}
const TABS = [['home', 'Home', 'M4 11l8-7 8 7v9H4z'], ['trips', 'Trips', 'M3 14l18-7-5 13-4-6z'], ['family', 'Family', 'M6 3h12v18H6zM12 9.5a2 2 0 100 4 2 2 0 000-4z'], ['more', 'More', 'M5 7h14M5 12h14M5 17h14']];
function draw(focus) {
  const on = S.people.length > 0;
  $('#view').innerHTML = on ? { home, trips, family, more }[tab]() : welcome();
  $('#tabs').hidden = !on;
  $('#tabs').innerHTML = TABS.map(([k, l, d]) => `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>${l}</button>`).join('');
  if (focus) { scrollTo(0, 0); $('#view').focus({ preventScroll: true }); }
}
let tt; const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); };
const sheet = html => { const d = $('#sheet'); d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; return d; };
const close = () => $('#sheet').close();
const top = t => `<div class="top"><h2>${t}</h2><button type="button" class="link" data-do="close">Close</button></div>`;
const optC = (sel, blank) => (blank ? `<option value="">${blank}</option>` : '') + COUNTRIES.map(([c, l]) => `<option value="${c}" ${c === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
const opt = (o, sel) => Object.entries(o).map(([k, l]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
const dropBtn = (kind, id) => id ? `<button type="button" class="btn bad" data-do="drop" data-kind="${kind}" data-id="${id}">Delete</button>` : '';

function personForm(id) {
  if (!id && S.people.length && !S.plus) return plusSheet('Adding family members is part of Paperkin Plus.');
  const p = person(id) || { name: '', home: '', awayLimit: '', schengen: 'free' };
  sheet(`<form data-form="person" data-id="${id || ''}" novalidate>${top(id ? 'Edit ' + esc(p.name) : S.people.length ? 'Add a family member' : 'About you')}
  <label class="f">First name<input name="name" value="${esc(p.name)}" maxlength="30" autocomplete="off"></label>
  <label class="f">Lives in<select name="home">${optC(p.home, 'Choose a country')}</select></label>
  <label class="f">Schengen status<select name="schengen">${opt(STATUS, p.schengen)}</select><small>Choose “No Schengen limit” for EU, Icelandic, Liechtenstein, Norwegian or Swiss citizens, and for people living in the area.</small></label>
  <label class="f">Longest time away allowed, in days<input name="awayLimit" inputmode="numeric" value="${esc(p.awayLimit)}" placeholder="Leave empty for no limit"><small id="hint"></small></label>
  <p class="err" role="alert"></p><button class="btn">Save</button>${dropBtn('person', id)}</form>`);
  const f = $('#sheet form'), hint = first => { const ae = f.home.value === 'AE'; $('#hint').textContent = ae ? 'UAE residence visas usually lapse after more than 180 days away. Golden, Green and some other visas are exempt: leave this empty for those.' : 'Some residence permits lapse after a long absence. Check yours and enter its limit.'; if (ae && !first && !f.awayLimit.value) f.awayLimit.value = 180; };
  f.home.onchange = () => hint(); hint(true);
}
function tripForm(id, preset) {
  const t = S.trips.find(x => x.id === id) || preset || { country: '', from: '', to: '', people: S.people.filter(p => !locked(p)).map(p => p.id) };
  sheet(`<form data-form="trip" data-id="${id || ''}" novalidate>${top(id ? 'Edit trip' : 'Check a trip')}
  <label class="f">Where to<select name="country">${optC(t.country, 'Choose a country')}</select></label>
  <div class="two"><label class="f">Arrive<input type="date" name="from" value="${t.from}"></label><label class="f">Leave<input type="date" name="to" value="${t.to}"></label></div>
  <fieldset><legend>Who is going</legend>${S.people.map(p => `<label class="chk"><input type="checkbox" name="people" value="${p.id}" ${t.people.includes(p.id) ? 'checked' : ''}>${cover(p, 's')}<span>${esc(p.name)}</span></label>`).join('')}</fieldset>
  <label class="chk"><input type="checkbox" name="excluded" ${t.excluded ? 'checked' : ''}><span class="small">This stay was on a residence permit or long-stay visa, so it does not count towards the 90 days</span></label>
  <p class="err" role="alert"></p><button class="btn">${id ? 'Save and check' : 'Check this trip'}</button>${dropBtn('trip', id)}</form>`);
}
function docForm(id, who) {
  const d = S.docs.find(x => x.id === id) || { person: who, type: 'passport', issued: '', expiry: '', days: '' };
  sheet(`<form data-form="doc" data-id="${id || ''}" novalidate>${top(id ? 'Edit document' : 'Add a document')}
  <label class="f">Whose<select name="person">${opt(Object.fromEntries(S.people.map(p => [p.id, p.name])), d.person)}</select></label>
  <label class="f">Document<select name="type">${opt(Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v.name])), d.type)}</select></label>
  <div class="two"><label class="f" id="iss"><span></span><input type="date" name="issued" value="${d.issued || ''}"></label><label class="f">Expires<input type="date" name="expiry" value="${d.expiry}"></label></div>
  <label class="f" id="dur">Duration of stay, in days<input name="days" inputmode="numeric" value="${esc(d.days)}"><small>Printed on the visa sticker.</small></label>
  <p class="small soft">Dates only. Please do not enter document numbers.</p><p class="err" role="alert"></p><button class="btn">Save</button>${dropBtn('doc', id)}</form>`);
  const f = $('#sheet form'), sync = () => { const v = f.type.value; $('#iss span').textContent = v === 'schengen-visa' ? 'Valid from' : 'Issued'; $('#dur').hidden = v !== 'schengen-visa'; };
  f.type.onchange = sync; sync();
}
let draft = null;
function result(trip, saved) {
  draft = trip; const v = verdict(trip);
  sheet(`<div class="in">${top(esc(cname(trip.country)))}<p class="soft">${range(trip)}, ${n(toDay(trip.to) - toDay(trip.from) + 1, 'day')}</p><div class="stamp ${v.level}">${lens[v.level]}</div>
  ${v.per.map(r => `<div class="card"><div class="row" style="margin-bottom:12px">${cover(r.p)}<h3 class="grow">${esc(r.p.name)}</h3><span class="tag ${r.level}">${r.locked ? 'Not checked' : lens[r.level]}</span></div>${r.locked ? `<button class="link" data-do="plus">Check ${esc(r.p.name)} with Plus</button>` : r.items.sort((a, b) => 'stop warn ok'.split(' ').indexOf(a.level) - 'stop warn ok'.split(' ').indexOf(b.level)).map(i => `<div class="why">${icon(i.level)}<div><b>${esc(i.title)}</b><span class="small soft">${esc(i.detail)}</span></div></div>`).join('')}</div>`).join('')}
  ${isSchengen(trip.country) ? '' : `<p class="small soft">Paperkin does not check visa rules for ${esc(cname(trip.country))}. Look those up before you book.</p>`}
  ${saved ? '' : '<button class="btn" data-do="keep">Save this trip</button>'}<button class="btn alt" data-do="change" data-id="${saved ? trip.id : ''}">Change the trip</button></div>`);
}
let plans = WEB_PLANS, pick = null;
async function plusSheet(why) {
  if (S.plus && !demo) return sheet(`<div class="in">${top('Paperkin Plus')}<p>Your plan is active.</p>${N.isApp ? '<button class="btn alt" data-do="manage">Manage or cancel</button>' : ''}</div>`);
  if (N.isApp) { try { plans = await N.products(); } catch { plans = []; } }
  plans = [...plans].sort((a, b) => /yearly/.test(a.id) ? -1 : 1); pick = plans[0]?.id; drawPlus(why);
}
function drawPlus(why) {
  const cur = plans.find(p => p.id === pick), yr = p => /yearly/.test(p.id), tr = p => p?.trial ? `${p.trial.numberOfUnits} ${p.trial.unitString}${p.trial.numberOfUnits === 1 ? '' : 's'}` : '';
  sheet(`<div class="in">${top('Paperkin Plus')}${why ? `<p>${esc(why)}</p>` : ''}<p>Check every trip for the whole family, with no limit on people, and export a full travel record.</p>
  ${plans.length ? plans.map(p => `<button class="plan" data-do="pick" data-id="${p.id}" aria-pressed="${p.id === pick}"><span><b>${yr(p) ? 'Yearly' : 'Monthly'}</b><br><span class="small soft">${p.trial ? `First ${tr(p)} free` : 'Cancel any time'}</span></span><span class="big">${esc(p.price)}<span class="small soft" style="font-weight:400">/${yr(p) ? 'year' : 'month'}</span></span></button>`).join('') : '<p class="err">The App Store could not be reached. Check your connection and try again.</p>'}
  ${cur ? `<button class="btn" data-do="buy">${cur.trial ? `Try ${tr(cur)} free` : 'Subscribe'}</button><p class="small soft" style="margin-top:12px">${cur.trial ? `Free for ${tr(cur)}, then ` : ''}${esc(cur.price)} per ${yr(cur) ? 'year' : 'month'}. Renews automatically until cancelled in your App Store settings at least 24 hours before the period ends.</p>` : ''}
  ${N.isApp ? '' : '<p class="small"><b>This is the web demo. No payment is taken.</b></p>'}
  <button class="link" data-do="restore">Restore purchases</button><p class="small soft">If you stop, your saved people, trips and documents stay readable. Checks go back to one person.</p><p class="small"><a href="${SITE}terms.html" target="_blank" rel="noopener">Terms</a> &nbsp; <a href="${SITE}privacy.html" target="_blank" rel="noopener">Privacy</a></p></div>`);
}
async function out(name, text, type) {
  if (N.isApp) return N.share(name, text).catch(() => {});
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
}
export function csv(state = S) {
  const q = v => { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
  const rows = [['Traveller', 'Country', 'Arrived', 'Left', 'Days', 'Counts towards Schengen 90']];
  for (const p of state.people) for (const t of state.trips.filter(t => t.people.includes(p.id)).sort((a, b) => a.from < b.from ? -1 : 1))
    rows.push([p.name, cname(t.country), t.from, t.to, toDay(t.to) - toDay(t.from) + 1, p.schengen !== 'exempt' && !t.excluded ? E.schengenDays([t], p.id).size : 0]);
  return rows.map(r => r.map(q).join(',')).join('\r\n');
}
function reminders() {
  if (!N.isApp) return;
  const t = today(), list = S.reminders ? S.docs.flatMap(d => E.reminderDays(d, t).map(r => { const x = new Date(r.day * 864e5);
    return { day: r.day, at: new Date(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate(), 9), title: `${person(d.person).name}: ${TYPES[d.type].name.toLowerCase()}`, body: `Expires in ${n(r.before, 'day')}, on ${nice(toDay(d.expiry))}.` }; })).sort((a, b) => a.day - b.day).slice(0, 60) : [];
  N.setReminders(list).catch(() => {});
}
const num = v => v.trim() === '' ? '' : /^\d{1,4}$/.test(v.trim()) && +v > 0 ? +v : null;

const act = {
  close, trip: () => tripForm(), person: e => personForm(e.dataset.id), doc: e => docForm(e.dataset.id, e.dataset.person),
  see: e => result(S.trips.find(t => t.id === e.dataset.id), true), edit: e => tripForm(e.dataset.id),
  change: e => tripForm(e.dataset.id, draft), plus: () => plusSheet(), pick: e => { pick = e.dataset.id; drawPlus(); },
  async keep() { S.trips.push(draft); await save(); close(); tab = 'trips'; draw(true); toast('Trip saved'); },
  async sample() { if (!N.isApp && !demo) { location.search = '?demo=1'; return; } S = { ...sample(), plus: S.plus, sample: true }; await save(); draw(true); },
  async drop(e) {
    if (!e.dataset.sure) { e.dataset.sure = 1; e.textContent = e.dataset.kind === 'person' ? 'Tap again to delete with their documents' : 'Tap again to delete'; return; }
    const { kind, id } = e.dataset;
    if (kind === 'person') { S.people = S.people.filter(p => p.id !== id); S.docs = S.docs.filter(d => d.person !== id); S.trips = S.trips.map(t => ({ ...t, people: t.people.filter(i => i !== id) })).filter(t => t.people.length); }
    else S[kind + 's'] = S[kind + 's'].filter(x => x.id !== id);
    await save(); close(); draw(); toast('Deleted');
  },
  async wipe(e) { if (!e.dataset.sure) { e.dataset.sure = 1; e.innerHTML = '<b>Tap again to delete everything</b>'; return; } S = { v: 1, people: [], trips: [], docs: [], reminders: false, plus: S.plus }; tab = 'home'; await save(); draw(true); },
  async fresh() { S = { v: 1, people: [], trips: [], docs: [], reminders: false, plus: S.plus }; await save(); draw(true); personForm(); },
  report: () => S.plus ? out('Paperkin travel record.csv', csv(), 'text/csv') : plusSheet('The travel record is part of Paperkin Plus.'),
  backup: () => out('Paperkin backup.json', JSON.stringify({ ...S, plus: false }), 'application/json'),
  restoreFile: () => $('#file').click(),
  async buy(e) {
    if (!N.isApp) { S.plus = true; await save(); close(); draw(); return toast('Plus is on in this demo'); }
    e.disabled = true;
    try { S.plus = await N.buy(pick); await save(); if (S.plus) { close(); draw(); toast('Plus is on'); } else { e.disabled = false; toast('Your purchase is waiting for approval'); } }
    catch { e.disabled = false; toast('Purchase not completed. You were not charged.'); }
  },
  async restore() { if (!N.isApp) return toast('Works in the iPhone app'); try { S.plus = await N.restore(); await save(); draw(); if (S.plus) close(); toast(S.plus ? 'Plus restored' : 'No active plan found on this Apple Account'); } catch { toast('Could not reach the App Store'); } },
  manage: () => N.manage()
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; return draw(true); }
  const b = e.target.closest('[data-do]'); if (b) act[b.dataset.do](b);
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, id = f.dataset.id, fail = m => { f.querySelector('.err').textContent = m; };
  if (f.dataset.form === 'person') {
    const name = f.name.value.trim(), awayLimit = num(f.awayLimit.value);
    if (!name) return fail('Add a first name.');
    if (awayLimit === null) return fail('Time away must be a whole number of days, or empty.');
    const p = { id: id || uid(), name, home: f.home.value, schengen: f.schengen.value, awayLimit };
    id ? S.people = S.people.map(x => x.id === id ? p : x) : S.people.push(p);
    const first = !id && S.people.length === 1; await save(); draw(first);
    if (first) { docForm(null, p.id); return toast('Now add your passport dates'); } close(); return toast('Saved');
  }
  if (f.dataset.form === 'trip') {
    const people = [...f.querySelectorAll('[name=people]:checked')].map(x => x.value), t = { id: id || uid(), country: f.country.value, from: f.from.value, to: f.to.value, people };
    if (f.excluded.checked) t.excluded = true;
    if (!t.country) return fail('Choose a country.');
    if (toDay(t.from) === null || toDay(t.to) === null) return fail('Add both dates.');
    if (t.to < t.from) return fail('The leaving date is before the arrival date.');
    if (toDay(t.to) - toDay(t.from) > 3660) return fail('That is more than ten years. Check the dates.');
    if (!people.length) return fail('Choose who is going.');
    if (id) { S.trips = S.trips.map(x => x.id === id ? t : x); await save(); draw(); return result(t, true); }
    if (toDay(t.to) < today()) { S.trips.push(t); await save(); close(); tab = 'trips'; draw(); return toast('Past trip added'); }
    return result(t, false);
  }
  const d = { id: id || uid(), person: f.person.value, type: f.type.value, issued: f.issued.value, expiry: f.expiry.value };
  if (toDay(d.expiry) === null) return fail('Add the expiry date.');
  if (d.issued && d.issued >= d.expiry) return fail('The first date must be before the expiry date.');
  if (d.type === 'schengen-visa') { d.days = num(f.days.value); if (d.days === null || d.days > 90) return fail('Duration of stay is a number from 1 to 90.'); }
  id ? S.docs = S.docs.map(x => x.id === id ? d : x) : S.docs.push(d);
  if (N.isApp && !S.asked) { S.asked = true; S.reminders = await N.askReminders().catch(() => false); }
  await save(); close(); draw(); toast('Saved');
});
document.addEventListener('change', async e => {
  if (e.target.id === 'rem') { S.reminders = e.target.checked && await N.askReminders().catch(() => false); if (e.target.checked && !S.reminders) toast('Allow notifications for Paperkin in iPhone Settings'); e.target.checked = S.reminders; await save(); }
  if (e.target.id === 'file' && e.target.files[0]) {
    try { const d = JSON.parse(await e.target.files[0].text()); if (!valid(d)) throw 0; S = { ...d, plus: S.plus, reminders: S.reminders }; await save(); draw(true); toast('Backup restored'); } catch { toast('That is not a Paperkin backup'); }
    e.target.value = '';
  }
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') close(); });
async function refreshPlus() { if (!N.isApp) return; try { const p = await N.plus(); if (p !== S.plus) { S.plus = p; await save(); draw(); } } catch {} }
let shown = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshPlus(); if (today() !== shown) { shown = today(); draw(); } } });
await load(); $('#demo').hidden = !demo; draw(); refreshPlus(); if (N.isApp) N.onChange(refreshPlus);
