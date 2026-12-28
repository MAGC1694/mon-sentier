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
    ['course', /\b(course|sorties?|courir|cours\b|footing|jog\w*|run\w*|endurance|ef\b|vma|seuil|threshold|tempo|fraction\w*|interval\w*|allure|sortie longue|sl\b|long run|trail|sentier|cotes?|hills?|fartlek|sprints?|accelerations?|strides?|recup\w* active en course)/],
    ['muscu', /\b(muscu\w*|rowing|tractions?|pompes?|developpe\w*|souleve\w*|fentes?|planche|burpees?|deadlift|bench|abdos?|abdominaux|dips|curls?|presse|mollets?|fessiers?|haut du corps|bas du corps|renfo\w*|force|strength|gainage|core|poids|halteres?|squats?|ppg|weights?|gym|hiit|circuit)\b/],
    ['yoga', /\b(yoga|mobilite|etirements?|stretch\w*|pilates|souplesse|foam)\b/],
    ['velo', /\b(velo|bike|biking|cycl\w*|spinning|bicyclette)\b/],
    ['rando', /\b(rando\w*|hik\w*|raquettes?)\b/],
    ['marche', /\b(marche\w*|walk\w*)\b/],
    ['autre', /\b(natation|nage\w*|swim\w*|ski\w*|cross[- ]?train\w*|entrainement croise|croise|aviron|rameur|elliptique|tennis|danse|patin\w*|escalade|sport|cardio)\b/]];
  const REPOS = /\b(repos|rest|off|conge|relache)\b/;
  const n = x => parseFloat(String(x).replace(',', '.'));
  const N = '(\\d+(?:[.,]\\d+)?)';
  const sansAllure = t => t.replace(/[,(]\s*(?:recup\w*|rest|repos|recovery|r\s*=)[^,)+;]*/g, ' ').replace(/\d+\s*(?:[:'’h]\s*\d{0,2}|min(?:utes?)?\s*\d{0,2})?\s*(?:min|'|’|")?\s*(?:\/|par|per)\s*(?:km|mi(?:le)?)\b/g, ' ').replace(/\d+(?:[.,]\d+)?\s*(?:km|mi)\s*\/\s*h\b/g, ' ');
  // pauses et marche de récupération : ni l'activité, ni sa durée
  const DUR = `\\d+\\s*(?:''|"|”|s\\b|sec\\w*)|\\d+\\s*(?:'|’|min\\w*|mn)\\s*(?:\\d+\\s*(?:''|"|”|s\\b|sec\\w*)?)?`;
  const PAUSE = new RegExp(`(?:${DUR})\\s*(?:de\\s+)?(?:pause|passif|marche(?!\\s*(?:active|rapide))|repos|recup\\w*|trot\\w*|rest|recovery|walk(?:ing)?\\s+(?:rest|recovery))`, 'g');
  const sansPause = t => t.replace(/[”“″]/g, '"').replace(/[’′]/g, "'").replace(/''/g, '"').replace(/recup\w*\s*(?:\(option\w*\))?\s*:[^+]*$/g, ' ').replace(PAUSE, ' ').replace(/echauff\w*\.?\s*(?:\(option\w*\))?\s*:\s*(?=$|\+|seance)/g, ' ');
  const ar = (x, p = 100) => x ? Math.round(x * p) / p : null;
  function un(t) { // première mesure d'un bout de texte sans parenthèse à répéter
    let km = null, min = null, m; const U = x => /^k/.test(x) ? 1 : /^mi/.test(x) ? 1.609 : .001;
    if ((m = t.match(new RegExp(`(\\d+)\\s*(?:x|×|\\*|fois)\\s*${N}\\s*(km|k\\b|mi\\b|miles?|m\\b|metres?)`)))) km = +m[1] * n(m[2]) * U(m[3]);
    else if ((m = t.match(new RegExp(`${N}\\s*(?:km)?\\s*(?:-|–|a|to)\\s*${N}\\s*(km|k\\b|mi\\b|miles?)`)))) km = (n(m[1]) + n(m[2])) / 2 * U(m[3]);
    else if ((m = t.match(new RegExp(`${N}\\s*(km|kilometres?|k\\b|mi\\b|miles?)`)))) km = n(m[1]) * U(m[2]);
    else if ((m = t.match(/\b(\d{3,5})\s*(?:m|metres?)\b/))) km = +m[1] / 1000;
    if ((m = t.match(/(\d+)\s*(?:x|×|\*|fois)\s*(\d{2})\s*\/\s*(\d{2})\b/))) min = +m[1] * (+m[2] + +m[3]) / 60;
    else if ((m = t.match(/(\d+)\s*(?:x|×|\*|fois)\s*(\d+)\s*(?:min\w*|mn|')(?!')(?:[^+\/]*\/\s*(\d+)\s*(?:min\w*|mn|')(?!'))?/))) min = +m[1] * (+m[2] + +(m[3] || 0));
    else if ((m = t.match(/\b(\d{1,2})\s*(?:h|hrs?|heures?|hours?)\s*(\d{1,2})?(?!\w)/)) && +m[1] < 6) min = +m[1] * 60 + +(m[2] || 0);
    else if ((m = t.match(/\b(\d{1,3})\s*(?:-|–|a|to)\s*(\d{1,3})\s*(?:min\w*|mn|')(?!')/))) min = (+m[1] + +m[2]) / 2;
    else if ((m = t.match(/\b(\d{1,3})\s*(?:min\w*|mn|')(?![\w'])/))) min = +m[1];
    else if ((m = t.match(/\b(?:en|in)\s+([1-9]\d):[0-5]\d\b(?!:)/))) min = +m[1];
    else if ((m = t.match(/\b([0-5]):([0-5]\d)(?::\d\d)?\b/))) min = +m[1] * 60 + +m[2];
    return { km, min };
  }
  // découpe aux « + », aux étiquettes et aux virgules qui annoncent une nouvelle partie, sans couper dans les parenthèses
  function parts(t) {
    const out = ['']; let p = 0;
    t = t.replace(/(?:^|\s)(echauff\w*\.?|warm[- ]?up|retour au calme|cool[- ]?down|seance|corps de seance)\s*(?:\([^)]*\))?\s*:/g, ' + ').replace(/,\s*(?=(?:\d+\s*(?:x|×|\*|fois)\s*\d|retour au calme|echauff|puis|cool))/g, ' + ').replace(/;|\bpuis\b|\bthen\b/g, ' + ').replace(/(\d)\s*(?=\+)/g, '$1 ');
    for (const c of t) { if (c === '(') p++; if (c === ')') p = Math.max(0, p - 1); if (c === '+' && !p) out.push(''); else out[out.length - 1] += c; }
    return out.map(x => x.trim()).filter(Boolean);
  }
  function somme(t) {
    const P = parts(t); let km = 0, min = 0;
    for (const q of P) {
      const g = q.match(/^\D{0,20}?(?:(\d+)\s*(?:x|×|\*|fois|series? de)\s*)?\(((?:[^()]|\([^()]*\))*)\)/);
      if (g && (g[1] || /\+|\*|\bx\b|\d\s*x/.test(g[2]))) { const k = +(g[1] || 1), z = somme(g[2]); km += k * z.km; min += k * z.min; continue; }
      const z = un(P.length > 1 || !/\(/.test(q) ? q : q); km += z.km || 0; min += z.min || 0;
    }
    return { km, min, plusieurs: P.length > 1 };
  }
  function mesure(t0) { // distance et durée d'une séance
    const z = somme(sansPause(sansAllure(net(t0)).replace(/\b(?:[6-9]|1\d|2[0-3])\s*h\s*(?:[0-5]\d)?\b(?!\w)/g, ' '))), km = z.km && z.km < 500 ? ar(z.km, 10) : null, min = z.min && z.min < 1000 ? Math.round(z.min) || null : null;
    return { km, min: z.plusieurs && km ? null : min };
  }
  function typeDe(t0, cats) {
    const t = sansPause(net(t0));
    for (const c of cats) { const k = net(c.nom).trim(); if (k.length > 3 && !['course', 'marche'].includes(k) && new RegExp(`(?:^|\\W)${k.replace(/[^\w ]/g, '.')}(?:$|\\W)`).test(t)) return c.id; }
    return TYPES.find(x => x[1].test(t))?.[0] || null;
  }
  const propre = s => String(s).replace(/\s+/g, ' ').replace(/^[\s:;,.|•·*–—\-→>]+|[\s:;,|•·*–—\-→]+$/g, '').trim();
  const VIDE = /^(?:[_\-–—.x/\s]+|n\/a|rien|aucune?)$/i;
  function seancesDe(txt, cats = []) { // null : pas une séance ; [] : repos
    if (VIDE.test(String(txt)) && String(txt).trim()) return [];
    const s = propre(String(txt).replace(/_+/g, ' ')); if (!s) return null;
    const t = net(s), g = mesure(s), ty = typeDe(s, cats);
    if (REPOS.test(t.replace(PAUSE, ' ')) && !g.km && !g.min && (!ty || /^\W*(repos|rest|off|conge)\b/.test(t))) return [];
    if (!ty && !g.km && !g.min) return null;
    // plusieurs activités dans la même case : « Renfo + yoga 20 min »
    const out = []; let p = 0, b = ''; const bouts = [];
    for (const c of s.replace(/\s+(?:puis|then)\s+/gi, ' + ')) { if (c === '(') p++; if (c === ')') p = Math.max(0, p - 1); if ((c === '+' || c === ';') && !p) { bouts.push(b); b = ''; } else b += c; } bouts.push(b);
    for (const x of bouts.map(x => x.trim()).filter(Boolean)) { const k = typeDe(x, cats), der = out.at(-1); if (der && (!k || !der.k || k === der.k)) { der.k ||= k; der.note += ' + ' + x; } else out.push({ k, note: x }); }
    return out.map(o => {
      const m = out.length > 1 ? mesure(o.note) : g, type = o.k || (out.length > 1 ? 'course' : ty) || 'course', q = net(o.note);
      // la note ne répète pas ce qui est déjà affiché
      const reste = q.replace(/\d+(?:[.,]\d+)?\s*(?:km|k|min(?:utes?)?|mn|h|')\b/g, '').replace(/\b(course|courir|run|musculation|muscu|renfo|renforcement|musculaire|yoga|velo|marche|randonnee|de|en|a|pied|sentier|trail|tapis)\b/g, '').replace(/[^a-z0-9]/g, '');
      return { type, km: m.km, min: m.min, surf: type !== 'course' ? null : /tapis|treadmill/.test(q) ? 'tapis' : /trail|sentier/.test(q) ? 'sentier' : null, course: type === 'course' && JOURJ.test(q), note: reste ? propre(o.note).slice(0, 500) : '' };
    });
  }
  const JOURJ = /\b(jour j|jour de (?:la )?course|race|competition|course officielle|test \d+|c'est aujourd'hui)\b/;
  // ---- texte libre ----
  const HORS = /^\W*(total|totaux|conseils?|astuces?|objectifs?|volume|charge|legende|remarques?|notes?|important|attention|nb|tips?|goal|materiel|page \d)\b/;
  const REP = { 1: [5], 2: [1, 5], 3: [1, 3, 6], 4: [1, 3, 5, 6], 5: [0, 1, 3, 5, 6], 6: [0, 1, 2, 3, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };
  const NOMJ = JOURS.flat().join('|');
  function jours(l) { // positions des jours nommés dans une ligne
    const t = net(l), out = [], re = new RegExp(`\\b(${NOMJ})s?\\b|(?:^|[|,;/(]|\\bet\\b|&)\\s*(lun|mar|mer|jeu|ven|sam|dim|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\\b(?=\\.|\\s*[:|,/&–-]|\\s+(?:\\d|et\\b)|\\s*$)`, 'g'); let m;
    while ((m = re.exec(t))) { const w = m[1] || m[2], i = m.index + m[0].lastIndexOf(w); out.push({ j: jourDe(w), i, f: i + w.length + (m[1] && m[0].endsWith('s') && !w.endsWith('s') ? 1 : 0) }); }
    return out;
  }
  function texte(brut, cats) {
    const L = brut.split(/\r?\n/).map(l => l.replace(/\*\*|__|^#+\s*|^\s*>\s*/g, '').normalize('NFC')), S = [], ignore = [];
    let sem = [0], vuSem = false, der = -1, attente = null, sansJour = [], dates = false, trou = true, titres = {}, moisC = null, base = null;
    const met = (s, js, x) => js.forEach(j => s.forEach(k => x.forEach(y => S.push({ s: k, j, ...y }))));
    const vide = () => { if (!sansJour.length) return; const k = sansJour; sansJour = [];
      if (k.length === 7) k.forEach((x, j) => met(sem, [j], x)); else { const a = k.filter(x => x.length); (REP[Math.min(7, a.length)] || []).forEach((j, i) => met(sem, [j], a[i])); } };
    for (let l of L) {
      if (!l.trim() || /^[\s|:\-–—=_*]+$/.test(l)) { trou = true; continue; }
      const colle = !trou; trou = false;
      const orig = l.trim(); let t = net(l), m, pris = false;
      if (HORS.test(t)) { ignore.push(orig); attente = null; continue; }
      if ((m = t.match(new RegExp(`^\\W*(?:mois (?:de |d')?)?(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\\s*(20\\d\\d)?\\W*$`)))) { moisC = `${m[1]} ${m[2] || ''}`; attente = null; continue; }
      if (moisC) { l = l.replace(new RegExp(`((?:${NOMJ})\\s+\\d{1,2}(?:er)?)(?!\\s*(?:km|min|h\\b|mi|k\\b|x|\\d|[a-zéûô]{3}))`, 'i'), `$1 ${moisC}`); t = net(l); }
      const d = dateDe(l);
      if (d) { // ligne datée
        const reste = (l.slice(0, d.i) + ' ' + l.slice(d.i + d.n)).replace(new RegExp(`\\b(${NOMJ}|lun|mar|mer|jeu|ven|sam|dim)\\b\\.?`, 'i'), ' ').replace(/\b(semaine|sem|week)\s*\d+/i, ' '), x = seancesDe(reste, cats);
        const du = /semaine|week|\bdu\b/.test(t) && !x?.length;
        if (du && (m = t.match(SEM) || t.match(SEM2)) && !base) { const b = dt(d.date); b.setDate(b.getDate() - (b.getDay() + 6) % 7 - 7 * (+m[1] - 1)); base = deIso(b); }
        if (!du) { dates = true; attente = { date: d.date }; if (x) x.forEach(y => S.push({ date: d.date, ...y })); continue; }
      }
      if ((m = t.match(SEM) || t.match(SEM2)) && !/par semaine|\/\s*sem/.test(t)) {
        vide(); const a = +m[1], b = m[2] ? +m[2] : a; if (a > 0 && a < 60 && b >= a && b < 60) { sem = Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i); vuSem = true; der = -1; attente = null; pris = true;
          const f = m.index + m[0].length; l = l.slice(f).replace(/^\s*\([^)]*\)/, ' '); t = net(l); if (!propre(l)) continue;
          if (!jours(l).length) { titres[a - 1] = l; continue; } } // un titre de semaine n'est pas une séance
      }
      const J = jours(l);
      if (J.length) {
        const G = []; J.forEach(x => { const g = G.at(-1); if (g && /^[\s,&/|]*(?:et|and|ou|or)?[\s,&/|]*$/.test(t.slice(g.f, x.i))) { g.js.push(x.j); g.f = x.f; } else G.push({ js: [x.j], i: x.i, f: x.f }); });
        if (G.length === 1 && G[0].js.length >= 5 && !propre(l.slice(G[0].f))) continue; // en-tête de tableau recopié
        G.forEach((g, i) => { if (!vuSem && der >= 0 && g.js[0] <= der) sem = [sem[0] + 1]; der = g.js[0];
          const c = l.slice(g.f, G[i + 1]?.i).replace(/^\s*\d{1,2}(?:er)?(?:\s*\/\s*\d{1,2})?\s*(?=[:–—-]\s)/, '').replace(/^\s*\.?\s*\([^)]*\)\s*:/, ':'), x = seancesDe(c, cats); attente = { js: g.js };
          if (x) met(sem, g.js, x); else if (propre(c)) ignore.push(orig); });
        continue;
      }
      if ((m = t.match(/^\W*(?:jour|day|j|d)\s*(\d{1,3})\b/))) {
        const k = +m[1] - 1, x = seancesDe(l.slice(m.index + m[0].length), cats); if (k >= 0) { const base = vuSem && k < 7 ? sem : [Math.floor(k / 7)]; attente = { js: [k % 7], sem: base }; if (x) met(base, [k % 7], x); continue; }
      }
      l = l.replace(/^\s*(?:[-•·*]|\d+[.)])\s+/, '').replace(/^\s*(?:seance|session|workout|entrainement)\s*\d*\s*[:.–-]?\s*/i, '').replace(/^\s*séance\s*\d*\s*[:.–-]?\s*/i, '');
      const long = l.length > 160, x = long ? null : seancesDe(l, cats);
      // suite de la ligne précédente : « Mardi », puis « Course facile », puis « 5 km »
      const cible = attente ? S.filter(y => attente.date ? y.date === attente.date : (attente.sem || sem).includes(y.s) && attente.js.includes(y.j)) : [], dn = cible.at(-1), nt = typeDe(l, cats);
      const autre = /^\W*(?:matin|midi|soir|apres-midi|am|pm)\b/.test(net(orig));
      if (dn && !long && !autre && (x ? x.length === 1 && (!nt || nt === dn.type) : x === null && colle && l.length < 160)) {
        const z = x?.[0], exo = /\d\s*(?:x|×|\*)\s*\d/.test(l) && dn.type === 'muscu', nn = dn.note, ty = dn.type;
        cible.filter(y => y.type === ty && y.note === nn).forEach(y => {
          if (z && !exo) { if (z.km) y.km = ty === 'muscu' ? y.km || z.km : ar((y.km || 0) + z.km, 10); if (z.min) y.min = (y.min || 0) + z.min; y.surf ||= z.surf; y.course ||= z.course; }
          const a = z && !z.note ? '' : propre(l); if (a) y.note = [y.note, a].filter(Boolean).join(' · ').slice(0, 500); });
        continue; }
      if (x && attente) { if (attente.date) x.forEach(y => S.push({ date: attente.date, ...y })); else met(attente.sem || sem, attente.js, x); }
      else if (x && vuSem) sansJour.push(x);
      else if (!pris || propre(l)) ignore.push(orig);
    }
    vide();
    // semaines décrites en une phrase : « 3 sorties de 30 minutes », « 2 x 5 km et 1 x 8 km »
    for (const k in titres) { const l = titres[k]; if (S.some(x => x.s === +k)) continue; const t = net(l), a = []; let m;
      if ((m = t.match(/(\d)\s*(?:sorties?|seances?|courses?|entrainements?|runs?)\s*(?:de|d'|of)?\s*(.+)/)) && +m[1] < 8) { const x = seancesDe(m[2], cats); if (x?.length) for (let i = 0; i < +m[1]; i++) a.push(x); }
      else { for (m of t.matchAll(/\b(\d)\s*(?:x|×|fois)\s*(\d+(?:[.,]\d+)?\s*(?:km|min))/g)) { const x = seancesDe(m[2], cats); for (let i = 0; i < +m[1]; i++) a.push(x); } if (!a.length || a.length > 7) { ignore.push(l.trim()); continue; } }
      (REP[a.length] || []).forEach((j, i) => a[i].forEach(y => S.push({ s: +k, j, ...y }))); if (!a.length) ignore.push(l.trim()); }
    return { S, ignore, dates, base };
  }
  // ---- tableau ----
  const COL = [['date', /^(date|jour prevu)$/], ['sem', /^(semaine|sem|week|wk|s)\b/], ['jour', /^(jour|day)/], ['type', /^(activite|type|sport|seance|discipline|activity|workout|entrainement|exercice|session)/], ['km', /^(distance|km|kilom|miles?)/], ['min', /^(duree|temps|minutes?|min|duration|time)/], ['note', /^(note|detail|description|commentaire|consigne|contenu|comment|intensite|allure|objectif|focus)/]];
  function tableau(R, cats) {
    const S = [], ignore = []; let H = null, sem = -1, ds = null, der = -1, dates = false, titre = null, vu = false, dim = false;
    const DETAIL = /^(details?|notes?|consignes?|recup\w*|commentaires?|remarques?|allures?|precisions?|intensite|objectifs?|comments?)\b/, CORPS = /^(description|seances?|entrainements?|contenu|matin|soir|am|pm|midi|activites?|workout|programme)\b/;
    for (const r of R) {
      const c = r.map(x => String(x ?? '').trim()); if (!c.some(Boolean)) continue;
      const js = c.map(jourDe), nj = new Set(js.filter(x => x >= 0)).size, ws = c.map(x => { const m = net(x).match(/^(?:semaine|sem\.?|week|wk|s|w)\s*(\d{1,2})$/); return m ? +m[1] - 1 : -1; });
      if (nj >= 3 && c.filter(Boolean).length <= nj + 4) { const a = js.indexOf(6), b = js.indexOf(0); dim = a >= 0 && b >= 0 && a < b; H = { k: 'jours', js: js.map(x => x === 6 && dim ? -7 : x), neuf: true }; continue; }
      const tl = net(c.filter(Boolean).join(' ')), mt = tl.length < 60 && !js.some(x => x >= 0) && (tl.match(SEM) || tl.match(/^\s*(\d{1,2})\s+(?=.*\bsemaine\b)/) || tl.match(/\bsemaine\s*[:#n°]*\s*(\d{1,2})\s*$/)); if (mt && c.filter(Boolean).length <= 2 && !mesure(tl).km) { titre = +mt[1] - 1; continue; }
      if (ws.filter(x => x >= 0).length >= 2) { H = { k: 'sems', ws }; continue; }
      const cols = {}; c.forEach((x, i) => { const k = COL.find(q => q[1].test(net(x)))?.[0]; if (k && x.length < 30 && cols[k] == null) cols[k] = i; });
      if (Object.keys(cols).length >= 2 && !mesure(c.join(' ')).km && c.filter(Boolean).every(x => x.length < 40) && (cols.date != null || cols.jour != null || cols.sem != null)) { H = { k: 'cols', cols, mi: /mile/.test(net(c[cols.km] ?? '')) }; continue; }
      if (!H) { ignore.push(c.filter(Boolean).join(' ')); continue; }
      if (H.k === 'jours') {
        const jr = i => H.js[i] === -7 ? -1 : H.js[i], ok = i => H.js[i] >= 0 || H.js[i] === -7, p = c.findIndex((x, i) => !ok(i) && x), pj = H.js.findIndex((x, i) => ok(i)), lab = p >= 0 && p < pj ? net(c[p]) : '', dl = lab && !/^\d+$/.test(lab) ? dateDe(c[p]) : null, m = !dl && lab.match(/\d{1,2}/);
        if (DETAIL.test(lab)) { // précisions pour les séances de la rangée du dessus
          c.forEach((x, i) => { if (!ok(i) || !x || VIDE.test(x)) return; const j = jr(i), y = S.filter(z => z.s === sem && z.j === j).at(-1); if (y) { y.note = [y.note, propre(x)].filter(Boolean).join(' · ').slice(0, 500); if (JOURJ.test(net(x)) && y.type === 'course') y.course = true; } }); H.neuf = false; continue; }
        if (dl) { const b = dt(dl.date); if (dim) b.setDate(b.getDate() + 1); b.setDate(b.getDate() - (b.getDay() + 6) % 7);
          c.forEach((x, i) => { if (!ok(i) || !x) return; const d = new Date(b); d.setDate(d.getDate() + jr(i)); const y = seancesDe(/^\d+(?:[.,]\d+)?$/.test(x) ? x + ' km' : x, cats); if (y) y.forEach(z => S.push({ date: deIso(d), ...z })); else ignore.push(x); }); dates = true; continue; }
        const av = sem; if (m && +m[0] > 0 && +m[0] < 60 && /^\D{0,10}\d{1,2}\D*$/.test(lab)) sem = +m[0] - 1; else if (titre !== null && H.neuf) sem = titre; else if (!(CORPS.test(lab) && !H.neuf)) sem = av + 1; H.neuf = false; titre = null;
        c.forEach((x, i) => { if (!ok(i) || !x) return; const nu = /^\d+(?:[.,]\d+)?$/.test(x) ? x + ' km' : x, y = seancesDe(nu, cats); if (y) y.forEach(z => S.push({ s: sem, j: jr(i), ...z })); else ignore.push(x); });
        if (S.length) vu = true;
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
    return { S, ignore, dates, vu, dim };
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
  function fini({ S, ignore, dates, dim, base }) {
    let debut = base || null;
    if (dates) { const d = S.filter(x => x.date).map(x => x.date).sort(); if (d.length) { const m = dt(d[0]); m.setDate(m.getDate() - (m.getDay() + 6) % 7); debut = deIso(m); S = S.filter(x => x.date).map(({ date, ...x }) => { const e = Math.round((dt(date) - m) / 864e5); return { s: Math.floor(e / 7), j: e % 7, ...x }; }); } }
    const mi = Math.min(...S.map(x => x.s)); if (S.length && mi) S.forEach(x => x.s -= mi);
    S.sort((a, b) => a.s - b.s || a.j - b.j);
    return { seances: S.map(x => ({ s: x.s, j: x.j, type: x.type, opt: /\boption(?:nel(?:le)?)?\b/.test(net(x.note).replace(/echauff\w*\.?\s*\(option\w*\)/g, '')), km: x.km || null, min: x.min || null, surf: x.surf || null, note: x.note || '', course: !!x.course })), debut, dim: !!dim && !dates, ignore: [...new Set(ignore)] };
  }
  const api = {
    cats: [], seancesDe, mesure, dateDe,
    grille(R) { const a = tableau(R, api.cats), b = texte(R.map(r => r.map(x => String(x ?? '').trim()).filter(Boolean).join(' | ')).join('\n'), api.cats); return fini(a.vu && a.S.length || a.S.length >= b.S.length ? a : b); },
    lire(t) {
      t = String(t).replace(/^\ufeff/, '').replace(/^\s*```.*$/gm, '').replace(/\u00a0|\u202f/g, ' ');
      if (/BEGIN:VCALENDAR/.test(t)) return fini(ics(t));
      const a = texte(t, api.cats), g = csv(t); if (g) { const b = tableau(g, api.cats); if (b.S.length && (b.vu || b.S.length >= a.S.length)) return fini(b); }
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
        // tableau à jours : on retrouve les colonnes, puis les rangées, et on s'arrête où le tableau finit
        const e = R.findIndex(r => new Set(r.c.map(c => jourDe(c.t)).filter(j => j >= 0)).size >= 4);
        if (e < 0) continue;
        const T = R[e].c, dj = T.findIndex(c => jourDe(c.t) >= 0), X0 = T[dj].x, tt = R.slice(0, e).map(r => r.c.map(c => c.t).join(' ')).concat(R.slice(e + 1).filter(r => r.y > R[e].y).map(r => r.c.map(c => c.t).join(' '))).filter(x => /semaine|week/i.test(x) && /\d/.test(x)).at(-1);
        if (tt) gr.push([tt]); gr.push(['', ...T.slice(dj).map(c => c.t)]);
        const C = T.slice(dj), corps = R.slice(e + 1).flatMap(r => r.i), pres = q => C.some(c => Math.abs(c.x - q.x) < 4), dr = corps.filter(q => q.x > X0 - 4), gauche = dr.length && dr.filter(pres).length / dr.length > .45;
        const col = q => { if (!gauche) { const m = q.x + q.w / 2; return C.reduce((b, c, i) => Math.abs((c.x + c.f) / 2 - m) < Math.abs((C[b].x + C[b].f) / 2 - m) ? i : b, 0); }
          let b = 0; C.forEach((c, i) => { if (q.x >= c.x - 4) b = i; }); while (b + 1 < C.length && q.x + q.w > C[b + 1].x + 20) b++; return b; }; // une case fusionnée compte pour son dernier jour
        const bl = []; let y0 = null;
        for (const r of R.slice(e + 1)) { const h = Math.max(...r.i.map(q => q.h)); if (y0 === null || y0 - r.y > h * 1.55) bl.push([]); y0 = r.y; bl.at(-1).push(r); }
        const L = [];
        for (const b of bl) {
          const it = b.flatMap(r => r.i), d = it.filter(q => q.x > X0 - 4), g = it.filter(q => q.x + q.w <= X0 + 2);
          if (gauche && L.length && d.length && d.filter(q => pres(q) || it.some(o => o !== q && Math.abs(o.y - q.y) < 3 && pres(o) && o.x < q.x && col(o) === col(q))).length / d.length < .6) break;
          if (/^\W*(legende|charge|volume|conseils?|remarques?)\b/.test(net((g[0] || d[0] || { t: '' }).t))) break;
          const li = ['', ...C.map(() => '')]; let sl = {};
          for (const r of b) for (const q of r.i) { const k = q.x + q.w <= X0 + 2 && q.x < X0 - 4 ? 0 : col(q) + 1; li[k] += (li[k] ? ' ' : '') + q.t; }
          if (li.slice(1).some(Boolean) || li[0]) L.push(li);
        }
        const avec = L.some(l => l[0]); L.forEach((l, k) => { if (!k || !avec || l[0]) gr.push(l); else gr[gr.length - 1] = gr.at(-1).map((x, i) => (x + ' ' + (l[i] || '')).trim()); });
      }
      const a = api.lire(li.join('\n')); if (!gr.length) return a; const b = api.grille(gr); return b.seances.length >= 3 ? b : a;
    }
  };
  return api;
})();
if (typeof module !== 'undefined') module.exports = Lecture;
