// Lecture d'un programme d'entraînement : texte, tableau, CSV, Excel, calendrier (.ics) ou PDF.
// Tout se passe sur l'appareil. Résultat : { seances: [{ s: semaine (0…), j: jour (0 = lundi), type, km, min, surf, note }], dates, ignore }
const Lecture = (() => {
  const net = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const JOURS = [['lundi', 'monday'], ['mardi', 'tuesday'], ['mercredi', 'wednesday'], ['jeudi', 'thursday'], ['vendredi', 'friday'], ['samedi', 'saturday'], ['dimanche', 'sunday']];
  const ABR = { lun: 0, mon: 0, mar: 1, tue: 1, tues: 1, mer: 2, wed: 2, jeu: 3, thu: 3, thur: 3, thurs: 3, ven: 4, fri: 4, sam: 5, sat: 5, dim: 6, sun: 6 };
  const jourDe = c => { const t = net(c).trim().replace(/[.:]$/, ''); const i = JOURS.findIndex(j => j.includes(t)); return i >= 0 ? i : ABR[t] ?? -1; };
  const SEM = /(?:^|[\s|(])(?:semaines?|sem\.?|weeks?|wk)\s*(?:n[o°]\s*)?(\d{1,2})(?:\s*(?:-|–|a|au|et|to)\s*(?:semaine\s*)?(\d{1,2})(?!\d|\s*(?:km|min|h\b|mi|x|[a-z])))?/;
  const SEM2 = /^\s*[sw]\s?(\d{1,2})\b(?!\s*(?:km|min|x))/;
  const MOIS = ['jan', 'fev|feb', 'mars|mar(?=[. ])|march', 'avr|apr', 'mai|may', 'juin|june|jun', 'juil|july|jul', 'aou|aug', 'sep', 'oct', 'nov', 'dec'];
  const p2 = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => { const x = new Date(y, m - 1, d); return x.getMonth() === m - 1 && x.getDate() === d ? `${y}-${p2(m)}-${p2(d)}` : null; };
  const dt = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
  const deIso = x => iso(x.getFullYear(), x.getMonth() + 1, x.getDate());
  // date écrite dans un texte : { date, i, n } (position et longueur)
  function dateDe(t0) {
    const t = net(t0), auj = new Date(); let m, d;
    const an = (mo, j) => { let y = auj.getFullYear(); const x = new Date(y, mo - 1, j); if (x < new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() - 60)) y++; return y; };
    if ((m = t.match(/\b(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/))) d = iso(+m[1], +m[2], +m[3]);
    else if ((m = t.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d|\d\d)\b/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; d = +m[2] > 12 ? iso(y, +m[1], +m[2]) : iso(y, +m[2], +m[1]); }
    else for (let k = 0; k < 12 && !d; k++) {
      if ((m = t.match(new RegExp(`\\b(\\d{1,2})(?:er)?\\s+(?:${MOIS[k]})[a-z]*\\.?(?:\\s+(20\\d\\d))?`)))) d = iso(+(m[2] || an(k + 1, +m[1])), k + 1, +m[1]);
      else if ((m = t.match(new RegExp(`\\b(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?\\b`))) && new RegExp(`^(?:${MOIS[k]})`).test(m[0] + ' ')) d = iso(+(m[2] || an(k + 1, +m[1])), k + 1, +m[1]);
      else m = null;
    }
    return d ? { date: d, i: m.index, n: m[0].length } : null;
  }
  // ---- une séance ----
  const TYPES = [
    ['course', /\b(course|courir|cours\b|footing|jog\w*|run\w*|endurance|ef\b|vma|seuil|threshold|tempo|fraction\w*|interval\w*|allure|sortie longue|sl\b|long run|trail|sentier|cotes?|hills?|fartlek|sprints?|accelerations?|strides?|recup\w* active en course)/],
    ['muscu', /\b(muscu\w*|renfo\w*|force|strength|gainage|core|poids|halteres?|squats?|ppg|weights?|gym|hiit|circuit)\b/],
    ['yoga', /\b(yoga|mobilite|etirements?|stretch\w*|pilates|souplesse|foam)\b/],
    ['velo', /\b(velo|bike|biking|cycl\w*|spinning|bicyclette)\b/],
    ['rando', /\b(rando\w*|hik\w*|raquettes?)\b/],
    ['marche', /\b(marche\w*|walk\w*)\b/],
    ['autre', /\b(natation|nage\w*|swim\w*|ski\w*|cross[- ]?train\w*|entrainement croise|croise|aviron|rameur|elliptique|tennis|danse|patin\w*|escalade|sport|cardio)\b/]];
  const REPOS = /\b(repos|rest|off|conge|relache)\b/;
  const n = x => parseFloat(String(x).replace(',', '.'));
  const N = '(\\d+(?:[.,]\\d+)?)';
  const sansAllure = t => t.replace(/[,(]\s*(?:recup\w*|rest|repos|recovery|r\s*=)[^,)+;]*/g, ' ').replace(/\d+\s*(?:[:'’h]\s*\d{0,2}|min(?:utes?)?\s*\d{0,2})?\s*(?:min|'|’|")?\s*(?:\/|par|per)\s*(?:km|mi(?:le)?)\b/g, ' ').replace(/\d+(?:[.,]\d+)?\s*(?:km|mi)\s*\/\s*h\b/g, ' ');
  function mesure(t0) { // distance et durée d'un morceau de texte
    const t = sansAllure(net(t0)); let km = null, min = null, m;
    if ((m = t.match(new RegExp(`(\\d+)\\s*(?:x|×|\\*|fois)\\s*${N}\\s*(km|k\\b|mi\\b|miles?|m\\b|metres?)`)))) km = +m[1] * n(m[2]) * (/^k/.test(m[3]) ? 1 : /^mi/.test(m[3]) ? 1.609 : .001);
    else if ((m = t.match(new RegExp(`${N}\\s*(?:-|–|a|to)\\s*${N}\\s*(km|k\\b|mi\\b|miles?)`)))) km = (n(m[1]) + n(m[2])) / 2 * (/^k/.test(m[3]) ? 1 : 1.609);
    else if ((m = t.match(new RegExp(`${N}\\s*(km|kilometres?|k\\b|mi\\b|miles?)`)))) km = n(m[1]) * (/^k/.test(m[2]) ? 1 : 1.609);
    if ((m = t.match(/(\d+)\s*(?:x|×|\*|fois)\s*(\d+)\s*(?:min|'|’|mn)/))) min = +m[1] * +m[2];
    else if ((m = t.match(/\b(\d{1,2})\s*(?:h|hrs?|heures?|hours?)\s*(\d{1,2})?(?!\w)/))) min = +m[1] * 60 + +(m[2] || 0);
    else if ((m = t.match(/\b(\d{1,3})\s*(?:-|–|a|to)\s*(\d{1,3})\s*(?:min\w*|mn|'|’)/))) min = (+m[1] + +m[2]) / 2;
    else if ((m = t.match(/\b(\d{1,3})\s*(?:min\w*|mn|'|’)(?!\w)/))) min = +m[1];
    else if ((m = t.match(/\b(\d):([0-5]\d)(?::\d\d)?\b/))) min = +m[1] * 60 + +m[2];
    return { km: km && km < 500 ? Math.round(km * 10) / 10 : null, min: min && min < 1500 ? Math.round(min) : null };
  }
  function typeDe(t0, cats) {
    const t = net(t0);
    for (const c of cats) { const k = net(c.nom).trim(); if (k.length > 3 && !['course', 'marche'].includes(k) && t.includes(k)) return c.id; }
    return TYPES.find(x => x[1].test(t))?.[0] || null;
  }
  const propre = s => String(s).replace(/\s+/g, ' ').replace(/^[\s:;,.|•·*–—\-→>]+|[\s:;,|•·*–—\-→]+$/g, '').trim();
  function seancesDe(txt, cats = []) { // null : pas une séance ; [] : repos
    const s = propre(txt); if (!s) return null;
    const t = net(s), g = mesure(s), ty = typeDe(s, cats);
    if (REPOS.test(t) && !g.km && !g.min && (!ty || /^(repos|rest|off)\b/.test(t))) return [];
    if (!ty && !g.km && !g.min) return null;
    const out = [];
    for (const b of s.split(/\s*(?:\+|;|\bpuis\b|\bthen\b)\s*/i)) {
      if (!b) continue; const k = typeDe(b, cats), m = mesure(b), der = out.at(-1);
      if (der && (!k || k === der.type)) { if (m.km) der.km = Math.round(((der.km || 0) + m.km) * 10) / 10; if (m.min) der.min = (der.min || 0) + m.min; der.note += ' + ' + b; }
      else out.push({ type: k || ty || 'course', ...m, note: b });
    }
    for (const x of out) {
      const q = net(x.note); x.surf = x.type !== 'course' ? null : /tapis|treadmill/.test(q) ? 'tapis' : /trail|sentier/.test(q) ? 'sentier' : null;
      x.course = x.type === 'course' && /\b(jour j|jour de (?:la )?course|race|competition|course officielle)\b/.test(q);
      // la note ne répète pas ce qui est déjà affiché
      const reste = q.replace(/\d+(?:[.,]\d+)?\s*(?:km|k|min(?:utes?)?|mn|h|')\b/g, '').replace(/\b(course|courir|run|musculation|muscu|renfo|renforcement|musculaire|yoga|velo|marche|randonnee|de|en|a|pied|sentier|trail|tapis)\b/g, '').replace(/[^a-z0-9]/g, '');
      x.note = reste ? propre(x.note).slice(0, 300) : '';
    }
    return out;
  }
  // ---- texte libre ----
  const REP = { 1: [5], 2: [1, 5], 3: [1, 3, 6], 4: [1, 3, 5, 6], 5: [0, 1, 3, 5, 6], 6: [0, 1, 2, 3, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };
  const NOMJ = JOURS.flat().join('|');
  function jours(l) { // positions des jours nommés dans une ligne
    const t = net(l), out = [], re = new RegExp(`\\b(${NOMJ})s?\\b|(?:^|[|,;/(]|\\bet\\b|&)\\s*(lun|mar|mer|jeu|ven|sam|dim|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\\b(?=\\.|\\s*[:|,/&–-]|\\s+(?:\\d|et\\b)|\\s*$)`, 'g'); let m;
    while ((m = re.exec(t))) { const w = m[1] || m[2], i = m.index + m[0].lastIndexOf(w); out.push({ j: jourDe(w), i, f: i + w.length + (m[1] && m[0].endsWith('s') && !w.endsWith('s') ? 1 : 0) }); }
    return out;
  }
  function texte(brut, cats) {
    const L = brut.split(/\r?\n/).map(l => l.replace(/\*\*|__|^#+\s*|^\s*>\s*/g, '').normalize('NFC')), S = [], ignore = [];
    let sem = [0], vuSem = false, der = -1, attente = null, sansJour = [], dates = false, trou = true;
    const met = (s, js, x) => js.forEach(j => s.forEach(k => x.forEach(y => S.push({ s: k, j, ...y }))));
    const vide = () => { if (!sansJour.length) return; const k = sansJour; sansJour = [];
      if (k.length === 7) k.forEach((x, j) => met(sem, [j], x)); else { const a = k.filter(x => x.length); (REP[Math.min(7, a.length)] || []).forEach((j, i) => met(sem, [j], a[i])); } };
    for (let l of L) {
      if (!l.trim() || /^[\s|:\-–—=_*]+$/.test(l)) { trou = true; continue; }
      const colle = !trou; trou = false;
      const orig = l.trim(); let t = net(l), m, pris = false;
      const d = dateDe(l);
      if (d) { // ligne datée
        const reste = (l.slice(0, d.i) + ' ' + l.slice(d.i + d.n)).replace(new RegExp(`\\b(${NOMJ}|lun|mar|mer|jeu|ven|sam|dim)\\b\\.?`, 'i'), ' ').replace(/\b(semaine|sem|week)\s*\d+/i, ' '), x = seancesDe(reste, cats);
        const du = /semaine|week|\bdu\b/.test(t) && !x?.length;
        if (!du) { dates = true; attente = { date: d.date }; if (x) x.forEach(y => S.push({ date: d.date, ...y })); continue; }
      }
      if ((m = t.match(SEM) || t.match(SEM2)) && !/par semaine|\/\s*sem/.test(t)) {
        vide(); const a = +m[1], b = m[2] ? +m[2] : a; if (a > 0 && a < 60 && b >= a && b < 60) { sem = Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i); vuSem = true; der = -1; attente = null; pris = true;
          const f = m.index + m[0].length; l = l.slice(f).replace(/^\s*\([^)]*\)/, ' '); t = net(l); if (!propre(l)) continue; }
      }
      const J = jours(l);
      if (J.length) {
        const G = []; J.forEach(x => { const g = G.at(-1); if (g && /^[\s,&/|]*(?:et|and|ou|or)?[\s,&/|]*$/.test(t.slice(g.f, x.i))) { g.js.push(x.j); g.f = x.f; } else G.push({ js: [x.j], i: x.i, f: x.f }); });
        if (G.length === 1 && G[0].js.length >= 5 && !propre(l.slice(G[0].f))) continue; // en-tête de tableau recopié
        G.forEach((g, i) => { if (!vuSem && der >= 0 && g.js[0] <= der) sem = [sem[0] + 1]; der = g.js[0];
          const c = l.slice(g.f, G[i + 1]?.i).replace(/^\s*\.?\s*\([^)]*\)\s*:/, ':'), x = seancesDe(c, cats); attente = { js: g.js };
          if (x) met(sem, g.js, x); else if (propre(c)) ignore.push(orig); });
        continue;
      }
      if ((m = t.match(/^\W*(?:jour|day|j|d)\s*(\d{1,3})\b/))) {
        const k = +m[1] - 1, x = seancesDe(l.slice(m.index + m[0].length), cats); if (k >= 0) { const base = vuSem && k < 7 ? sem : [Math.floor(k / 7)]; attente = { js: [k % 7], sem: base }; if (x) met(base, [k % 7], x); continue; }
      }
      l = l.replace(/^\s*(?:[-•·*]|\d+[.)])\s+/, '').replace(/^\s*(?:seance|session|workout|entrainement)\s*\d*\s*[:.–-]?\s*/i, '').replace(/^\s*séance\s*\d*\s*[:.–-]?\s*/i, '');
      const long = l.length > 160, x = long ? null : seancesDe(l, cats);
      // suite de la ligne précédente : « Mardi », puis « Course facile », puis « 5 km »
      const cible = attente ? S.filter(y => attente.date ? y.date === attente.date : (attente.sem || sem).includes(y.s) && attente.js.includes(y.j)) : [], dn = cible.at(-1);
      if (dn && !long && (x ? x.length === 1 && (!typeDe(l, cats) || typeDe(l, cats) === dn.type && !dn.km && !dn.min) : x === null && colle && l.length < 120)) {
        const ty = dn.type; cible.filter(y => y.type === ty && y.note === dn.note).forEach(y => { if (x) { y.km ||= x[0].km; y.min ||= x[0].min; y.surf ||= x[0].surf; } const a = x ? x[0].note : propre(l); if (a) y.note = [y.note, a].filter(Boolean).join(' · ').slice(0, 300); }); continue; }
      if (x && attente) { if (attente.date) x.forEach(y => S.push({ date: attente.date, ...y })); else met(attente.sem || sem, attente.js, x); }
      else if (x && vuSem) sansJour.push(x);
      else if (!pris || propre(l)) ignore.push(orig);
    }
    vide(); return { S, ignore, dates };
  }
  // ---- tableau ----
  const COL = [['date', /^(date|jour prevu)$/], ['sem', /^(semaine|sem|week|wk|s)\b/], ['jour', /^(jour|day)/], ['type', /^(activite|type|sport|seance|discipline|activity|workout|entrainement|exercice|session)/], ['km', /^(distance|km|kilom|miles?)/], ['min', /^(duree|temps|minutes?|min|duration|time)/], ['note', /^(note|detail|description|commentaire|consigne|contenu|comment|intensite|allure|objectif|focus)/]];
  function tableau(R, cats) {
    const S = [], ignore = []; let H = null, sem = -1, ds = null, der = -1, dates = false;
    for (const r of R) {
      const c = r.map(x => String(x ?? '').trim()); if (!c.some(Boolean)) continue;
      const js = c.map(jourDe), nj = new Set(js.filter(x => x >= 0)).size, ws = c.map(x => { const m = net(x).match(/^(?:semaine|sem\.?|week|wk|s|w)\s*(\d{1,2})$/); return m ? +m[1] - 1 : -1; });
      if (nj >= 3 && c.filter(Boolean).length <= nj + 4) { H = { k: 'jours', js }; continue; }
      if (ws.filter(x => x >= 0).length >= 2) { H = { k: 'sems', ws }; continue; }
      const cols = {}; c.forEach((x, i) => { const k = COL.find(q => q[1].test(net(x)))?.[0]; if (k && x.length < 30 && cols[k] == null) cols[k] = i; });
      if (Object.keys(cols).length >= 2 && !mesure(c.join(' ')).km && c.filter(Boolean).every(x => x.length < 40) && (cols.date != null || cols.jour != null || cols.sem != null)) { H = { k: 'cols', cols, mi: /mile/.test(net(c[cols.km] ?? '')) }; continue; }
      if (!H) { ignore.push(c.filter(Boolean).join(' ')); continue; }
      if (H.k === 'jours') {
        const p = c.findIndex((x, i) => H.js[i] < 0 && x), m = p >= 0 && net(c[p]).match(/\d{1,2}/); const av = sem; sem = m && +m[0] > 0 && +m[0] < 60 && /^\D{0,10}\d{1,2}\D*$/.test(c[p]) ? +m[0] - 1 : sem + 1; if (sem < 0) sem = av + 1;
        c.forEach((x, i) => { if (H.js[i] < 0 || !x) return; const nu = /^\d+(?:[.,]\d+)?$/.test(x) ? x + ' km' : x, y = seancesDe(nu, cats); if (y) y.forEach(z => S.push({ s: sem, j: H.js[i], ...z })); else ignore.push(x); });
      } else if (H.k === 'sems') {
        const j = js.find(x => x >= 0) ?? -1; if (j < 0) { ignore.push(c.filter(Boolean).join(' ')); continue; }
        c.forEach((x, i) => { if (H.ws[i] >= 0 && x) { const nu = /^\d+(?:[.,]\d+)?$/.test(x) ? x + ' km' : x; (seancesDe(nu, cats) || []).forEach(z => S.push({ s: H.ws[i], j, ...z })); } });
      } else {
        const v = k => H.cols[k] != null ? c[H.cols[k]] || '' : '', nb = (x, u) => /^\d+(?:[.,]\d+)?$/.test(x) ? x + ' ' + u : x;
        const kt = [nb(v('km'), H.mi ? 'miles' : 'km'), nb(v('min'), 'min')], ty = v('type'), no = v('note'), tout = [ty, no].filter(Boolean).join(' : ');
        const d = v('date') ? dateDe(v('date')) || dateDe(c.join(' ')) : null, ms = net(v('sem')).match(/\d{1,2}/); let j = jourDe(v('jour')); const mj = net(v('jour')).match(/^\D*(\d{1,3})$/);
        if (j < 0 && v('jour')) j = jours(v('jour'))[0]?.j ?? -1;
        if (ms) sem = +ms[0] - 1; else if (sem < 0) sem = 0; if (j < 0 && mj) { j = (+mj[1] - 1) % 7; if (!ms) sem = Math.floor((+mj[1] - 1) / 7); } else if (!ms && H.cols.sem == null && j >= 0 && der >= 0 && j < der) sem++; if (j >= 0) der = j;
        let y = seancesDe(tout, cats); const g = { km: mesure(kt[0]).km, min: mesure(kt[1]).min };
        if (y === null && (g.km || g.min)) y = [{ type: 'course', note: tout, surf: null }]; if (y?.length) { if (y.length > 1 && (g.km || g.min)) y = [{ ...y[0], note: tout }]; if (g.km) y[0].km = g.km; if (g.min) y[0].min = g.min; const nu = !seancesDe(ty, cats)?.[0]?.note; if (no && nu) y[0].note = no; }
        if (y && !y.length && (g.km || g.min)) y = null;
        if (y === null) { ignore.push(c.filter(Boolean).join(' ')); continue; }
        if (d) { dates = true; y.forEach(z => S.push({ date: d.date, ...z })); } else if (j >= 0) y.forEach(z => S.push({ s: sem, j, ...z })); else if (y.length) (ds ||= {})[sem] = [...((ds || {})[sem] || []), y];
      }
    }
    for (const k in ds || {}) { const a = ds[k]; (REP[Math.min(7, a.length)] || []).forEach((j, i) => a[i].forEach(z => S.push({ s: +k, j, ...z }))); }
    return { S, ignore, dates };
  }
  function csv(t) {
    const l1 = t.split('\n').filter(l => l.trim()).slice(0, 6).join('\n'), sep = ['\t', ';', '|', ','].map(s => [s, l1.split(s).length]).sort((a, b) => b[1] - a[1])[0]; if (sep[1] < 4) return null;
    const R = [[]]; let c = '', q = false;
    for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c.trim()) { q = true; c = ''; } else if (x === sep[0]) { R.at(-1).push(c); c = ''; } else if (x === '\n') { R.at(-1).push(c); c = ''; R.push([]); } else if (x !== '\r') c += x; }
    R.at(-1).push(c); if (sep[0] === '|') return R.filter(r => !r.every(x => /^[\s:\-]*$/.test(x)));
    return R;
  }
  function ics(t) {
    const S = [], v = s => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
    const u = t.replace(/\r?\n[ \t]/g, ''), D = x => { const m = x?.match(/(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/); return m ? m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null; };
    const ig = [];
    for (const b of u.split('BEGIN:VEVENT').slice(1)) { const g = k => b.match(new RegExp(`^${k}[^:\\r\\n]*:(.*)$`, 'm'))?.[1]?.trim(), a = D(g('DTSTART')), z = D(g('DTEND')), ti = v(g('SUMMARY') || ''), de = v(g('DESCRIPTION') || '').replace(/https?:\S+/g, ''); if (!a) continue;
      return0: { let y = seancesDe(ti, api.cats); if (y === null) y = seancesDe(ti + ' ' + de, api.cats); if (y === null) { ig.push(ti); break return0; } if (y[0]) { const m = mesure(de); y[0].km ??= m.km; y[0].min ??= m.min ?? (/T\d/.test(g('DTSTART')) && z && z - a < 288e5 ? Math.round((z - a) / 6e4) || null : null); if (de && !y[0].note.includes(de)) y[0].note = propre([y[0].note, de].filter(Boolean).join(' : ')).slice(0, 300); } y.forEach(q => S.push({ date: deIso(a), ...q })); } }
    return { S, ignore: ig, dates: true };
  }
  // ---- mise en forme commune ----
  function fini({ S, ignore, dates }) {
    let debut = null;
    if (dates) { const d = S.filter(x => x.date).map(x => x.date).sort(); if (d.length) { const m = dt(d[0]); m.setDate(m.getDate() - (m.getDay() + 6) % 7); debut = deIso(m); S = S.filter(x => x.date).map(({ date, ...x }) => { const e = Math.round((dt(date) - m) / 864e5); return { s: Math.floor(e / 7), j: e % 7, ...x }; }); } }
    const mi = Math.min(...S.map(x => x.s)); if (S.length && mi) S.forEach(x => x.s -= mi);
    S.sort((a, b) => a.s - b.s || a.j - b.j);
    return { seances: S.map(x => ({ s: x.s, j: x.j, type: x.type, km: x.km || null, min: x.min || null, surf: x.surf || null, note: x.note || '', course: !!x.course })), debut, ignore: [...new Set(ignore)] };
  }
  const api = {
    cats: [], seancesDe, mesure, dateDe,
    grille(R) { const a = tableau(R, api.cats), b = texte(R.map(r => r.map(x => String(x ?? '').trim()).filter(Boolean).join(' | ')).join('\n'), api.cats); return fini(a.S.length >= b.S.length ? a : b); },
    lire(t) {
      t = String(t).replace(/^\ufeff/, '').replace(/^\s*```.*$/gm, '').replace(/\u00a0|\u202f/g, ' ');
      if (/BEGIN:VCALENDAR/.test(t)) return fini(ics(t));
      const a = texte(t, api.cats), g = csv(t); if (g) { const b = tableau(g, api.cats); if (b.S.length >= a.S.length && b.S.length) return fini(b); }
      return fini(a);
    },
    async zip(buf) { // lecteur .zip minimal, pour les fichiers .xlsx
      const b = new Uint8Array(buf), v = new DataView(buf), F = {}; let i = b.length - 22; while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw Error('zip');
      let o = v.getUint32(i + 16, true); const nb = v.getUint16(i + 10, true);
      for (let k = 0; k < nb; k++) { const m = v.getUint16(o + 10, true), t = v.getUint32(o + 20, true), a = v.getUint16(o + 28, true), x = v.getUint16(o + 30, true), c = v.getUint16(o + 32, true), p = v.getUint32(o + 42, true), nom = new TextDecoder().decode(b.subarray(o + 46, o + 46 + a)); F[nom] = { m, t, p }; o += 46 + a + x + c; }
      return async nom => { const f = F[nom]; if (!f) return null; const s = f.p + 30 + v.getUint16(f.p + 26, true) + v.getUint16(f.p + 28, true), d = b.subarray(s, s + f.t); return new TextDecoder().decode(f.m ? await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : d); };
    },
    async xlsx(buf) {
      const f = await api.zip(buf), X = s => new DOMParser().parseFromString(s, 'application/xml'), T = (n, t) => [...n.getElementsByTagNameNS('*', t)], ch = T(X(await f('xl/sharedStrings.xml') || '<a/>'), 'si').map(s => T(s, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''));
      const st = X(await f('xl/styles.xml') || '<a/>'), nf = {}; T(st, 'numFmt').forEach(q => nf[q.getAttribute('numFmtId')] = q.getAttribute('formatCode')); const xf = T(T(st, 'cellXfs')[0] || st, 'xf').map(q => { const i = +q.getAttribute('numFmtId'), c = (nf[i] || '').replace(/"[^"]*"|\[[^\]]*\]/g, ''); return i >= 14 && i <= 17 || i === 22 || /[dy]/i.test(c) ? 'd' : i >= 18 && i <= 21 || i >= 45 && i <= 47 || /h|s/i.test(c) ? 'h' : ''; });
      const wb = X(await f('xl/workbook.xml')), rel = T(X(await f('xl/_rels/workbook.xml.rels')), 'Relationship'), b04 = /^(1|true)$/.test(T(wb, 'workbookPr')[0]?.getAttribute('date1904') || ''); let best = null;
      for (const sh of T(wb, 'sheet')) { const id = sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sh.getAttribute('r:id'), tg = rel.find(q => q.getAttribute('Id') === id)?.getAttribute('Target'); if (!tg) continue; const src = await f(tg.startsWith('/') ? tg.slice(1) : 'xl/' + tg); if (!src) continue;
        const R = T(X(src), 'row').map(r => { const L = []; T(r, 'c').forEach(c => { const l = (c.getAttribute('r') || '').replace(/\d/g, ''); const i = l ? [...l].reduce((a, q) => a * 26 + q.charCodeAt(0) - 64, 0) - 1 : L.length, t = c.getAttribute('t'), k = xf[+c.getAttribute('s')] || ''; let v = T(c, 'v')[0]?.textContent ?? '';
          if (t === 's') v = ch[+v] ?? ''; else if (t === 'inlineStr') v = T(c, 't').map(q => q.textContent).join(''); else if (v !== '' && (!t || t === 'n') && k === 'd') { const q = new Date(Date.UTC(1899, 11, 30 + (b04 ? 1462 : 0)) + Math.floor(+v) * 864e5); v = q.toISOString().slice(0, 10); } else if (v !== '' && (!t || t === 'n') && k === 'h') v = Math.round(+v * 1440) + ' min'; else if (v !== '' && (!t || t === 'n')) v = String(Math.round(+v * 100) / 100); L[i] = v; }); return Array.from(L, q => q ?? ''); });
        const r = api.grille(R); if (!best || r.seances.length > best.seances.length) best = r; }
      return best || { seances: [], debut: null, ignore: [] };
    },
    async docx(buf) {
      const f = await api.zip(buf), x = new DOMParser().parseFromString(await f('word/document.xml'), 'application/xml'), T = (n, t) => [...n.getElementsByTagNameNS('*', t)];
      const tx = p => T(p, 'r').flatMap(r => [...r.childNodes]).map(n => n.localName === 't' ? n.textContent : n.localName === 'tab' ? '\t' : n.localName === 'br' ? '\n' : '').join('');
      const a = api.lire(T(x, 'p').map(tx).join('\n')); let best = a;
      for (const t of T(x, 'tbl')) { const b = api.grille(T(t, 'tr').map(r => T(r, 'tc').map(c => T(c, 'p').map(tx).join(' ')))); if (b.seances.length >= best.seances.length) best = b; }
      return best;
    },
    async pdf(buf) {
      const L = await import('./vendor/pdf.min.mjs'); L.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', document.baseURI).href;
      const doc = await L.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise, P = []; let car = 0;
      for (let k = 1; k <= Math.min(doc.numPages, 40); k++) { const it = (await (await doc.getPage(k)).getTextContent()).items.filter(x => x.str?.trim()).map(x => ({ t: x.str.trim(), x: x.transform[4], y: x.transform[5], w: x.width, h: x.height || 10 })); car += it.length; P.push(it); }
      if (!car) return { seances: [], debut: null, ignore: [], image: true };
      const li = [], gr = [];
      for (const it of P) { it.sort((a, b) => b.y - a.y || a.x - b.x); const R = []; for (const q of it) { const r = R.find(r => Math.abs(r.y - q.y) < Math.max(3, q.h * .5)); r ? r.i.push(q) : R.push({ y: q.y, i: [q] }); }
        R.forEach(r => { r.i.sort((a, b) => a.x - b.x); r.c = []; r.i.forEach(q => { const d = r.c.at(-1); d && q.x - d.f < q.h * .9 ? (d.t += (q.x - d.f > q.h * .15 ? ' ' : '') + q.t, d.f = q.x + q.w) : r.c.push({ t: q.t, x: q.x, f: q.x + q.w }); }); li.push(r.c.map(c => c.t).join(' ')); });
        // tableau à jours : chaque morceau va sous la colonne la plus proche, et une ligne sans numéro prolonge la précédente
        const e = R.findIndex(r => new Set(r.c.map(c => jourDe(c.t)).filter(j => j >= 0)).size >= 4);
        if (e >= 0) { const T = R[e].c; gr.push(T.map(c => c.t)); const bl = []; let y0 = null;
            // les lignes serrées forment une même rangée du tableau
            for (const r of R.slice(e + 1)) { const h = Math.max(...r.i.map(q => q.h)); if (y0 === null || y0 - r.y > h * 1.55) bl.push({ L: T.map(() => ''), hors: '' }); y0 = r.y; const b0 = bl.at(-1);
              r.c.forEach(c => { const m = (c.x + c.f) / 2; let b = 0; T.forEach((q, i) => { if (Math.abs((q.x + q.f) / 2 - m) < Math.abs((T[b].x + T[b].f) / 2 - m)) b = i; }); if (c.f < T[0].x - 4 && jourDe(T[0].t) >= 0) b0.hors += c.t; else b0.L[b] = (b0.L[b] + ' ' + c.t).trim(); }); }
            const nom1 = b => b.hors || jourDe(T[0].t) < 0 && b.L[0], avec = bl.some(nom1);
            bl.forEach((b, k) => { if (!k || !avec || nom1(b)) gr.push(b.L); else gr[gr.length - 1] = gr.at(-1).map((x, i) => (x + ' ' + b.L[i]).trim()); }); } }
      const a = api.lire(li.join('\n')); if (!gr.length) return a; const b = api.grille(gr); return b.seances.length >= a.seances.length ? b : a;
    }
  };
  return api;
})();
if (typeof module !== 'undefined') module.exports = Lecture;
