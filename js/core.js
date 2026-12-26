/* Le Grand Aigle — noyau de calculs (aucune dépendance) */
(function (global) {
  'use strict';

  const CENTRE = "Centre d'encadrement d'Excellence Le Grand Aigle";
  const VERSION_DONNEES = 1;

  const CLASSES = [
    { id: '3EME',   nom: '3ème',        ordre: 1 },
    { id: '2NDE_A', nom: '2nde A',      ordre: 2 },
    { id: '2NDE_B', nom: '2nde B',      ordre: 3 },
    { id: '2NDE_C', nom: '2nde C',      ordre: 4 },
    { id: '1ERE_A', nom: '1ère A',      ordre: 5 },
    { id: '1ERE_C', nom: '1ère C',      ordre: 6 },
    { id: '1ERE_D', nom: '1ère D',      ordre: 7 },
    { id: 'TERM_A', nom: 'Terminale A', ordre: 8 },
    { id: 'TERM_C', nom: 'Terminale C', ordre: 9 },
    { id: 'TERM_D', nom: 'Terminale D', ordre: 10 }
  ];

  const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JOURS_LONGS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  const pad = n => String(n).padStart(2, '0');

  function todayISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function monthKey(d) {
    if (typeof d === 'string') return d.slice(0, 7);
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }
  function dateFromISO(iso) {
    const p = String(iso || '').split('-').map(Number);
    return new Date(p[0], (p[1] || 1) - 1, p[2] || 1, 12, 0, 0);
  }
  function formatDateLong(iso) {
    const d = dateFromISO(iso);
    return JOURS_LONGS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS_LONGS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function formatDateShort(iso) {
    if (!iso) return '';
    const d = dateFromISO(iso);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function monthLabel(key, court) {
    if (!key) return '';
    const p = key.split('-');
    const m = Number(p[1]) - 1;
    return (court ? MOIS_COURTS[m] : MOIS_LONGS[m]) + ' ' + p[0];
  }
  function monthsBetween(startKey, endKey) {
    if (!startKey || !endKey || startKey > endKey) return [];
    let [y, m] = startKey.split('-').map(Number);
    const [ey, em] = endKey.split('-').map(Number);
    const out = [];
    let guard = 0;
    while ((y < ey || (y === ey && m <= em)) && guard < 600) {
      out.push(y + '-' + pad(m));
      m++;
      if (m > 12) { m = 1; y++; }
      guard++;
    }
    return out;
  }
  function parseTime(h) {
    if (!h || typeof h !== 'string') return null;
    const m = h.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    const hh = Number(m[1]), mm = Number(m[2]);
    if (hh > 23 || mm > 59) return null;
    return hh * 60 + mm;
  }
  function lateness(heure, limite) {
    const a = parseTime(heure), l = parseTime(limite);
    if (a === null || l === null) return { minutes: null, retard: null };
    const minutes = Math.max(0, a - l);
    return { minutes, retard: minutes > 0 };
  }
  function formatMinutes(m) {
    if (m === null || m === undefined || isNaN(m)) return '—';
    m = Math.round(m);
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60), r = m % 60;
    return r ? h + ' h ' + pad(r) : h + ' h';
  }
  function formatClock(minutes) {
    if (minutes === null || minutes === undefined || isNaN(minutes)) return '—';
    minutes = Math.round(minutes);
    return pad(Math.floor(minutes / 60) % 24) + ':' + pad(minutes % 60);
  }
  function formatNumber(n) {
    const v = Number(n || 0);
    return v.toLocaleString('fr-FR', { maximumFractionDigits: 0 });
  }
  function formatFCFA(n) {
    if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '—';
    return formatNumber(n) + ' FCFA';
  }
  function formatPercent(x) {
    if (x === null || x === undefined || isNaN(x)) return '—';
    return Math.round(x * 100) + ' %';
  }
  function normalizeCode(s) {
    return String(s || '').trim().toUpperCase().replace(/\s+/g, '');
  }
  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function fullName(e) {
    if (!e) return '';
    return [String(e.nom || '').toUpperCase(), String(e.prenom || '').trim()].filter(Boolean).join(' ');
  }
  function initials(e) {
    if (!e) return '?';
    return ((e.prenom || '').charAt(0) + (e.nom || '').charAt(0)).toUpperCase() || '?';
  }
  function schoolYear(d) {
    d = d || new Date();
    const y = d.getFullYear();
    return d.getMonth() >= 8 ? y + '-' + (y + 1) : (y - 1) + '-' + y;
  }
  function initialState(now) {
    now = now || new Date();
    const stamp = now.toISOString();
    return {
      meta: { version: VERSION_DONNEES, centre: CENTRE, anneeScolaire: schoolYear(now), createdAt: stamp, updatedAt: stamp },
      classes: CLASSES.map(c => Object.assign({}, c, { heureLimite: '08:00', fraisInscription: null, mensualite: null })),
      eleves: [], paiements: [], depenses: [], entreesDiverses: [], presences: [], journal: []
    };
  }
  function migrate(state) {
    if (!state.meta) state.meta = { version: 1, centre: CENTRE, anneeScolaire: schoolYear(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    ['eleves', 'paiements', 'depenses', 'entreesDiverses', 'presences', 'journal'].forEach(k => { if (!Array.isArray(state[k])) state[k] = []; });
    if (!Array.isArray(state.classes) || !state.classes.length) state.classes = initialState().classes;
    state.classes.forEach(c => {
      if (c.heureLimite === undefined) c.heureLimite = '08:00';
      if (c.fraisInscription === undefined) c.fraisInscription = null;
      if (c.mensualite === undefined) c.mensualite = null;
    });
    return state;
  }
  function getClass(state, id) { return (state.classes || []).find(c => c.id === id) || null; }
  function sortedClasses(state) { return (state.classes || []).slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0)); }
  function sortedStudents(list) { return (list || []).slice().sort((a, b) => fullName(a).localeCompare(fullName(b), 'fr')); }
  function isConfigured(v) { return v !== null && v !== undefined && v !== '' && !isNaN(Number(v)); }
  function paymentsOfStudent(state, eleveId) { return (state.paiements || []).filter(p => p.eleveId === eleveId); }

  function registrationSummary(student, state) {
    const cls = getClass(state, student.classeId);
    const configured = !!(cls && isConfigured(cls.fraisInscription));
    const due = configured ? Number(cls.fraisInscription) : 0;
    const paid = paymentsOfStudent(state, student.id).filter(p => p.type === 'inscription').reduce((s, p) => s + Number(p.montant || 0), 0);
    const outstanding = Math.max(0, due - paid);
    let status;
    if (!configured) status = 'non_defini';
    else if (due === 0 || paid >= due) status = 'paye';
    else if (paid > 0) status = 'partiel';
    else status = 'impaye';
    return { due, paid, outstanding, configured, status };
  }
  function monthlySummary(student, state, month) {
    const cls = getClass(state, student.classeId);
    const configured = !!(cls && isConfigured(cls.mensualite));
    const due = configured ? Number(cls.mensualite) : 0;
    const paid = paymentsOfStudent(state, student.id).filter(p => p.type === 'mensualite' && p.periode === month).reduce((s, p) => s + Number(p.montant || 0), 0);
    const outstanding = Math.max(0, due - paid);
    let status;
    if (!configured) status = 'non_defini';
    else if (due === 0 || paid >= due) status = 'paye';
    else if (paid > 0) status = 'partiel';
    else status = 'impaye';
    return { due, paid, outstanding, configured, status };
  }
  function studentMonths(student, state, asOfMonth) {
    if (student.statut === 'en_attente') return [];
    const start = monthKey(student.dateInscription || todayISO());
    let end = asOfMonth || monthKey();
    if (student.statut === 'sorti' && student.dateSortie) {
      const ds = monthKey(student.dateSortie);
      if (ds < end) end = ds;
    }
    if (start > end) return [];
    return monthsBetween(start, end);
  }
  function studentFinancials(student, state, asOfMonth) {
    asOfMonth = asOfMonth || monthKey();
    const reg = registrationSummary(student, state);
    const months = studentMonths(student, state, asOfMonth).map(m => Object.assign({ month: m }, monthlySummary(student, state, m)));
    const current = months.find(m => m.month === asOfMonth) || null;
    let monthlyDue = 0, monthlyPaid = 0, monthlyOutstanding = 0, arrear = 0;
    months.forEach(m => { monthlyDue += m.due; monthlyPaid += m.paid; monthlyOutstanding += m.outstanding; if (m.month < asOfMonth) arrear += m.outstanding; });
    return { registration: reg, months, current, monthlyDue, monthlyPaid, monthlyOutstanding, arrear, totalDue: reg.due + monthlyDue, totalPaid: reg.paid + monthlyPaid, totalOutstanding: reg.outstanding + monthlyOutstanding, currentOutstanding: current ? current.outstanding : 0 };
  }

  function attendanceStats(state, opts) {
    opts = opts || {};
    const recs = (state.presences || []).filter(r => {
      if (opts.classeId && r.classeId !== opts.classeId) return false;
      if (opts.from && r.date < opts.from) return false;
      if (opts.to && r.date > opts.to) return false;
      return true;
    });
    const presents = recs.filter(r => r.statut === 'present');
    const absents = recs.filter(r => r.statut === 'absent');
    const late = presents.filter(r => r.retard === true);
    const onTime = presents.filter(r => r.retard === false);
    const totalMinLate = late.reduce((s, r) => s + (Number(r.minutesRetard) || 0), 0);
    const arrivals = presents.map(r => parseTime(r.heure)).filter(v => v !== null);
    const avgArrival = arrivals.length ? arrivals.reduce((a, b) => a + b, 0) / arrivals.length : null;
    return { total: recs.length, presents: presents.length, absents: absents.length, late: late.length, onTime: onTime.length, other: presents.length - late.length - onTime.length, tauxPresence: recs.length ? presents.length / recs.length : null, tauxPonctualite: presents.length ? onTime.length / presents.length : null, tauxRetard: presents.length ? late.length / presents.length : null, minutesRetardTotal: totalMinLate, retardMoyen: late.length ? totalMinLate / late.length : null, heureMoyenneArrivee: avgArrival };
  }
  function dailyAttendanceSeries(state, opts) {
    opts = opts || {};
    const days = opts.days || 14;
    const now = opts.now || new Date();
    const map = {};
    (state.presences || []).forEach(r => {
      if (opts.classeId && r.classeId !== opts.classeId) return;
      (map[r.date] = map[r.date] || []).push(r);
    });
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
      const iso = todayISO(d);
      const st = attendanceStats({ presences: map[iso] || [] });
      out.push({ date: iso, jour: JOURS_LONGS[d.getDay()].slice(0, 3), jourNum: d.getDate(), total: st.total, presents: st.presents, absents: st.absents, late: st.late, onTime: st.onTime, tauxPresence: st.tauxPresence, tauxPonctualite: st.tauxPonctualite });
    }
    return out;
  }

  function financeOverview(state, now) {
    now = now || new Date();
    const month = monthKey(now);
    const today = todayISO(now);
    const ps = state.paiements || [], ds = state.depenses || [], es = state.entreesDiverses || [];
    const sum = (arr, f) => arr.reduce((s, x) => s + Number((f ? f(x) : x.montant) || 0), 0);
    const totalPaiements = sum(ps);
    const inscriptions = sum(ps.filter(p => p.type === 'inscription'));
    const mensualites = sum(ps.filter(p => p.type === 'mensualite'));
    const autresPaiements = sum(ps.filter(p => p.type === 'autre'));
    const autresEntrees = sum(es);
    const totalEncaisse = totalPaiements + autresEntrees;
    const totalDepenses = sum(ds);
    const monthPaiements = sum(ps.filter(p => String(p.date || '').slice(0, 7) === month));
    const monthEntrees = sum(es.filter(e => String(e.date || '').slice(0, 7) === month));
    const monthEncaisse = monthPaiements + monthEntrees;
    const monthDepenses = sum(ds.filter(d => String(d.date || '').slice(0, 7) === month));
    const todayEncaisse = sum(ps.filter(p => p.date === today)) + sum(es.filter(e => e.date === today));
    const todayDepenses = sum(ds.filter(d => d.date === today));
    return { totalEncaisse, totalDepenses, solde: totalEncaisse - totalDepenses, inscriptions, mensualites, autresPaiements, autresEntrees, month, monthEncaisse, monthDepenses, monthSolde: monthEncaisse - monthDepenses, todayEncaisse, todayDepenses };
  }
  function monthlyFinanceSeries(state, months, now) {
    months = months || 6;
    now = now || new Date();
    const keys = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1, 12);
      keys.push(monthKey(d));
    }
    return keys.map(k => {
      const rec = (state.paiements || []).filter(p => String(p.date || '').slice(0, 7) === k).reduce((s, p) => s + Number(p.montant || 0), 0) + (state.entreesDiverses || []).filter(e => String(e.date || '').slice(0, 7) === k).reduce((s, e) => s + Number(e.montant || 0), 0);
      const dep = (state.depenses || []).filter(d => String(d.date || '').slice(0, 7) === k).reduce((s, d) => s + Number(d.montant || 0), 0);
      return { month: k, label: monthLabel(k, true), recettes: rec, depenses: dep, solde: rec - dep };
    });
  }
  function activeStudents(state) { return (state.eleves || []).filter(e => e.statut === 'inscrit'); }
  function financeParClasse(state, asOfMonth) {
    asOfMonth = asOfMonth || monthKey();
    return sortedClasses(state).map(cls => {
      const students = activeStudents(state).filter(e => e.classeId === cls.id);
      let attendu = 0, encaisse = 0, reste = 0;
      students.forEach(e => {
        const f = studentFinancials(e, state, asOfMonth);
        attendu += f.totalDue; encaisse += f.totalPaid; reste += f.totalOutstanding;
      });
      return { classe: cls, effectif: students.length, attendu, encaisse, reste };
    });
  }
  function impayes(state, asOfMonth) {
    asOfMonth = asOfMonth || monthKey();
    return activeStudents(state).map(e => {
      const f = studentFinancials(e, state, asOfMonth);
      return { eleve: e, classe: getClass(state, e.classeId), current: f.currentOutstanding, arrear: f.arrear, registration: f.registration.outstanding, total: f.totalOutstanding, configured: (f.current ? f.current.configured : false) };
    }).filter(x => x.total > 0).sort((a, b) => b.total - a.total);
  }
  function paymentStatusCounts(state, asOfMonth) {
    asOfMonth = asOfMonth || monthKey();
    const counts = { paye: 0, partiel: 0, impaye: 0, non_defini: 0, non_applicable: 0 };
    activeStudents(state).forEach(e => {
      const f = studentFinancials(e, state, asOfMonth);
      const st = f.current ? f.current.status : 'non_applicable';
      counts[st] = (counts[st] || 0) + 1;
    });
    return counts;
  }
  function lastOperations(state, limit) {
    limit = limit || 10;
    const ops = [];
    (state.paiements || []).forEach(p => {
      const e = (state.eleves || []).find(x => x.id === p.eleveId);
      const label = p.type === 'inscription' ? "Frais d'inscription" : (p.type === 'mensualite' ? 'Mensualité ' + monthLabel(p.periode, true) : (p.libelle || 'Autre encaissement'));
      ops.push({ id: p.id, kind: 'entree', date: p.date || '', libelle: label + (e ? ' — ' + fullName(e) : ''), montant: Number(p.montant || 0) });
    });
    (state.entreesDiverses || []).forEach(x => ops.push({ id: x.id, kind: 'entree', date: x.date || '', libelle: x.libelle || 'Autre entrée', montant: Number(x.montant || 0) }));
    (state.depenses || []).forEach(d => ops.push({ id: d.id, kind: 'depense', date: d.date || '', libelle: d.libelle || d.categorie || 'Dépense', montant: -Number(d.montant || 0) }));
    ops.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return ops.slice(0, limit);
  }

  const api = { CENTRE, VERSION_DONNEES, CLASSES, MOIS_COURTS, MOIS_LONGS, JOURS_LONGS, pad, todayISO, monthKey, dateFromISO, formatDateLong, formatDateShort, monthLabel, monthsBetween, parseTime, lateness, formatMinutes, formatClock, formatNumber, formatFCFA, formatPercent, normalizeCode, uid, fullName, initials, schoolYear, initialState, migrate, getClass, sortedClasses, sortedStudents, isConfigured, registrationSummary, monthlySummary, studentFinancials, studentMonths, attendanceStats, dailyAttendanceSeries, financeOverview, monthlyFinanceSeries, activeStudents, financeParClasse, impayes, paymentStatusCounts, lastOperations };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.GACore = api;
})(typeof window !== 'undefined' ? window : globalThis);
