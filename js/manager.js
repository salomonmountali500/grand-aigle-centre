/* Le Grand Aigle — espace Gestionnaire */
(function () {
  'use strict';
  const C = window.GACore, V = window.GAVault;
  const ROLE = 'gestionnaire';
  const app = document.getElementById('app');

  let state = null, vault = null, dataKeyB64 = null;
  let ui = {
    tab: 'accueil', elevesFilter: 'tous', search: '', selectedStudentId: null,
    appelDate: C.todayISO(), appelClasse: null, appelDraft: null, appelDirty: false,
    argentTab: 'paiements', suiviMois: '', modal: null
  };
  let toastTimer = null;
  const SESSION_KEY = 'ga_gestion_key';

  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nowHHMM = () => { const d = new Date(); return C.pad(d.getHours()) + ':' + C.pad(d.getMinutes()); };

  const ICONS = {
    home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v14h16v-4"/><path d="M16 12h6v6h-6a3 3 0 0 1 0-6z"/>',
    settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1 14h6M9 8h6M17 16h6"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    chevron: '<path d="M9 18l6-6-6-6"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>'
  };
  const icon = (name, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';

  function toast(msg, isError) {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg; el.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.className = 'toast' + (isError ? ' error' : ''); }, 3200);
  }
  function setSavePill(status) {
    const el = document.getElementById('save-pill'); if (!el) return;
    const label = status === 'saving' ? 'Enregistrement…' : status === 'error' ? 'Non enregistré' : 'À jour';
    el.className = 'save-pill' + (status === 'saving' ? ' saving' : status === 'error' ? ' error' : '');
    el.innerHTML = '<i class="dot"></i><span>' + label + '</span>';
  }

  let baseline = null, lockWatch = null;
  const cloneState = s => JSON.parse(JSON.stringify(s));
  function snapshotState(s) { const c = cloneState(s); delete c.journal; if (c.meta) delete c.meta.updatedAt; return c; }
  const moneyLabel = v => C.isConfigured(v) ? C.formatFCFA(Number(v)) : 'non défini';
  const statutLabel = v => v === 'inscrit' ? 'inscrit' : v === 'en_attente' ? 'en attente' : v === 'sorti' ? 'sorti' : String(v || '—');
  function describeChanges(before, after, message) {
    if (!before) return [];
    const out = [], byId = a => { const m = {}; (a || []).forEach(x => { m[x.id] = x; }); return m; };
    const bc = byId(before.classes), ac = byId(after.classes);
    (after.classes || []).forEach(c => {
      const p = bc[c.id]; if (!p) return;
      if (p.heureLimite !== c.heureLimite) out.push(c.nom + ' : heure limite ' + (p.heureLimite || '—') + ' → ' + (c.heureLimite || '—'));
      if (p.fraisInscription !== c.fraisInscription) out.push(c.nom + ' : frais d\'inscription ' + moneyLabel(p.fraisInscription) + ' → ' + moneyLabel(c.fraisInscription));
      if (p.mensualite !== c.mensualite) out.push(c.nom + ' : mensualité ' + moneyLabel(p.mensualite) + ' → ' + moneyLabel(c.mensualite));
    });
    const be = byId(before.eleves), ae = byId(after.eleves), classNom = (s, id) => { const c = (s.classes || []).find(x => x.id === id); return c ? c.nom : '—'; };
    (after.eleves || []).forEach(e => {
      const p = be[e.id];
      if (!p) { out.push('Élève ajouté : ' + C.fullName(e) + ' — ' + classNom(after, e.classeId) + (e.statut === 'en_attente' ? ' (en attente)' : '')); return; }
      if (p.nom !== e.nom || p.prenom !== e.prenom) out.push('Identité modifiée : ' + C.fullName(p) + ' → ' + C.fullName(e));
      if (p.classeId !== e.classeId) out.push(C.fullName(e) + ' : classe ' + classNom(before, p.classeId) + ' → ' + classNom(after, e.classeId));
      if (p.statut !== e.statut) out.push(C.fullName(e) + ' : statut ' + statutLabel(p.statut) + ' → ' + statutLabel(e.statut));
      if ((p.tuteurNom || '') !== (e.tuteurNom || '')) out.push(C.fullName(e) + ' : tuteur ' + (p.tuteurNom || '—') + ' → ' + (e.tuteurNom || '—'));
      const pt = p.tuteurTelephone || p.telephone || '', et = e.tuteurTelephone || e.telephone || ''; if (pt !== et) out.push(C.fullName(e) + ' : téléphone du tuteur ' + (pt || '—') + ' → ' + (et || '—'));
    });
    (before.eleves || []).forEach(e => { if (!ae[e.id]) out.push('Élève supprimé : ' + C.fullName(e)); });
    const labelPayment = (p, s) => { const e = (s.eleves || []).find(x => x.id === p.eleveId); const t = p.type === 'inscription' ? 'frais d\'inscription' : p.type === 'mensualite' ? 'mensualité ' + C.monthLabel(p.periode, true) : (p.libelle || 'paiement'); return (e ? C.fullName(e) : 'Élève') + ' — ' + t + ' : ' + C.formatFCFA(p.montant); };
    const bp = byId(before.paiements), ap = byId(after.paiements);
    (after.paiements || []).forEach(p => { if (!bp[p.id]) out.push('Paiement ajouté : ' + labelPayment(p, after)); else if (JSON.stringify(bp[p.id]) !== JSON.stringify(p)) out.push('Paiement modifié : ' + labelPayment(p, after)); });
    (before.paiements || []).forEach(p => { if (!ap[p.id]) out.push('Paiement supprimé : ' + labelPayment(p, before)); });
    const bd = byId(before.depenses), ad = byId(after.depenses);
    (after.depenses || []).forEach(d => { if (!bd[d.id]) out.push('Dépense ajoutée : ' + (d.libelle || d.categorie || 'Dépense') + ' — ' + C.formatFCFA(d.montant)); else if (JSON.stringify(bd[d.id]) !== JSON.stringify(d)) out.push('Dépense modifiée : ' + (d.libelle || d.categorie || 'Dépense') + ' — ' + C.formatFCFA(d.montant)); });
    (before.depenses || []).forEach(d => { if (!ad[d.id]) out.push('Dépense supprimée : ' + (d.libelle || d.categorie || 'Dépense') + ' — ' + C.formatFCFA(d.montant)); });
    const bi = byId(before.entreesDiverses), ai = byId(after.entreesDiverses);
    (after.entreesDiverses || []).forEach(x => { if (!bi[x.id]) out.push('Entrée diverse ajoutée : ' + (x.libelle || 'Entrée') + ' — ' + C.formatFCFA(x.montant)); else if (JSON.stringify(bi[x.id]) !== JSON.stringify(x)) out.push('Entrée diverse modifiée : ' + (x.libelle || 'Entrée') + ' — ' + C.formatFCFA(x.montant)); });
    (before.entreesDiverses || []).forEach(x => { if (!ai[x.id]) out.push('Entrée diverse supprimée : ' + (x.libelle || 'Entrée') + ' — ' + C.formatFCFA(x.montant)); });
    const pg = s => { const g = {}; (s.presences || []).forEach(r => { const k = r.date + '|' + r.classeId; if (!g[k]) g[k] = { date: r.date, classeId: r.classeId, presents: 0, retards: 0, absents: 0 }; if (r.statut === 'absent') g[k].absents++; else { g[k].presents++; if (r.retard === true) g[k].retards++; } }); return g; };
    const bpg = pg(before), apg = pg(after);
    Object.keys(apg).forEach(k => { const a = apg[k], b = bpg[k]; if (!b || JSON.stringify(a) !== JSON.stringify(b)) out.push((b ? 'Appel modifié' : 'Appel enregistré') + ' du ' + C.formatDateShort(a.date) + ' — ' + classNom(after, a.classeId) + ' : ' + a.presents + ' présent(s), ' + a.retards + ' retard(s), ' + a.absents + ' absent(s)'); });
    Object.keys(bpg).forEach(k => { if (!apg[k]) out.push('Appel supprimé du ' + C.formatDateShort(bpg[k].date) + ' — ' + classNom(before, bpg[k].classeId)); });
    if (!out.length && message) out.push(message);
    return out.slice(0, 12);
  }

  let saveQueue = Promise.resolve();
  function persist(message) {
    saveQueue = saveQueue.then(doPersist, doPersist);
    return saveQueue;
    async function doPersist() {
      if (!vault || !state || !dataKeyB64) return false;
      setSavePill('saving');
      let auditId = null;
      try {
        const fresh = await V.fetchVault();
        if (fresh.lock && fresh.lock.locked) { vault = fresh; renderLocked(); startLockWatch(); toast("Applications bloquées. Contactez le docteur Salomon.", true); setSavePill('error'); return false; }
        const changes = describeChanges(baseline, state, message);
        if (changes.length) {
          if (!Array.isArray(state.journal)) state.journal = [];
          auditId = C.uid('log');
          state.journal.unshift({ id: auditId, date: new Date().toISOString(), action: message || 'Modification enregistrée', auteur: 'Gestionnaire', changes: changes });
          if (state.journal.length > 500) state.journal.length = 500;
        }
        state.meta.updatedAt = new Date().toISOString();
        const next = await V.resealVault(fresh, state, dataKeyB64);
        await V.saveVault(next);
        vault = next;
        try { localStorage.setItem('ga_sync_ts', String(Date.now())); } catch (e) {}
        baseline = snapshotState(state);
        setSavePill('saved');
        if (message) toast(message);
        return true;
      } catch (e) {
        if (auditId && Array.isArray(state.journal)) state.journal = state.journal.filter(x => x.id !== auditId);
        setSavePill('error');
        toast("Enregistrement impossible. Vérifiez Internet puis réessayez.", true);
        return false;
      }
    }
  }

  const loadingHtml = '<div class="loading-screen"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="spinner"></div><div style="font-weight:700">Ouverture de l\'espace gestionnaire…</div></div>';

  let installPrompt = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  function updateInstallUI() {
    const hide = standalone();
    document.querySelectorAll('[data-install-block], [data-action="install"]').forEach(b => { b.style.display = hide ? 'none' : ''; });
  }
  async function doInstall() {
    if (installPrompt) {
      installPrompt.prompt();
      let choice = null; try { choice = await installPrompt.userChoice; } catch (e) {}
      installPrompt = null; updateInstallUI();
      if (choice && choice.outcome === 'accepted') toast('Installation lancée.');
      return;
    }
    const help = document.getElementById('install-help');
    if (help) { help.classList.add('install-help-show'); help.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    toast("Menu ⋮ de Chrome puis « Ajouter à l'écran d'accueil ».");
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; updateInstallUI(); });
  window.addEventListener('appinstalled', () => { installPrompt = null; updateInstallUI(); toast('Aigle Gestion est installée sur le téléphone.'); });

  function installBlockHtml() {
    return '<div class="install-box" data-install-block><div class="small bold">Installer Aigle Gestion sur le téléphone</div><div class="tiny muted" style="margin:4px 0 10px">Ajoutez l\'application à l\'écran d\'accueil pour retrouver le centre en un geste.</div><button type="button" class="btn btn-soft btn-block" data-action="install">Installer Aigle Gestion</button><div class="tiny muted" id="install-help" style="margin-top:8px">Si le bouton ne réagit pas : ouvrez le menu ⋮ de Chrome, puis « Ajouter à l\'écran d\'accueil ».</div></div>';
  }

  function installBannerHtml() {
    return '<div class="install-banner-wrap" data-install-block><div class="install-box install-banner"><div class="install-banner-text"><div class="small bold">Installer Aigle Gestion sur le téléphone</div><div class="tiny muted">Ajoutez l\'application à l\'écran d\'accueil pour la retrouver en un geste.</div></div><button type="button" class="btn btn-soft" data-action="install">Installer l\'application</button></div></div>';
  }

  async function init() {
    app.innerHTML = loadingHtml;
    try {
      vault = await V.fetchVault();
      if (isLocked()) { renderLocked(); startLockWatch(); return; }
      const stored = sessionStorage.getItem(SESSION_KEY);
      if (stored) {
        try {
          const opened = await V.unlockWithDataKey(vault, stored);
          state = C.migrate(opened.state); baseline = snapshotState(state); dataKeyB64 = stored;
          afterLogin(); return;
        } catch (e) { sessionStorage.removeItem(SESSION_KEY); }
      }
      renderLogin();
      startLockWatch();
    } catch (e) {
      renderLogin(e.message === 'reseau' ? 'Connexion Internet nécessaire pour ouvrir l\'application.' : 'La base du centre ne répond pas pour le moment.');
    }
  }

  function renderLogin(error) {
    app.innerHTML = '<div class="auth-screen"><div class="auth-wrap">' +
      '<div class="auth-brand"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="kicker">Centre d\'encadrement d\'excellence</div><h1>Le Grand Aigle</h1><p>Espace Gestionnaire</p></div>' +
      '<div class="auth-card"><h2>Connexion</h2><p class="sub">Saisissez votre code de gestionnaire pour accéder aux inscriptions, aux appels et aux paiements.</p>' +
      '<form id="login-form" data-form="login" novalidate><div class="field"><label for="code">Code gestionnaire</label><input id="code" class="code-input" type="password" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="AIGLE-GEST-••••••••" required></div>' +
      '<div id="login-error" class="alert error"' + (error ? '' : ' style="display:none"') + '>' + esc(error || '') + '</div>' +
      '<button class="btn btn-primary btn-block" id="login-btn" type="submit">Entrer</button></form>' + installBlockHtml() + '</div>' +
      '<div class="auth-foot">Créé par docteur Salomon – 06 872 42 25</div></div></div>';
    updateInstallUI();
    const form = document.getElementById('login-form'), input = document.getElementById('code'), btn = document.getElementById('login-btn'), err = document.getElementById('login-error');
    setTimeout(() => { try { input.focus(); } catch (e) {} }, 150);
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const code = C.normalizeCode(input.value);
      if (!code) { err.textContent = 'Veuillez saisir votre code.'; err.style.display = 'block'; return; }
      btn.disabled = true; btn.textContent = 'Vérification…'; err.style.display = 'none';
      try {
        if (!vault) vault = await V.fetchVault();
        const opened = await V.unlockVault(vault, code, ROLE);
        state = C.migrate(opened.state); baseline = snapshotState(state); dataKeyB64 = opened.dataKeyB64;
        sessionStorage.setItem(SESSION_KEY, dataKeyB64);
        afterLogin();
      } catch (e) {
        err.textContent = e.message === 'reseau' ? 'Connexion Internet nécessaire. Vérifiez votre réseau puis réessayez.' : 'Code incorrect. Vérifiez-le et réessayez.';
        err.style.display = 'block'; btn.disabled = false; btn.textContent = 'Entrer'; input.select();
      }
    });
  }

  const isLocked = () => !!(vault && vault.lock && vault.lock.locked);
  function renderLocked() {
    app.innerHTML = '<div class="auth-screen"><div class="auth-wrap"><div class="auth-brand"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="kicker">Centre d\'encadrement d\'excellence</div><h1>Le Grand Aigle</h1><p>Espace gestionnaire</p></div><div class="auth-card center"><h2>Applications bloquées</h2><p class="sub">L\'accès au centre est momentanément suspendu par le créateur de l\'application.</p><div class="alert warn"><strong>Veuillez contacter le docteur Salomon – 06 872 42 25.</strong></div><button class="btn btn-primary btn-block" type="button" onclick="location.reload()">Actualiser</button></div></div></div>';
  }
  async function checkRemoteLock() {
    if (document.visibilityState === 'hidden') return;
    try {
      const fresh = await V.fetchVault();
      const locked = !!(fresh.lock && fresh.lock.locked);
      if (locked && !isLocked()) { vault = fresh; renderLocked(); toast("Applications bloquées. Contactez le docteur Salomon.", true); }
      else if (!locked && isLocked()) { vault = fresh; if (state) renderShell(); else renderLogin(); }
    } catch (e) {}
  }
  function startLockWatch() { if (lockWatch) clearInterval(lockWatch); lockWatch = setInterval(checkRemoteLock, 30000); }

  function afterLogin() {
    if (isLocked()) { renderLocked(); startLockWatch(); return; }
    const firstActive = C.sortedClasses(state).find(c => C.activeStudents(state).some(e => e.classeId === c.id));
    ui.appelClasse = firstActive ? firstActive.id : C.sortedClasses(state)[0].id;
    ui.appelDate = C.todayISO(); ui.appelDraft = null; ui.appelDirty = false;
    renderShell();
    startLockWatch();
  }

  function renderShell() {
    app.innerHTML = '<header class="app-header"><div class="app-header-inner">' +
      '<img src="../assets/logo.png" alt="Le Grand Aigle"><div class="app-title"><strong>Le Grand Aigle</strong><span>Espace gestionnaire</span></div><div class="header-spacer"></div>' +
      '<span id="save-pill" class="save-pill"><i class="dot"></i><span>À jour</span></span>' +
      '<button class="icon-btn" data-action="install" title="Installer Aigle Gestion" aria-label="Installer Aigle Gestion">' + icon('download') + '</button>' +
      '<button class="icon-btn" data-action="logout" title="Se déconnecter" aria-label="Se déconnecter">' + icon('logout') + '</button></div></header>' + installBannerHtml() +
      '<main class="app-main" id="view"></main>' +
      '<nav class="bottom-nav" aria-label="Navigation principale">' +
      navBtn('accueil', 'home', 'Accueil') + navBtn('eleves', 'users', 'Élèves') + navBtn('appel', 'check', 'Appel') + navBtn('argent', 'wallet', 'Argent') + navBtn('reglages', 'settings', 'Réglages') +
      '</nav><div id="modal-root"></div>';
    renderView();
    updateInstallUI();
  }
  function navBtn(tab, ic, label) { return '<button class="nav-btn' + (ui.tab === tab ? ' active' : '') + '" data-tab="' + tab + '"><span class="nav-ico">' + icon(ic) + '</span>' + label + '</button>'; }

  function renderView() {
    if (!state) return;
    const nav = app.querySelectorAll('.nav-btn'); nav.forEach(b => b.classList.toggle('active', b.dataset.tab === ui.tab));
    const view = document.getElementById('view'); if (!view) return;
    let html = '';
    if (ui.tab === 'accueil') html = viewAccueil();
    else if (ui.tab === 'eleves') html = ui.selectedStudentId ? viewStudentDetail(ui.selectedStudentId) : viewEleves();
    else if (ui.tab === 'appel') html = viewAppel();
    else if (ui.tab === 'argent') html = viewArgent();
    else html = viewReglages();
    view.innerHTML = html;
    renderModal();
  }
  function goTab(tab) { ui.tab = tab; if (tab !== 'eleves') ui.selectedStudentId = null; renderView(); window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' }); }

  /* ---------- ACCUEIL ---------- */
  function viewAccueil() {
    const now = new Date(), today = C.todayISO(now);
    const active = C.activeStudents(state), pending = state.eleves.filter(e => e.statut === 'en_attente').length;
    const fin = C.financeOverview(state, now);
    const todayStats = C.attendanceStats(state, { from: today, to: today });
    const d30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 12);
    const stats30 = C.attendanceStats(state, { from: C.todayISO(d30), to: today });
    const imp = C.impayes(state, C.monthKey(now));
    const impTotal = imp.reduce((s, x) => s + x.total, 0);
    const anyFees = state.classes.some(c => C.isConfigured(c.fraisInscription) || C.isConfigured(c.mensualite));
    const ops = C.lastOperations(state, 5);
    let html = '<div class="hero-card"><div class="eyebrow">' + esc(C.formatDateLong(today)) + '</div><h1>Bonjour, docteur</h1><p>Voici la situation du Centre d\'encadrement Le Grand Aigle.</p>' +
      '<div class="hero-stats">' +
      '<div class="hero-stat"><div class="lbl">Élèves inscrits</div><div class="val">' + active.length + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Présents aujourd\'hui</div><div class="val">' + (todayStats.total ? todayStats.presents + ' / ' + todayStats.total : '—') + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Recettes du mois</div><div class="val">' + C.formatFCFA(fin.monthEncaisse) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Impayés</div><div class="val">' + (anyFees ? C.formatFCFA(impTotal) : '—') + '</div></div></div></div>';

    if (!anyFees) html += '<div class="alert warn"><strong>Réglages à compléter :</strong> les frais d\'inscription et les mensualités ne sont pas encore définis. <button class="btn btn-sm btn-soft" style="margin-top:8px" data-action="go-settings">Ouvrir les réglages</button></div>';

    html += '<div class="sec-head"><h2>Actions rapides</h2></div><div class="quick-grid">' +
      '<button class="quick-btn" data-action="new-student"><span class="qi">' + icon('users') + '</span>Nouvelle inscription</button>' +
      '<button class="quick-btn" data-tab="appel"><span class="qi">' + icon('check') + '</span>Faire l\'appel</button>' +
      '<button class="quick-btn" data-action="add-payment"><span class="qi">' + icon('money') + '</span>Encaisser</button>' +
      '<button class="quick-btn" data-action="add-expense"><span class="qi">' + icon('receipt') + '</span>Dépense</button></div>';

    html += '<div class="sec-head"><h2>Aujourd\'hui</h2>' + (todayStats.total ? '<button class="link" data-tab="appel">Voir l\'appel</button>' : '') + '</div>';
    if (todayStats.total) {
      html += '<div class="card tight"><div class="row between"><div><strong>Appel du jour effectué</strong><div class="small muted">' + todayStats.total + ' élève(s) vérifié(s)</div></div><span class="badge ok">' + icon('check') + ' Enregistré</span></div>' +
        '<div class="divider"></div><div class="call-summary" style="margin-bottom:0"><div class="cs"><b>' + todayStats.presents + '</b><span>Présents</span></div><div class="cs"><b>' + todayStats.absents + '</b><span>Absents</span></div><div class="cs"><b>' + todayStats.late + '</b><span>Retards</span></div><div class="cs"><b>' + C.formatPercent(todayStats.tauxPonctualite) + '</b><span>À l\'heure</span></div></div></div>';
    } else {
      html += '<div class="card tight"><div class="row"><div class="mini-ico" style="background:var(--sky);color:var(--blue)">' + icon('clock') + '</div><div class="grow"><strong>L\'appel n\'est pas encore fait</strong><div class="small muted">Lancez l\'appel pour enregistrer les présences et les retards.</div></div></div><button class="btn btn-primary btn-block mt12" data-tab="appel">Faire l\'appel</button></div>';
    }

    html += '<div class="sec-head"><h2>Finances du mois</h2><button class="link" data-tab="argent">Détails</button></div><div class="stat-grid">' +
      '<div class="stat good"><div class="lbl">Encaissé</div><div class="val">' + C.formatFCFA(fin.monthEncaisse) + '</div></div>' +
      '<div class="stat bad"><div class="lbl">Dépenses</div><div class="val">' + C.formatFCFA(fin.monthDepenses) + '</div></div>' +
      '<div class="stat blue"><div class="lbl">Solde du mois</div><div class="val">' + C.formatFCFA(fin.monthSolde) + '</div></div>' +
      '<div class="stat"><div class="lbl">Élèves en attente</div><div class="val">' + pending + '</div><div class="hint">inscriptions à valider</div></div></div>';

    html += '<div class="sec-head"><h2>Ponctualité sur 30 jours</h2></div><div class="stat-grid">' +
      '<div class="stat"><div class="lbl">Présence</div><div class="val">' + C.formatPercent(stats30.tauxPresence) + '</div></div>' +
      '<div class="stat good"><div class="lbl">À l\'heure</div><div class="val">' + C.formatPercent(stats30.tauxPonctualite) + '</div></div>' +
      '<div class="stat warn"><div class="lbl">Retards</div><div class="val">' + stats30.late + '</div><div class="hint">' + C.formatPercent(stats30.tauxRetard) + ' des présents</div></div>' +
      '<div class="stat"><div class="lbl">Retard moyen</div><div class="val">' + C.formatMinutes(stats30.retardMoyen) + '</div></div></div>';

    html += '<div class="sec-head"><h2>Dernières opérations</h2><button class="link" data-tab="argent">Tout voir</button></div><div class="card tight">';
    if (!ops.length) html += '<div class="muted small center" style="padding:8px 0">Aucun mouvement enregistré pour le moment.</div>';
    else html += ops.map(opLine).join('');
    html += '</div>';
    return html;
  }
  function opLine(op) {
    return '<div class="list-line"><div class="mini-ico ' + (op.kind === 'entree' ? 'in' : 'out') + '">' + icon(op.kind === 'entree' ? 'money' : 'receipt') + '</div><div class="grow"><div class="small bold truncate">' + esc(op.libelle) + '</div><div class="tiny muted">' + C.formatDateShort(op.date) + '</div></div><div class="' + (op.kind === 'entree' ? 'amount-in' : 'amount-out') + '">' + (op.kind === 'entree' ? '+' : '−') + ' ' + C.formatFCFA(Math.abs(op.montant)) + '</div></div>';
  }

  /* ---------- ÉLÈVES ---------- */
  function viewEleves() {
    const total = state.eleves.length, insc = state.eleves.filter(e => e.statut === 'inscrit').length, att = state.eleves.filter(e => e.statut === 'en_attente').length;
    return '<div class="page-head"><div><h1>Élèves & inscriptions</h1><p>Inscriptions en attente, élèves inscrits et fiches.</p></div><button class="btn btn-primary btn-sm" data-action="new-student">' + icon('plus') + ' Nouvelle</button></div>' +
      '<div class="segmented"><button class="' + (ui.elevesFilter === 'tous' ? 'active' : '') + '" data-filter="tous">Tous (' + total + ')</button><button class="' + (ui.elevesFilter === 'inscrits' ? 'active' : '') + '" data-filter="inscrits">Inscrits (' + insc + ')</button><button class="' + (ui.elevesFilter === 'en_attente' ? 'active' : '') + '" data-filter="en_attente">En attente (' + att + ')</button></div>' +
      '<div class="search-box">' + icon('search') + '<input id="student-search" type="search" placeholder="Rechercher un élève, une classe…" value="' + esc(ui.search) + '"></div>' +
      '<div id="student-list">' + studentListHtml() + '</div>';
  }
  function filteredStudents() {
    const q = norm(ui.search);
    let list = state.eleves.slice();
    if (ui.elevesFilter === 'inscrits') list = list.filter(e => e.statut === 'inscrit');
    else if (ui.elevesFilter === 'en_attente') list = list.filter(e => e.statut === 'en_attente');
    if (q) list = list.filter(e => norm(C.fullName(e) + ' ' + (C.getClass(state, e.classeId) || {}).nom + ' ' + (e.tuteurNom || '') + ' ' + (e.tuteurTelephone || e.telephone || '')).includes(q));
    const ord = {}; C.sortedClasses(state).forEach(c => ord[c.id] = c.ordre);
    return list.sort((a, b) => (ord[a.classeId] || 99) - (ord[b.classeId] || 99) || C.fullName(a).localeCompare(C.fullName(b), 'fr'));
  }
  function studentListHtml() {
    const list = filteredStudents();
    if (!list.length) return '<div class="empty"><div class="e-ico">' + icon('users') + '</div><p>' + (state.eleves.length ? 'Aucun élève ne correspond à cette recherche.' : 'Aucun élève pour le moment.<br>Commencez par une nouvelle inscription.') + '</p>' + (!state.eleves.length ? '<button class="btn btn-primary mt12" data-action="new-student">' + icon('plus') + ' Nouvelle inscription</button>' : '') + '</div>';
    return list.map(e => {
      const cls = C.getClass(state, e.classeId); const isActive = e.statut === 'inscrit';
      let right = '';
      if (e.statut === 'en_attente') right = '<span class="badge warn">En attente</span>';
      else if (e.statut === 'sorti') right = '<span class="badge neutral">Sorti</span>';
      else { const f = C.studentFinancials(e, state); right = f.totalOutstanding > 0 ? '<span class="badge bad">Reste ' + C.formatFCFA(f.totalOutstanding) + '</span>' : '<span class="badge ok">À jour</span>'; }
      return '<button class="student-card" data-student="' + esc(e.id) + '"><div class="avatar">' + esc(C.initials(e)) + '</div><div class="grow"><div class="nm truncate">' + esc(C.fullName(e)) + '</div><div class="meta">' + esc(cls ? cls.nom : 'Classe ?') + (isActive ? ' · inscrit le ' + C.formatDateShort(e.dateInscription) : '') + '</div></div><div>' + right + '</div></button>';
    }).join('');
  }
  function statusBadge(e) {
    if (e.statut === 'inscrit') return '<span class="badge ok">Inscrit</span>';
    if (e.statut === 'en_attente') return '<span class="badge warn">En attente</span>';
    return '<span class="badge neutral">Sorti</span>';
  }
  function feeBadge(st) {
    return st === 'paye' ? '<span class="badge ok">Payé</span>' : st === 'partiel' ? '<span class="badge warn">Partiel</span>' : st === 'impaye' ? '<span class="badge bad">Impayé</span>' : st === 'non_defini' ? '<span class="badge neutral">À définir</span>' : '<span class="badge neutral">—</span>';
  }
  function viewStudentDetail(id) {
    const e = state.eleves.find(x => x.id === id); if (!e) { ui.selectedStudentId = null; return viewEleves(); }
    const cls = C.getClass(state, e.classeId), f = C.studentFinancials(e, state);
    const anyConf = f.registration.configured || f.months.some(m => m.configured);
    let html = '<div class="row between mb12"><button class="btn btn-sm btn-outline" data-action="back-eleves">' + icon('back') + ' Élèves</button><button class="btn btn-sm btn-outline" data-action="edit-student" data-id="' + esc(e.id) + '">' + icon('edit') + ' Modifier</button></div>';
    html += '<div class="card"><div class="row"><div class="avatar" style="width:56px;height:56px;font-size:1.05rem">' + esc(C.initials(e)) + '</div><div class="grow"><h1 style="font-size:1.26rem">' + esc(C.fullName(e)) + '</h1><div class="row wrap mt8" style="gap:6px">' + statusBadge(e) + '<span class="badge info">' + esc(cls ? cls.nom : 'Classe ?') + '</span></div><div class="small muted mt8">' + ((e.tuteurNom || e.tuteurTelephone || e.telephone) ? 'Tuteur : ' + esc(e.tuteurNom || '—') + ' · Tél. ' + esc(e.tuteurTelephone || e.telephone || '—') + ' · ' : '') + 'Inscrit le ' + C.formatDateShort(e.dateInscription) + '</div></div></div>';
    html += '<div class="divider"></div><div class="btn-row">';
    if (e.statut === 'en_attente') html += '<button class="btn btn-primary" data-action="validate-student" data-id="' + esc(e.id) + '">' + icon('check') + ' Valider l\'inscription</button>';
    if (e.statut !== 'sorti') html += '<button class="btn btn-soft" data-action="pay-student" data-id="' + esc(e.id) + '">' + icon('money') + ' Encaisser</button>';
    html += '</div></div>';

    html += '<div class="stat-grid">' +
      '<div class="stat ' + (f.registration.outstanding > 0 ? 'warn' : 'good') + '"><div class="lbl">Inscription</div><div class="val">' + (f.registration.configured ? C.formatFCFA(f.registration.outstanding) : 'À définir') + '</div><div class="hint">' + (f.registration.configured ? 'payé ' + C.formatFCFA(f.registration.paid) + ' sur ' + C.formatFCFA(f.registration.due) : 'frais non définis') + '</div></div>' +
      '<div class="stat ' + (f.current && f.current.outstanding > 0 ? 'warn' : 'good') + '"><div class="lbl">Mensualité ' + C.monthLabel(C.monthKey(), true) + '</div><div class="val">' + (e.statut === 'en_attente' ? '—' : (f.current && f.current.configured ? C.formatFCFA(f.current.outstanding) : 'À définir')) + '</div><div class="hint">' + (e.statut === 'en_attente' ? 'après validation' : (f.current && f.current.configured ? 'payé ' + C.formatFCFA(f.current.paid) + ' sur ' + C.formatFCFA(f.current.due) : 'mensualité non définie')) + '</div></div>' +
      '<div class="stat ' + (anyConf && f.totalOutstanding > 0 ? 'bad' : '') + '"><div class="lbl">Total restant</div><div class="val">' + (anyConf ? C.formatFCFA(f.totalOutstanding) : '—') + '</div><div class="hint">' + (f.arrear > 0 ? 'dont arriérés ' + C.formatFCFA(f.arrear) : 'à ce jour') + '</div></div>' +
      '<div class="stat blue"><div class="lbl">Total payé</div><div class="val">' + C.formatFCFA(f.totalPaid) + '</div><div class="hint">inscription + mensualités</div></div></div>';

    if (f.months.length) {
      html += '<div class="sec-head"><h2>Mensualités</h2></div><div class="card tight"><div class="table-wrap"><table class="data-table"><thead><tr><th>Mois</th><th>Attendu</th><th>Payé</th><th>Reste</th><th>Statut</th></tr></thead><tbody>';
      f.months.slice().reverse().forEach(m => {
        html += '<tr><td class="bold">' + C.monthLabel(m.month, true) + '</td><td>' + (m.configured ? C.formatFCFA(m.due) : '—') + '</td><td>' + C.formatFCFA(m.paid) + '</td><td class="bold">' + (m.configured ? C.formatFCFA(m.outstanding) : '—') + '</td><td>' + feeBadge(m.status) + '</td></tr>';
      });
      html += '</tbody></table></div></div>';
    }

    const pays = C.paymentsOfStudent ? C.paymentsOfStudent(e.id) : state.paiements.filter(p => p.eleveId === e.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    html += '<div class="sec-head"><h2>Paiements</h2></div><div class="card tight">';
    if (!pays.length) html += '<div class="muted small center" style="padding:8px">Aucun paiement enregistré.</div>';
    else html += pays.map(p => '<div class="list-line"><div class="mini-ico in">' + icon('money') + '</div><div class="grow"><div class="small bold">' + esc(p.type === 'inscription' ? 'Frais d\'inscription' : p.type === 'mensualite' ? 'Mensualité ' + C.monthLabel(p.periode, true) : (p.libelle || 'Paiement')) + '</div><div class="tiny muted">' + C.formatDateShort(p.date) + ' · ' + esc(p.moyen || 'espèces') + '</div></div><div class="amount-in">+' + C.formatFCFA(p.montant) + '</div><button class="btn btn-sm btn-danger" data-action="delete-payment" data-id="' + esc(p.id) + '" aria-label="Supprimer ce paiement">' + icon('trash') + '</button></div>').join('');
    html += '</div>';

    const atts = state.presences.filter(r => r.eleveId === e.id).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 20);
    html += '<div class="sec-head"><h2>Présences récentes</h2></div><div class="card tight">';
    if (!atts.length) html += '<div class="muted small center" style="padding:8px">Aucun appel enregistré pour cet élève.</div>';
    else html += atts.map(r => {
      const badge = r.statut === 'absent' ? '<span class="badge bad">Absent</span>' : r.retard === true ? '<span class="badge warn">Retard ' + C.formatMinutes(r.minutesRetard) + '</span>' : r.retard === false ? '<span class="badge ok">À l\'heure</span>' : '<span class="badge neutral">Présent</span>';
      return '<div class="list-line"><div class="mini-ico" style="background:var(--sky);color:var(--blue)">' + icon('calendar') + '</div><div class="grow"><div class="small bold">' + C.formatDateShort(r.date) + '</div><div class="tiny muted">' + (r.statut === 'present' ? 'Arrivé à ' + esc(r.heure || '—') : 'Absent') + '</div></div>' + badge + '</div>';
    }).join('');
    html += '</div>';
    return html;
  }

  /* ---------- APPEL ---------- */
  function ensureDraft() {
    if (!ui.appelClasse) ui.appelClasse = C.sortedClasses(state)[0].id;
    if (ui.appelDraft && ui.appelDraft.date === ui.appelDate && ui.appelDraft.classeId === ui.appelClasse) return;
    const map = {};
    state.presences.filter(r => r.date === ui.appelDate && r.classeId === ui.appelClasse).forEach(r => { map[r.eleveId] = { statut: r.statut, heure: r.heure || '' }; });
    ui.appelDraft = { date: ui.appelDate, classeId: ui.appelClasse, map };
    ui.appelDirty = false;
  }
  function viewAppel() {
    ensureDraft();
    const cls = C.getClass(state, ui.appelClasse);
    const students = C.sortedStudents(C.activeStudents(state).filter(e => e.classeId === ui.appelClasse));
    const draft = ui.appelDraft.map;
    let presents = 0, absents = 0, late = 0, onTime = 0, marked = 0;
    students.forEach(e => { const d = draft[e.id]; if (!d || !d.statut) return; marked++; if (d.statut === 'absent') absents++; else if (d.statut === 'present') { presents++; const lt = C.lateness(d.heure, cls.heureLimite); if (lt.retard === true) late++; else if (lt.retard === false) onTime++; } });
    const unmarked = students.length - marked;
    let html = '<div class="page-head"><div><h1>Appel</h1><p>Présences, absences et retards du jour.</p></div></div>';
    html += '<div class="card tight"><div class="form-row"><div class="field" style="margin:0"><label for="appel-date">Date</label><input id="appel-date" type="date" value="' + esc(ui.appelDate) + '"></div><div class="field" style="margin:0"><label for="appel-classe">Classe</label><select id="appel-classe">' + C.sortedClasses(state).map(c => '<option value="' + c.id + '"' + (c.id === ui.appelClasse ? ' selected' : '') + '>' + esc(c.nom) + '</option>').join('') + '</select></div></div><div class="small muted mt8">' + icon('clock', '') + ' Heure limite de cette classe : <strong>' + esc(cls.heureLimite || 'non définie') + '</strong> — modifiable dans Réglages.</div></div>';
    if (!students.length) {
      html += '<div class="empty"><div class="e-ico">' + icon('users') + '</div><p>Aucun élève inscrit dans la classe <strong>' + esc(cls.nom) + '</strong>.<br>Validez d\'abord les inscriptions.</p><button class="btn btn-primary mt12" data-action="new-student">' + icon('plus') + ' Nouvelle inscription</button></div>';
      return html;
    }
    html += '<div class="call-summary"><div class="cs"><b>' + students.length + '</b><span>Élèves</span></div><div class="cs"><b style="color:var(--ok)">' + presents + '</b><span>Présents</span></div><div class="cs"><b style="color:var(--bad)">' + absents + '</b><span>Absents</span></div><div class="cs"><b style="color:var(--warn)">' + late + '</b><span>Retards</span></div><div class="cs"><b>' + onTime + '</b><span>À l\'heure</span></div><div class="cs"><b>' + (unmarked ? unmarked : '✓') + '</b><span>Restants</span></div></div>';
    if (ui.appelDirty) html += '<div class="alert info">Modifications non enregistrées. Appuyez sur « Enregistrer l\'appel » en bas.</div>';
    html += '<div class="row between mb8"><span class="small muted bold">' + esc(C.formatDateLong(ui.appelDate)) + '</span><button class="btn btn-sm btn-soft" data-action="call-all-present">' + icon('check') + ' Tous présents</button></div>';
    html += students.map(e => {
      const d = draft[e.id] || {}; const st = d.statut || '';
      const lt = st === 'present' ? C.lateness(d.heure, cls.heureLimite) : null;
      let actions = '<button class="tog ' + (st === 'present' ? 'on-present' : '') + '" data-action="call-present" data-id="' + esc(e.id) + '">' + icon('check') + ' Présent</button><button class="tog ' + (st === 'absent' ? 'on-absent' : '') + '" data-action="call-absent" data-id="' + esc(e.id) + '">' + icon('x') + ' Absent</button>';
      if (st === 'present') actions += '<div class="call-time"><input type="time" data-call-time="' + esc(e.id) + '" value="' + esc(d.heure || '') + '" aria-label="Heure d\'arrivée de ' + esc(C.fullName(e)) + '">' + (lt.retard === true ? '<span class="late-pill late">Retard ' + esc(C.formatMinutes(lt.minutes)) + '</span>' : lt.retard === false ? '<span class="late-pill ontime">À l\'heure</span>' : '') + '</div>';
      return '<div class="call-line ' + st + '"><div class="call-top"><div class="avatar">' + esc(C.initials(e)) + '</div><div class="grow"><div class="call-name">' + esc(C.fullName(e)) + '</div></div></div><div class="call-actions">' + actions + '</div></div>';
    }).join('');
    html += '<div class="card tight mt12"><button class="btn btn-primary btn-block" data-action="save-appel" ' + ((!ui.appelDirty || unmarked > 0) ? 'disabled' : '') + '>' + icon('check') + ' Enregistrer l\'appel' + (unmarked > 0 ? ' (' + unmarked + ' restant' + (unmarked > 1 ? 's' : '') + ')' : '') + '</button>' + (unmarked === 0 && !ui.appelDirty ? '<div class="small muted center mt8">Appel enregistré. Touchez un élève pour corriger.</div>' : '') + '</div>';
    return html;
  }

  /* ---------- ARGENT ---------- */
  function suiviMonths() {
    const cur = C.monthKey();
    const starts = (state.eleves || []).filter(e => e.statut !== 'sorti').map(e => C.monthKey(e.dateInscription || C.todayISO())).filter(Boolean).sort();
    const start = starts[0] && starts[0] < cur ? starts[0] : cur;
    let list = C.monthsBetween(start, cur); if (!list.length) list = [cur]; if (!list.includes(cur)) list.push(cur);
    return Array.from(new Set(list)).sort();
  }
  function monthlyTrackerHtml() {
    const cur = C.monthKey();
    const months = suiviMonths();
    let month = ui.suiviMois && months.includes(ui.suiviMois) ? ui.suiviMois : cur;
    if (!months.includes(month)) month = months[months.length - 1];
    const students = C.sortedStudents(C.activeStudents(state).filter(e => C.monthKey(e.dateInscription || C.todayISO()) <= month));
    let paid = 0, partial = 0, unpaid = 0, undef = 0, paidTotal = 0, outTotal = 0;
    students.forEach(e => { const m = C.monthlySummary(e, state, month); paidTotal += m.paid; if (m.status === 'paye') paid++; else if (m.status === 'partiel') { partial++; outTotal += m.outstanding; } else if (m.status === 'impaye') { unpaid++; outTotal += m.outstanding; } else undef++; });
    let html = '<div class="sec-head"><h2>Mensualités par mois</h2><span class="badge ' + ((unpaid + partial) ? 'warn' : (students.length && paid === students.length ? 'ok' : 'info')) + '">' + paid + ' payé' + (paid > 1 ? 's' : '') + ' / ' + students.length + '</span></div>';
    html += '<div class="card tight"><div class="field" style="margin:0 0 10px"><label for="suivi-mois">Mois concerné</label><select id="suivi-mois">' + options(months.slice().reverse().map(m => ({ v: m, l: C.monthLabel(m) + (m === cur ? ' · mois en cours' : '') })), month) + '</select></div>';
    html += '<div class="small muted mb8">' + (month === cur ? 'Le mois en cours est sélectionné automatiquement.' : 'Vous consultez un mois précédent.') + ' Touchez « Cocher payé » pour enregistrer la mensualité de ce mois.</div>';
    if (!students.length) html += '<div class="muted small center" style="padding:8px">Aucun élève inscrit validé pour ce mois.</div>';
    else {
      html += '<div class="stat-grid" style="margin-bottom:8px"><div class="stat good"><div class="lbl">Payés</div><div class="val">' + paid + ' / ' + students.length + '</div></div><div class="stat ' + (outTotal > 0 ? 'bad' : '') + '"><div class="lbl">Reste à encaisser</div><div class="val">' + C.formatFCFA(outTotal) + '</div><div class="hint">' + C.formatFCFA(paidTotal) + ' encaissés</div></div></div>';
      if (undef) html += '<div class="alert warn">' + undef + ' élève' + (undef > 1 ? 's' : '') + ' sans mensualité définie pour sa classe. <button class="link" data-action="go-settings">Ouvrir les réglages</button></div>';
      C.sortedClasses(state).forEach(cls => {
        const list = students.filter(e => e.classeId === cls.id); if (!list.length) return;
        html += '<div class="tiny bold muted" style="margin:12px 2px 2px;text-transform:uppercase;letter-spacing:.04em">' + esc(cls.nom) + '</div>';
        list.forEach(e => {
          const m = C.monthlySummary(e, state, month); let detail = '', right = '';
          if (m.status === 'paye') { detail = m.due > 0 ? C.formatFCFA(m.paid) + ' payés sur ' + C.formatFCFA(m.due) : 'Aucun frais mensuel'; right = '<span class="badge ok">' + icon('check') + ' Payé</span>'; }
          else if (m.status === 'partiel') { detail = C.formatFCFA(m.paid) + ' sur ' + C.formatFCFA(m.due) + ' · reste ' + C.formatFCFA(m.outstanding); right = '<button class="btn btn-sm btn-soft" data-action="suivi-pay" data-id="' + esc(e.id) + '" data-period="' + esc(month) + '">' + icon('money') + ' Compléter</button>'; }
          else if (m.status === 'impaye') { detail = 'À payer : ' + C.formatFCFA(m.due); right = '<button class="btn btn-sm btn-primary" data-action="suivi-pay" data-id="' + esc(e.id) + '" data-period="' + esc(month) + '">' + icon('check') + ' Cocher payé</button>'; }
          else { detail = 'Mensualité non définie'; right = '<button class="btn btn-sm btn-soft" data-action="go-settings">Définir</button>'; }
          html += '<div class="list-line"><div class="avatar" style="width:38px;height:38px;font-size:.78rem">' + esc(C.initials(e)) + '</div><div class="grow"><div class="small bold truncate">' + esc(C.fullName(e)) + '</div><div class="tiny muted">' + detail + '</div></div><div>' + right + '</div></div>';
        });
      });
    }
    html += '</div>';
    return html;
  }

  function viewArgent() {
    const now = new Date(), fin = C.financeOverview(state, now);
    let html = '<div class="page-head"><div><h1>Argent</h1><p>Encaissements, dépenses et solde du centre.</p></div></div>';
    html += '<div class="stat-grid"><div class="stat good"><div class="lbl">Encaissé ce mois</div><div class="val">' + C.formatFCFA(fin.monthEncaisse) + '</div></div><div class="stat bad"><div class="lbl">Dépensé ce mois</div><div class="val">' + C.formatFCFA(fin.monthDepenses) + '</div></div><div class="stat blue"><div class="lbl">Solde du mois</div><div class="val">' + C.formatFCFA(fin.monthSolde) + '</div></div><div class="stat"><div class="lbl">Total encaissé</div><div class="val">' + C.formatFCFA(fin.totalEncaisse) + '</div><div class="hint">solde ' + C.formatFCFA(fin.solde) + '</div></div></div>';
    html += '<div class="segmented"><button class="' + (ui.argentTab === 'paiements' ? 'active' : '') + '" data-action="argent-tab" data-value="paiements">Paiements</button><button class="' + (ui.argentTab === 'depenses' ? 'active' : '') + '" data-action="argent-tab" data-value="depenses">Dépenses</button><button class="' + (ui.argentTab === 'entrees' ? 'active' : '') + '" data-action="argent-tab" data-value="entrees">Autres entrées</button></div>';
    if (ui.argentTab === 'paiements') {
      html += monthlyTrackerHtml();
      const pays = state.paiements.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
      html += '<button class="btn btn-primary btn-block mb12" data-action="add-payment">' + icon('plus') + ' Encaisser un paiement</button><div class="card tight">';
      if (!pays.length) html += '<div class="muted small center" style="padding:8px">Aucun paiement enregistré.</div>';
      else html += pays.map(p => { const e = state.eleves.find(x => x.id === p.eleveId); const label = p.type === 'inscription' ? 'Inscription' : p.type === 'mensualite' ? 'Mensualité ' + C.monthLabel(p.periode, true) : (p.libelle || 'Paiement'); return '<div class="list-line"><div class="mini-ico in">' + icon('money') + '</div><div class="grow"><div class="small bold truncate">' + esc(e ? C.fullName(e) : 'Élève supprimé') + '</div><div class="tiny muted">' + esc(label) + ' · ' + C.formatDateShort(p.date) + ' · ' + esc(p.moyen || 'espèces') + '</div></div><div class="amount-in">+' + C.formatFCFA(p.montant) + '</div><button class="btn btn-sm btn-danger" data-action="delete-payment" data-id="' + esc(p.id) + '">' + icon('trash') + '</button></div>'; }).join('');
      html += '</div>';
    } else if (ui.argentTab === 'depenses') {
      const deps = state.depenses.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
      html += '<button class="btn btn-primary btn-block mb12" data-action="add-expense">' + icon('plus') + ' Ajouter une dépense</button><div class="card tight">';
      if (!deps.length) html += '<div class="muted small center" style="padding:8px">Aucune dépense enregistrée.</div>';
      else html += deps.map(d => '<div class="list-line"><div class="mini-ico out">' + icon('receipt') + '</div><div class="grow"><div class="small bold truncate">' + esc(d.libelle || d.categorie) + '</div><div class="tiny muted">' + esc(d.categorie || 'Dépense') + ' · ' + C.formatDateShort(d.date) + ' · ' + esc(d.moyen || 'espèces') + '</div></div><div class="amount-out">− ' + C.formatFCFA(d.montant) + '</div><button class="btn btn-sm btn-danger" data-action="delete-expense" data-id="' + esc(d.id) + '">' + icon('trash') + '</button></div>').join('');
      html += '</div>';
    } else {
      const ents = state.entreesDiverses.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
      html += '<button class="btn btn-primary btn-block mb12" data-action="add-income">' + icon('plus') + ' Ajouter une autre entrée</button><div class="card tight">';
      if (!ents.length) html += '<div class="muted small center" style="padding:8px">Aucune autre entrée enregistrée.</div>';
      else html += ents.map(x => '<div class="list-line"><div class="mini-ico in">' + icon('money') + '</div><div class="grow"><div class="small bold truncate">' + esc(x.libelle || 'Autre entrée') + '</div><div class="tiny muted">' + C.formatDateShort(x.date) + ' · ' + esc(x.moyen || 'espèces') + '</div></div><div class="amount-in">+' + C.formatFCFA(x.montant) + '</div><button class="btn btn-sm btn-danger" data-action="delete-income" data-id="' + esc(x.id) + '">' + icon('trash') + '</button></div>').join('');
      html += '</div>';
    }
    return html;
  }

  /* ---------- RÉGLAGES ---------- */
  function viewReglages() {
    let html = '<div class="page-head"><div><h1>Réglages</h1><p>Heure limite de ponctualité et frais de chaque classe.</p></div></div>';
    html += '<div class="alert info">Les montants sont en francs CFA (FCFA). Chaque classe peut avoir sa propre heure limite et ses propres frais. Laissez un montant vide si vous ne l\'avez pas encore fixé.</div>';
    html += '<form data-form="settings" id="settings-form">';
    C.sortedClasses(state).forEach(cls => {
      const reg = C.isConfigured(cls.fraisInscription), men = C.isConfigured(cls.mensualite);
      html += '<div class="card tight"><div class="row between"><strong>' + esc(cls.nom) + '</strong>' + (reg && men ? '<span class="badge ok">Frais définis</span>' : '<span class="badge warn">À compléter</span>') + '</div><div class="form-row mt12"><div class="field" style="margin:0"><label>Frais d\'inscription</label><div class="input-group"><input type="number" inputmode="numeric" min="0" step="100" name="frais_' + cls.id + '" value="' + (reg ? esc(cls.fraisInscription) : '') + '" placeholder="0"><span class="suffix">FCFA</span></div></div><div class="field" style="margin:0"><label>Mensualité</label><div class="input-group"><input type="number" inputmode="numeric" min="0" step="100" name="mens_' + cls.id + '" value="' + (men ? esc(cls.mensualite) : '') + '" placeholder="0"><span class="suffix">FCFA</span></div></div></div><div class="field" style="margin:11px 0 0"><label>Heure limite de ponctualité</label><input type="time" name="heure_' + cls.id + '" value="' + esc(cls.heureLimite || '') + '"></div></div>';
    });
    html += '<button class="btn btn-primary btn-block" type="submit">' + icon('check') + ' Enregistrer les réglages</button></form>';
    html += '<div class="sec-head"><h2>Données</h2></div><div class="card tight"><div class="row"><div class="mini-ico" style="background:var(--sky);color:var(--blue)">' + icon('download') + '</div><div class="grow"><strong>Sauvegarde complète</strong><div class="small muted">Téléchargez une copie de toutes les données du centre.</div></div></div><button class="btn btn-outline btn-block mt12" data-action="export-json">' + icon('download') + ' Exporter les données</button></div>';
    html += '<div class="card tight center"><img src="../assets/logo.png" alt="" style="height:52px;margin:0 auto 8px"><div class="bold" style="color:var(--navy)">Gestion du Centre Le Grand Aigle</div><div class="small muted">Version 1.0 · Année ' + esc(state.meta.anneeScolaire) + '</div><div class="small muted mt8">Les données sont chiffrées et synchronisées en ligne.</div><div class="tiny muted mt12">Créé par docteur Salomon – 06 872 42 25</div></div>';
    return html;
  }

  /* ---------- MODALES ---------- */
  function renderModal() {
    const root = document.getElementById('modal-root'); if (!root) return;
    if (!ui.modal) { root.innerHTML = ''; document.body.style.overflow = ''; return; }
    let inner = '';
    if (ui.modal.type === 'student-form') inner = studentFormHtml(ui.modal.studentId);
    else if (ui.modal.type === 'payment-form') inner = paymentFormHtml(ui.modal);
    else if (ui.modal.type === 'expense-form') inner = expenseFormHtml();
    else if (ui.modal.type === 'income-form') inner = incomeFormHtml();
    root.innerHTML = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">' + inner + '</div></div>';
    document.body.style.overflow = 'hidden';
    const first = root.querySelector('input:not([type=hidden]),select'); if (first) setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) {} }, 120);
    if (ui.modal.type === 'payment-form') setTimeout(refreshPaymentDefaults, 0);
  }
  function closeModal() { ui.modal = null; renderModal(); }
  function modalHead(title, sub) { return '<div class="modal-head"><div><h2>' + title + '</h2>' + (sub ? '<div class="small muted">' + sub + '</div>' : '') + '</div><button class="modal-close" type="button" data-action="close-modal" aria-label="Fermer">×</button></div>'; }
  function options(list, selected) { return list.map(x => '<option value="' + esc(x.v) + '"' + (String(x.v) === String(selected) ? ' selected' : '') + '>' + esc(x.l) + '</option>').join(''); }
  const MOYENS = [{ v: 'espèces', l: 'Espèces' }, { v: 'mobile money', l: 'Mobile Money' }, { v: 'virement', l: 'Virement' }, { v: 'chèque', l: 'Chèque' }, { v: 'autre', l: 'Autre' }];

  function studentFormHtml(id) {
    const e = id ? state.eleves.find(x => x.id === id) : null;
    const isNew = !e;
    const clsId = e ? e.classeId : state.classes[0].id;
    const cls = C.getClass(state, clsId); const due = cls && C.isConfigured(cls.fraisInscription) ? Number(cls.fraisInscription) : null;
    let html = modalHead(isNew ? 'Nouvelle inscription' : 'Modifier la fiche', isNew ? 'Ajoutez l\'élève à la liste des inscriptions.' : C.fullName(e));
    html += '<form data-form="student" data-id="' + esc(id || '') + '">';
    html += '<div class="form-row"><div class="field"><label for="f-prenom">Prénom *</label><input id="f-prenom" type="text" name="prenom" value="' + esc(e ? e.prenom : '') + '" placeholder="Ex. : Aline" required autocomplete="off"></div><div class="field"><label for="f-nom">Nom *</label><input id="f-nom" type="text" name="nom" value="' + esc(e ? e.nom : '') + '" placeholder="Ex. : NKOUNKOU" required autocomplete="off"></div></div>';
    html += '<div class="form-row"><div class="field"><label for="f-classe">Classe *</label><select id="f-classe" name="classeId">' + options(C.sortedClasses(state).map(c => ({ v: c.id, l: c.nom })), clsId) + '</select></div><div class="field"><label for="f-statut">Statut</label><select id="f-statut" name="statut">' + options([{ v: 'en_attente', l: 'En attente d\'inscription' }, { v: 'inscrit', l: 'Inscrit (actif)' }, { v: 'sorti', l: 'Sorti' }], e ? e.statut : 'en_attente') + '</select></div></div>';
    const tuteurNom = e ? (e.tuteurNom || '') : ''; const tuteurTel = e ? (e.tuteurTelephone || e.telephone || '') : '';
    html += '<div class="form-row"><div class="field"><label for="f-tuteur">Nom du tuteur</label><input id="f-tuteur" type="text" name="tuteurNom" value="' + esc(tuteurNom) + '" placeholder="Ex. : M. NKOUNKOU" autocomplete="off"></div><div class="field"><label for="f-tel">Téléphone du tuteur</label><input id="f-tel" type="tel" name="tuteurTelephone" value="' + esc(tuteurTel) + '" placeholder="06 …" inputmode="tel"></div></div>';
    html += '<div class="form-row"><div class="field"><label for="f-date">Date d\'inscription</label><input id="f-date" type="date" name="dateInscription" value="' + esc(e ? e.dateInscription : C.todayISO()) + '"></div><div class="field"><label for="f-sexe">Sexe (facultatif)</label><select id="f-sexe" name="sexe">' + options([{ v: '', l: 'Non précisé' }, { v: 'F', l: 'Fille' }, { v: 'M', l: 'Garçon' }], e ? e.sexe || '' : '') + '</select></div></div>';
    if (isNew) {
      html += '<div class="divider"></div><div class="field"><label for="f-verse">Montant versé pour l\'inscription</label><div class="input-group"><input id="f-verse" type="number" inputmode="numeric" min="0" step="100" name="montantInscription" value="' + (due !== null ? due : 0) + '"><span class="suffix">FCFA</span></div><div class="hint">' + (due !== null ? 'Frais d\'inscription prévus pour ' + esc(cls.nom) + ' : ' + C.formatFCFA(due) + '.' : 'Les frais d\'inscription de cette classe ne sont pas encore définis dans Réglages.') + ' Laissez 0 si aucun versement aujourd\'hui.</div></div>';
      html += '<div class="field"><label for="f-moyen">Moyen de paiement</label><select id="f-moyen" name="moyenInscription">' + options(MOYENS, 'espèces') + '</select></div>';
    }
    html += '<button class="btn btn-primary btn-block mt12" type="submit">' + icon('check') + (isNew ? ' Enregistrer l\'inscription' : ' Enregistrer les modifications') + '</button>';
    if (!isNew) html += '<button class="btn btn-danger btn-block mt8" type="button" data-action="delete-student" data-id="' + esc(e.id) + '">' + icon('trash') + ' Supprimer cet élève</button>';
    html += '</form>';
    return html;
  }
  function studentLabel(e) { const cls = C.getClass(state, e.classeId); return C.fullName(e) + ' — ' + (cls ? cls.nom : '?') + (e.statut === 'en_attente' ? ' (en attente)' : ''); }
  function periodOptions(student, selected) {
    const start = C.monthKey(student.dateInscription || C.todayISO()); const now = new Date(); const cur = C.monthKey(now);
    const nd = new Date(now.getFullYear(), now.getMonth() + 1, 1, 12); const next = C.monthKey(nd);
    let list = C.monthsBetween(start, next); if (!list.length) list = [cur]; if (selected) list.push(selected); if (!list.includes(cur)) list.push(cur); list = Array.from(new Set(list)).sort();
    return options(list.map(m => ({ v: m, l: C.monthLabel(m) })), selected || (list.includes(cur) ? cur : list[list.length - 1]));
  }
  function suggestedPayment(student, type, period) {
    if (!student) return '';
    if (type === 'inscription') { const r = C.registrationSummary(student, state); return r.configured ? Math.max(0, r.outstanding) : ''; }
    const m = C.monthlySummary(student, state, period || C.monthKey()); return m.configured ? Math.max(0, m.outstanding) : '';
  }
  function paymentFormHtml(opts) {
    opts = opts || {};
    const students = state.eleves.filter(e => e.statut !== 'sorti');
    if (!students.length) return modalHead('Encaisser un paiement') + '<div class="alert info">Ajoutez d\'abord un élève pour enregistrer un paiement.</div><button class="btn btn-primary btn-block" data-action="close-modal">Fermer</button>';
    const sid = opts.studentId || (students[0] && students[0].id);
    const student = state.eleves.find(e => e.id === sid) || students[0];
    const type = opts.type || 'mensualite';
    const cur = C.monthKey(); const period = opts.period || cur; const periods = periodOptions(student, period);
    const amount = suggestedPayment(student, type, period);
    let html = modalHead('Encaisser un paiement', 'Le solde de l\'élève se met à jour automatiquement.');
    html += '<form data-form="payment">';
    html += '<div class="field"><label for="pay-eleve">Élève *</label><select id="pay-eleve" name="eleveId" required>' + students.map(e => '<option value="' + esc(e.id) + '"' + (e.id === student.id ? ' selected' : '') + '>' + esc(studentLabel(e)) + '</option>').join('') + '</select></div>';
    html += '<div class="form-row"><div class="field"><label for="pay-type">Nature *</label><select id="pay-type" name="type">' + options([{ v: 'mensualite', l: 'Mensualité' }, { v: 'inscription', l: 'Frais d\'inscription' }], type) + '</select></div><div class="field" id="pay-period-field"' + (type === 'inscription' ? ' style="display:none"' : '') + '><label for="pay-periode">Mois concerné</label><select id="pay-periode" name="periode">' + periods + '</select></div></div>';
    html += '<div class="form-row"><div class="field"><label for="pay-montant">Montant reçu *</label><div class="input-group"><input id="pay-montant" type="number" inputmode="numeric" min="1" step="100" name="montant" value="' + esc(amount) + '" placeholder="0" required><span class="suffix">FCFA</span></div></div><div class="field"><label for="pay-date">Date</label><input id="pay-date" type="date" name="date" value="' + C.todayISO() + '" required></div></div>';
    html += '<div class="field"><label for="pay-moyen">Moyen de paiement</label><select id="pay-moyen" name="moyen">' + options(MOYENS, 'espèces') + '</select></div>';
    html += '<div class="field"><label for="pay-note">Note (facultatif)</label><input id="pay-note" type="text" name="note" placeholder="Ex. : reçu n° 12" autocomplete="off"></div>';
    html += '<div id="pay-hint" class="small muted mb12"></div>';
    html += '<button class="btn btn-primary btn-block" type="submit">' + icon('check') + ' Enregistrer le paiement</button></form>';
    return html;
  }
  function refreshPaymentDefaults() {
    const es = document.getElementById('pay-eleve'), ty = document.getElementById('pay-type'), pe = document.getElementById('pay-periode'), am = document.getElementById('pay-montant'), pf = document.getElementById('pay-period-field'), hint = document.getElementById('pay-hint');
    if (!es || !ty || !am) return;
    const student = state.eleves.find(e => e.id === es.value); if (!student) return;
    if (pf) pf.style.display = ty.value === 'inscription' ? 'none' : '';
    if (pe && ty.value === 'mensualite') { pe.innerHTML = periodOptions(student, pe.value || C.monthKey()); }
    const period = pe ? pe.value : C.monthKey();
    const val = suggestedPayment(student, ty.value, period);
    am.value = val === '' ? '' : val;
    if (hint) { const cls = C.getClass(state, student.classeId); if (ty.value === 'inscription') hint.textContent = cls && C.isConfigured(cls.fraisInscription) ? 'Frais d\'inscription de la classe : ' + C.formatFCFA(cls.fraisInscription) + '.' : 'Frais d\'inscription non définis dans Réglages : saisissez le montant reçu.'; else hint.textContent = cls && C.isConfigured(cls.mensualite) ? 'Mensualité de ' + cls.nom + ' : ' + C.formatFCFA(cls.mensualite) + ' pour ' + C.monthLabel(period) + '.' : 'Mensualité non définie dans Réglages : saisissez le montant reçu.'; }
  }
  function expenseFormHtml() {
    const cats = ['Loyer', 'Salaires', 'Électricité', 'Eau', 'Internet', 'Fournitures', 'Transport', 'Entretien', 'Restauration', 'Autre'];
    return modalHead('Nouvelle dépense', 'Sortie d\'argent du centre.') + '<form data-form="expense">' +
      '<div class="field"><label for="exp-date">Date *</label><input id="exp-date" type="date" name="date" value="' + C.todayISO() + '" required></div>' +
      '<div class="form-row"><div class="field"><label for="exp-cat">Catégorie</label><select id="exp-cat" name="categorie">' + options(cats.map(x => ({ v: x, l: x })), 'Fournitures') + '</select></div><div class="field"><label for="exp-montant">Montant *</label><div class="input-group"><input id="exp-montant" type="number" inputmode="numeric" min="1" step="100" name="montant" placeholder="0" required><span class="suffix">FCFA</span></div></div></div>' +
      '<div class="field"><label for="exp-lib">Libellé *</label><input id="exp-lib" type="text" name="libelle" placeholder="Ex. : achat de craies" required autocomplete="off"></div>' +
      '<div class="field"><label for="exp-moyen">Moyen de paiement</label><select id="exp-moyen" name="moyen">' + options(MOYENS, 'espèces') + '</select></div>' +
      '<div class="field"><label for="exp-note">Note (facultatif)</label><input id="exp-note" type="text" name="note" autocomplete="off"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">' + icon('check') + ' Enregistrer la dépense</button></form>';
  }
  function incomeFormHtml() {
    return modalHead('Autre entrée d\'argent', 'Recette qui n\'est ni une inscription ni une mensualité.') + '<form data-form="income">' +
      '<div class="field"><label for="inc-date">Date *</label><input id="inc-date" type="date" name="date" value="' + C.todayISO() + '" required></div>' +
      '<div class="field"><label for="inc-lib">Libellé *</label><input id="inc-lib" type="text" name="libelle" placeholder="Ex. : don, vente de livrets" required autocomplete="off"></div>' +
      '<div class="form-row"><div class="field"><label for="inc-montant">Montant *</label><div class="input-group"><input id="inc-montant" type="number" inputmode="numeric" min="1" step="100" name="montant" placeholder="0" required><span class="suffix">FCFA</span></div></div><div class="field"><label for="inc-moyen">Moyen</label><select id="inc-moyen" name="moyen">' + options(MOYENS, 'espèces') + '</select></div></div>' +
      '<div class="field"><label for="inc-note">Note (facultatif)</label><input id="inc-note" type="text" name="note" autocomplete="off"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">' + icon('check') + ' Enregistrer l\'entrée</button></form>';
  }

  /* ---------- ACTIONS ---------- */
  function openStudentForm(id) { ui.modal = { type: 'student-form', studentId: id || null }; renderModal(); }
  function openPayment(opts) { if (!state.eleves.length) { toast('Ajoutez d\'abord un élève.', true); return; } ui.modal = Object.assign({ type: 'payment-form' }, opts || {}); renderModal(); }
  function openExpense() { ui.modal = { type: 'expense-form' }; renderModal(); }
  function openIncome() { ui.modal = { type: 'income-form' }; renderModal(); }

  function onSubmit(ev) {
    const f = ev.target.closest('[data-form]'); if (!f) return;
    ev.preventDefault();
    const kind = f.dataset.form;
    if (kind === 'student') submitStudent(f);
    else if (kind === 'payment') submitPayment(f);
    else if (kind === 'expense') submitExpense(f);
    else if (kind === 'income') submitIncome(f);
    else if (kind === 'settings') submitSettings(f);
  }
  function numVal(v) { const x = Number(String(v || '').replace(',', '.')); return isFinite(x) ? x : NaN; }
  function submitStudent(f) {
    const fd = new FormData(f); const id = f.dataset.id; const nom = String(fd.get('nom') || '').trim(), prenom = String(fd.get('prenom') || '').trim();
    if (!nom || !prenom) { toast('Le nom et le prénom sont obligatoires.', true); return; }
    const now = new Date().toISOString();
    if (!id) {
      const tuteurNom = String(fd.get('tuteurNom') || '').trim(), tuteurTel = String(fd.get('tuteurTelephone') || '').trim();
      const e = { id: C.uid('el'), nom, prenom, sexe: fd.get('sexe') || '', telephone: tuteurTel, tuteurNom, tuteurTelephone: tuteurTel, classeId: fd.get('classeId'), dateInscription: fd.get('dateInscription') || C.todayISO(), statut: fd.get('statut') || 'en_attente', createdAt: now };
      state.eleves.push(e);
      const verse = numVal(fd.get('montantInscription'));
      if (isFinite(verse) && verse > 0) state.paiements.push({ id: C.uid('pay'), eleveId: e.id, type: 'inscription', periode: null, montant: verse, date: e.dateInscription, moyen: fd.get('moyenInscription') || 'espèces', note: 'Versement à l\'inscription', createdAt: now });
      closeModal(); ui.tab = 'eleves'; ui.selectedStudentId = e.id; renderView(); persist('Inscription enregistrée'); window.scrollTo(0, 0);
    } else {
      const e = state.eleves.find(x => x.id === id); if (!e) return;
      e.nom = nom; e.prenom = prenom; e.sexe = fd.get('sexe') || ''; e.tuteurNom = String(fd.get('tuteurNom') || '').trim(); e.tuteurTelephone = String(fd.get('tuteurTelephone') || '').trim(); e.telephone = e.tuteurTelephone; e.classeId = fd.get('classeId'); e.dateInscription = fd.get('dateInscription') || e.dateInscription;
      const newStatut = fd.get('statut'); if (newStatut !== e.statut) { e.statut = newStatut; if (newStatut === 'sorti') e.dateSortie = C.todayISO(); else delete e.dateSortie; }
      e.updatedAt = now; closeModal(); renderView(); persist('Fiche modifiée');
    }
  }
  function submitPayment(f) {
    const fd = new FormData(f); const e = state.eleves.find(x => x.id === fd.get('eleveId')); if (!e) { toast('Choisissez un élève.', true); return; }
    const montant = numVal(fd.get('montant')), type = fd.get('type');
    if (!isFinite(montant) || montant <= 0) { toast('Saisissez un montant valide.', true); return; }
    const p = { id: C.uid('pay'), eleveId: e.id, type: type === 'inscription' ? 'inscription' : 'mensualite', periode: type === 'inscription' ? null : (fd.get('periode') || C.monthKey()), montant, date: fd.get('date') || C.todayISO(), moyen: fd.get('moyen') || 'espèces', note: String(fd.get('note') || '').trim(), createdAt: new Date().toISOString() };
    state.paiements.push(p); closeModal(); renderView(); persist('Paiement enregistré');
  }
  function submitExpense(f) {
    const fd = new FormData(f); const montant = numVal(fd.get('montant')); const libelle = String(fd.get('libelle') || '').trim();
    if (!libelle || !isFinite(montant) || montant <= 0) { toast('Libellé et montant valides obligatoires.', true); return; }
    state.depenses.push({ id: C.uid('dep'), date: fd.get('date') || C.todayISO(), categorie: fd.get('categorie') || 'Autre', libelle, montant, moyen: fd.get('moyen') || 'espèces', note: String(fd.get('note') || '').trim(), createdAt: new Date().toISOString() });
    ui.argentTab = 'depenses'; closeModal(); renderView(); persist('Dépense enregistrée');
  }
  function submitIncome(f) {
    const fd = new FormData(f); const montant = numVal(fd.get('montant')); const libelle = String(fd.get('libelle') || '').trim();
    if (!libelle || !isFinite(montant) || montant <= 0) { toast('Libellé et montant valides obligatoires.', true); return; }
    state.entreesDiverses.push({ id: C.uid('ent'), date: fd.get('date') || C.todayISO(), libelle, montant, moyen: fd.get('moyen') || 'espèces', note: String(fd.get('note') || '').trim(), createdAt: new Date().toISOString() });
    ui.argentTab = 'entrees'; closeModal(); renderView(); persist('Entrée enregistrée');
  }
  function submitSettings(f) {
    const fd = new FormData(f);
    state.classes.forEach(c => {
      const rawF = String(fd.get('frais_' + c.id) || '').trim(), rawM = String(fd.get('mens_' + c.id) || '').trim();
      c.fraisInscription = rawF === '' ? null : Number(rawF); c.mensualite = rawM === '' ? null : Number(rawM);
      if (!isFinite(c.fraisInscription) || c.fraisInscription < 0) c.fraisInscription = null;
      if (!isFinite(c.mensualite) || c.mensualite < 0) c.mensualite = null;
      c.heureLimite = String(fd.get('heure_' + c.id) || c.heureLimite || '08:00');
    });
    renderView(); persist('Réglages enregistrés');
  }

  function exportJson() {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'sauvegarde_grand_aigle_' + C.todayISO() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); toast('Sauvegarde téléchargée.');
    } catch (e) { toast('Export impossible sur ce téléphone.', true); }
  }

  app.addEventListener('submit', onSubmit);

  app.addEventListener('click', ev => {
    if (ev.target.classList && ev.target.classList.contains('modal-backdrop')) { closeModal(); return; }
    const el = ev.target.closest('[data-tab],[data-filter],[data-student],[data-action]'); if (!el) return;
    if (el.dataset.tab) { goTab(el.dataset.tab); return; }
    if (el.dataset.filter) { ui.elevesFilter = el.dataset.filter; renderView(); return; }
    if (el.dataset.student && !el.dataset.action) { ui.selectedStudentId = el.dataset.student; ui.tab = 'eleves'; renderView(); window.scrollTo(0, 0); return; }
    const a = el.dataset.action, id = el.dataset.id;
    if (a === 'install') { doInstall(); return; }
    if (a === 'logout') { if (ui.appelDirty && !window.confirm('L\'appel en cours n\'est pas enregistré. Se déconnecter quand même ?')) return; sessionStorage.removeItem(SESSION_KEY); state = null; vault = null; dataKeyB64 = null; ui.selectedStudentId = null; ui.appelDraft = null; ui.modal = null; renderLogin(); return; }
    if (a === 'go-settings') { goTab('reglages'); return; }
    if (a === 'close-modal') { closeModal(); return; }
    if (a === 'new-student') { openStudentForm(null); return; }
    if (a === 'edit-student') { openStudentForm(id); return; }
    if (a === 'back-eleves') { ui.selectedStudentId = null; renderView(); window.scrollTo(0, 0); return; }
    if (a === 'pay-student') { const e = state.eleves.find(x => x.id === id); const f = e ? C.studentFinancials(e, state) : null; const type = f && f.current && f.current.outstanding > 0 ? 'mensualite' : (f && f.registration.outstanding > 0 ? 'inscription' : 'mensualite'); openPayment({ studentId: id, type }); return; }
    if (a === 'validate-student') { const e = state.eleves.find(x => x.id === id); if (!e) return; e.statut = 'inscrit'; if (!e.dateInscription) e.dateInscription = C.todayISO(); renderView(); persist('Inscription validée : l\'élève rejoint la liste d\'appel.'); return; }
    if (a === 'delete-student') {
      const e = state.eleves.find(x => x.id === id); if (!e) return;
      if (!window.confirm('Supprimer définitivement ' + C.fullName(e) + ' ainsi que ses paiements et ses présences ?')) return;
      state.eleves = state.eleves.filter(x => x.id !== id); state.paiements = state.paiements.filter(p => p.eleveId !== id); state.presences = state.presences.filter(r => r.eleveId !== id);
      closeModal(); ui.selectedStudentId = null; renderView(); persist('Élève supprimé');
      return;
    }
    if (a === 'add-payment') { openPayment({}); return; }
    if (a === 'add-expense') { openExpense(); return; }
    if (a === 'add-income') { openIncome(); return; }
    if (a === 'argent-tab') { ui.argentTab = el.dataset.value; renderView(); return; }
    if (a === 'suivi-pay') { openPayment({ studentId: id, type: 'mensualite', period: el.dataset.period || ui.suiviMois || C.monthKey() }); return; }
    if (a === 'delete-payment') { if (!window.confirm('Supprimer ce paiement ? Les soldes seront recalculés.')) return; state.paiements = state.paiements.filter(p => p.id !== id); renderView(); persist('Paiement supprimé'); return; }
    if (a === 'delete-expense') { if (!window.confirm('Supprimer cette dépense ?')) return; state.depenses = state.depenses.filter(d => d.id !== id); renderView(); persist('Dépense supprimée'); return; }
    if (a === 'delete-income') { if (!window.confirm('Supprimer cette entrée ?')) return; state.entreesDiverses = state.entreesDiverses.filter(x => x.id !== id); renderView(); persist('Entrée supprimée'); return; }
    if (a === 'call-present') { ensureDraft(); const d = ui.appelDraft.map[id]; if (!d || d.statut !== 'present') ui.appelDraft.map[id] = { statut: 'present', heure: (d && d.heure) || nowHHMM() }; ui.appelDirty = true; renderView(); return; }
    if (a === 'call-absent') { ensureDraft(); ui.appelDraft.map[id] = { statut: 'absent', heure: '' }; ui.appelDirty = true; renderView(); return; }
    if (a === 'call-all-present') { ensureDraft(); const t = nowHHMM(); C.sortedStudents(C.activeStudents(state).filter(e => e.classeId === ui.appelClasse)).forEach(e => { const d = ui.appelDraft.map[e.id]; ui.appelDraft.map[e.id] = { statut: 'present', heure: d && d.heure ? d.heure : t }; }); ui.appelDirty = true; renderView(); return; }
    if (a === 'save-appel') { saveAppel(); return; }
    if (a === 'export-json') { exportJson(); return; }
  });

  app.addEventListener('change', ev => {
    const t = ev.target;
    if (t.id === 'suivi-mois') { ui.suiviMois = t.value || ''; ui.argentTab = 'paiements'; renderView(); return; }
    if (t.id === 'appel-date' || t.id === 'appel-classe') {
      const newDate = t.id === 'appel-date' ? (t.value || C.todayISO()) : ui.appelDate;
      const newClasse = t.id === 'appel-classe' ? t.value : ui.appelClasse;
      if (ui.appelDirty && !window.confirm('Les modifications de l\'appel ne sont pas enregistrées. Changer quand même ?')) { renderView(); return; }
      ui.appelDate = newDate; ui.appelClasse = newClasse; ui.appelDraft = null; ui.appelDirty = false; renderView(); return;
    }
    if (t.matches && t.matches('[data-call-time]')) {
      ensureDraft(); const id = t.dataset.callTime; const d = ui.appelDraft.map[id] || { statut: 'present' };
      d.statut = 'present'; d.heure = t.value || nowHHMM(); ui.appelDraft.map[id] = d; ui.appelDirty = true; renderView(); return;
    }
    if (t.id === 'pay-eleve' || t.id === 'pay-type' || t.id === 'pay-periode') { setTimeout(refreshPaymentDefaults, 0); return; }
  });
  app.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id === 'student-search') { ui.search = t.value; const box = document.getElementById('student-list'); if (box) box.innerHTML = studentListHtml(); }
  });

  async function saveAppel() {
    ensureDraft(); const cls = C.getClass(state, ui.appelClasse); const students = C.activeStudents(state).filter(e => e.classeId === ui.appelClasse);
    const missing = students.filter(e => !ui.appelDraft.map[e.id] || !ui.appelDraft.map[e.id].statut).length;
    if (missing) { toast('Il reste ' + missing + ' élève(s) à marquer.', true); return; }
    const date = ui.appelDate, classeId = ui.appelClasse, draft = ui.appelDraft.map;
    const records = students.map(e => { const d = draft[e.id]; if (d.statut === 'present') { const lt = C.lateness(d.heure, cls.heureLimite); return { id: C.uid('pr'), eleveId: e.id, classeId, date, statut: 'present', heure: d.heure, retard: lt.retard, minutesRetard: lt.minutes || 0, createdAt: new Date().toISOString() }; } return { id: C.uid('pr'), eleveId: e.id, classeId, date, statut: 'absent', heure: null, retard: null, minutesRetard: null, createdAt: new Date().toISOString() }; });
    state.presences = state.presences.filter(r => !(r.date === date && r.classeId === classeId)).concat(records);
    const ok = await persist('Appel enregistré.');
    if (ok) { ui.appelDraft = null; ui.appelDirty = false; renderView(); }
  }

  // Enregistrement du service worker pour l'installation sur l'écran d'accueil
  if ('serviceWorker' in navigator) { window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js?v=8').then(reg => { try { reg.update(); } catch (e) {} }).catch(() => {})); }

  init();
})();
