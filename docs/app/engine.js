// Paperkin date engine. Pure functions, no storage and no network.
// Dates are ISO strings (YYYY-MM-DD) outside, whole day numbers inside, so
// time zones and daylight saving can never move a day.

export const toDay = iso => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const back = new Date(t).toISOString().slice(0, 10);
  return back === iso ? t / 864e5 : null;
};
export const toIso = day => new Date(day * 864e5).toISOString().slice(0, 10);

// Calendar months, clamped to the end of a shorter month (30 Nov + 3 = 28 Feb).
export const addMonths = (day, n) => {
  const d = new Date(day * 864e5), want = d.getUTCDate();
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(want, last));
  return t.getTime() / 864e5;
};

export const LIMIT = 90, WINDOW = 180;

// Countries whose stays count together, with the first day they count.
const OLD = '2000-01-01';
export const SCHENGEN = {
  AT: OLD, BE: OLD, BG: '2024-03-31', HR: '2023-01-01', CZ: OLD, DK: OLD, EE: OLD, FI: OLD,
  FR: OLD, DE: OLD, GR: OLD, HU: OLD, IS: OLD, IT: OLD, LV: OLD, LI: OLD, LT: OLD, LU: OLD,
  MT: OLD, NL: OLD, NO: OLD, PL: OLD, PT: OLD, RO: '2024-03-31', SK: OLD, SI: OLD, ES: OLD,
  SE: OLD, CH: OLD
};
export const isSchengen = c => c in SCHENGEN;

const goes = (trip, id) => trip.people.includes(id);
export const badTrip = t => {
  const a = toDay(t.from), b = toDay(t.to);
  return a === null || b === null || b < a;
};

// Every distinct day a person spent in the area. Entry and exit both count,
// and a day shared by two trips counts once.
export function schengenDays(trips, id) {
  const days = new Set();
  for (const t of trips) {
    if (!goes(t, id) || !isSchengen(t.country) || t.excluded || badTrip(t)) continue;
    const start = Math.max(toDay(t.from), toDay(SCHENGEN[t.country]));
    for (let d = start; d <= toDay(t.to); d++) days.add(d);
  }
  return days;
}
export function usedOn(days, day) {
  let n = 0;
  for (let d = day - WINDOW + 1; d <= day; d++) if (days.has(d)) n++;
  return n;
}
// First day in [a, b] on which more than 90 of the last 180 days were used.
export function firstOverstay(days, a, b) {
  for (let d = a; d <= b; d++) if (usedOn(days, d) > LIMIT) return d;
  return null;
}
// Longest unbroken stay starting on `start`. Later trips already planned are
// respected: staying longer must not break them either.
export function longestStay(days, start) {
  const set = new Set(days);
  const later = [...days].filter(d => d > start);
  const horizon = later.length ? Math.max(...later) : start;
  let n = 0;
  for (let d = start; n < LIMIT; d++) {
    const had = set.has(d);
    set.add(d);
    if (firstOverstay(set, d, Math.max(d, Math.min(horizon, d + WINDOW))) !== null) {
      if (!had) set.delete(d);
      break;
    }
    n++;
  }
  return n;
}
// Earliest start on or after `from` that allows a stay of `length` days.
export function earliestStart(days, from, length) {
  if (length > LIMIT) return null;
  const last = days.size ? Math.max(from, ...days) : from;
  for (let d = from; d <= last + WINDOW + 1; d++) if (longestStay(days, d) >= length) return d;
  return null;
}

// Unbroken time away from the home country that contains this trip. Trips join
// up when the next begins on or before the day after the last one ends. Both
// travel days are counted, which is the cautious way to do it.
export function absence(trips, id, home, trip) {
  const away = trips.filter(t => goes(t, id) && t.country !== home && !badTrip(t))
    .map(t => [toDay(t.from), toDay(t.to)]).sort((x, y) => x[0] - y[0]);
  let cur = null; const runs = [];
  for (const [a, b] of away) {
    if (cur && a <= cur[1] + 1) cur[1] = Math.max(cur[1], b);
    else runs.push(cur = [a, b]);
  }
  const a = toDay(trip.from), run = runs.find(r => r[0] <= a && a <= r[1]);
  return run ? { from: run[0], to: run[1], days: run[1] - run[0] + 1 } : null;
}

const nice = d => new Date(d * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export { nice };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// One traveller, one trip. `trips` must include the trip itself.
// Returns { level: 'ok' | 'warn' | 'stop', items: [{ level, title, detail }] }
export function checkPerson(person, trip, trips, docs) {
  const items = [], add = (level, title, detail) => items.push({ level, title, detail });
  const a = toDay(trip.from), b = toDay(trip.to), mine = docs.filter(d => d.person === person.id);
  const zone = isSchengen(trip.country), limited = zone && person.schengen !== 'exempt' && !trip.excluded;

  if (limited) {
    const all = schengenDays(trips, person.id), over = firstOverstay(all, a, b);
    if (over !== null) {
      const others = schengenDays(trips.filter(t => t.id !== trip.id), person.id);
      const stay = longestStay(others, a), next = earliestStart(others, a, b - a + 1);
      add('stop', `Over the 90-day limit from ${nice(over)}`,
        (stay > 0 ? `Arriving ${nice(a)}, the longest stay is ${plural(stay, 'day')}, to ${nice(a + stay - 1)}.` : `No days are available on ${nice(a)}.`) +
        (next !== null && next !== a ? ` The full trip fits if it starts ${nice(next)}.` : b - a + 1 > LIMIT ? ' No short stay can be longer than 90 days.' : ''));
    } else {
      let peak = 0; for (let d = a; d <= b; d++) peak = Math.max(peak, usedOn(all, d));
      const spare = LIMIT - peak;
      add(spare < 7 ? 'warn' : 'ok', `${plural(spare, 'Schengen day')} to spare`,
        `At most ${peak} of 90 days are used during this trip.` + (spare < 7 ? ' A delayed flight could use these up.' : ''));
      // The trip itself may be fine but push a later planned one over.
      const later = firstOverstay(all, b + 1, b + WINDOW);
      if (later !== null) add('warn', 'Clashes with a later trip', `With this trip added, a trip you have already saved goes over 90 days on ${nice(later)}.`);
    }
    if (person.schengen === 'visa') {
      const visas = mine.filter(d => d.type === 'schengen-visa');
      const v = visas.find(d => toDay(d.expiry) >= b && (!d.issued || toDay(d.issued) <= a));
      if (!visas.length) add('stop', 'No Schengen visa saved', 'This traveller is marked as needing one. Add it under Family.');
      else if (!v) add('stop', 'Visa does not cover these dates', 'The whole stay, both travel days included, must fall inside the visa dates.');
      else if (!v.issued) add('warn', 'Visa start date missing', 'Add the first valid day so the whole trip can be checked.');
      else if (!v.days) add('warn', 'Visa day allowance missing', 'Add the “duration of stay” printed on the visa.');
      else {
        let n = 0; const s = toDay(v.issued), e = toDay(v.expiry);
        // Count only up to the end of this trip: later plans are judged on their own check.
        for (const d of schengenDays(trips, person.id)) if (d >= s && d <= Math.min(e, b)) n++;
        if (n > v.days) add('stop', `Visa allows ${plural(+v.days, 'day')}, this needs ${n}`, 'Counts every day used on this visa up to the end of the trip.');
        else add('ok', 'Visa covers the trip', `${n} of ${v.days} visa days used by the end of it.`);
      }
    }
  }

  const passports = mine.filter(d => d.type === 'passport').map(p => passportResult(p, a, b, zone && person.schengen !== 'exempt'));
  if (!passports.length) add('warn', 'No passport saved', 'Add its expiry date to check it against this trip.');
  else {
    const rank = { ok: 0, warn: 1, stop: 2 };
    const best = passports.sort((x, y) => rank[x.level] - rank[y.level])[0];
    add(best.level, best.title, best.detail);
  }

  if (person.home) {
    const permits = mine.filter(d => d.type === 'residence');
    if (permits.length) {
      const last = Math.max(...permits.map(d => toDay(d.expiry)));
      if (last < b) add('stop', 'Residence permit ends before you are back', `It expires ${nice(last)}. The trip ends ${nice(b)}.`);
      else if (last < b + 30) add('warn', 'Residence permit ends soon after', `It expires ${nice(last)}, ${plural(last - b, 'day')} after the trip.`);
      else add('ok', 'Residence permit is valid on return', `It expires ${nice(last)}.`);
    }
    if (person.awayLimit) {
      const run = absence(trips, person.id, person.home, trip), lim = +person.awayLimit;
      if (run) {
        const facts = `${plural(run.days, 'day')} away without a break, limit ${lim}.`;
        if (run.days > lim) add('stop', 'Away from home too long', `${facts} Be back by ${nice(run.from + lim - 1)} to keep the permit safe.`);
        else if (run.days > lim - 30) add('warn', 'Close to the time-away limit', facts);
        else add('ok', 'Time away is within the limit', facts);
      }
    }
  }
  const level = items.some(i => i.level === 'stop') ? 'stop' : items.some(i => i.level === 'warn') ? 'warn' : 'ok';
  return { level, items };
}

function passportResult(p, a, b, schengenRules) {
  const exp = toDay(p.expiry), iss = toDay(p.issued);
  if (exp < b) return { level: 'stop', title: 'Passport expires before the trip ends', detail: `It expires ${nice(exp)}.` };
  if (schengenRules) {
    const need = addMonths(b, 3);
    if (exp < need) return { level: 'stop', title: 'Passport too close to expiry', detail: `Schengen entry needs it valid to ${nice(need)}, three months after you leave. It expires ${nice(exp)}.` };
    if (iss === null) return { level: 'warn', title: 'Passport issue date missing', detail: 'It must be under 10 years old on the day you arrive. Add the issue date to check.' };
    if (a >= addMonths(iss, 120)) return { level: 'stop', title: 'Passport is over 10 years old', detail: `Issued ${nice(iss)}. Schengen entry needs one issued within 10 years, even if it has not expired.` };
    return { level: 'ok', title: 'Passport meets the Schengen rules', detail: `Valid to ${nice(exp)}.` };
  }
  if (exp < addMonths(a, 6)) return { level: 'warn', title: 'Under six months left on the passport', detail: `It expires ${nice(exp)}. Many countries ask for six months on arrival, so check the rule for this one.` };
  return { level: 'ok', title: 'Passport has six months or more', detail: `Valid to ${nice(exp)}.` };
}

// Days before expiry at which each kind of document should be dealt with.
export const DOC_TYPES = {
  passport: { name: 'Passport', lead: 270 },
  residence: { name: 'Residence permit', lead: 60 },
  'schengen-visa': { name: 'Schengen visa', lead: 45 },
  visa: { name: 'Other visa', lead: 45 },
  id: { name: 'National ID', lead: 60 },
  licence: { name: 'Driving licence', lead: 45 },
  insurance: { name: 'Insurance', lead: 30 },
  other: { name: 'Other document', lead: 30 }
};
export function docStatus(doc, today) {
  const left = toDay(doc.expiry) - today, lead = DOC_TYPES[doc.type].lead;
  return { left, renewBy: toDay(doc.expiry) - lead, level: left < 0 ? 'stop' : left <= lead ? 'warn' : 'ok' };
}
// Reminder days still in the future: when to start renewing, then 30, 7 and 1 days before.
export function reminderDays(doc, today) {
  const e = toDay(doc.expiry), lead = DOC_TYPES[doc.type].lead;
  return [...new Set([lead, 30, 7, 1])].map(n => ({ day: e - n, before: n })).filter(r => r.day > today);
}
