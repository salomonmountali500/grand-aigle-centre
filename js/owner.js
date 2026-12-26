/* Le Grand Aigle — tableau de bord du propriétaire (lecture seule) */
(function () {
  'use strict';
  const C = window.GACore, V = window.GAVault;
  const ROLE = 'proprietaire', SESSION_KEY = 'ga_proprietaire_key';
  const app = document.getElementById('app');
  let state = null, vault = null, dataKeyB64 = null, refreshedAt = null, refreshTimer = null, lockedShown = false, refreshBusy = false;
  const JOURNAL_KEY = 'ga_owner_journal_seen';

  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONS = {
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>'
  };
  const icon = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  function toast(msg, isError) { let el = document.getElementById('toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); } el.textContent = msg; el.className = 'toast show' + (isError ? ' error' : ''); clearTimeout(toast._t); toast._t = setTimeout(() => { el.className = 'toast' + (isError ? ' error' : ''); }, 3000); }
  const loadingHtml = '<div class="loading-screen"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="spinner"></div><div style="font-weight:700">Ouverture du tableau de bord…</div></div>';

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
  window.addEventListener('appinstalled', () => { installPrompt = null; updateInstallUI(); toast('Aigle Proprio est installée sur le téléphone.'); });

  async function init() {
    app.innerHTML = loadingHtml;
    try {
      vault = await V.fetchVault();
      if (isLocked()) { renderLocked(); startWatch(); return; }
      const stored = sessionStorage.getItem(SESSION_KEY);
      if (stored) { try { const o = await V.unlockWithDataKey(vault, stored); state = C.migrate(o.state); dataKeyB64 = stored; afterLogin(); return; } catch (e) { sessionStorage.removeItem(SESSION_KEY); } }
      renderLogin();
      startWatch();
    } catch (e) { renderLogin(e.message === 'reseau' ? 'Connexion Internet nécessaire pour consulter le tableau de bord.' : 'La base du centre ne répond pas pour le moment.'); }
  }
  function installBlockHtml() {
    return '<div class="install-box" data-install-block><div class="small bold">Installer Aigle Proprio sur le téléphone</div><div class="tiny muted" style="margin:4px 0 10px">Ajoutez le tableau de bord à l\'écran d\'accueil pour le retrouver à côté d\'Aigle Gestion.</div><button type="button" class="btn btn-soft btn-block" data-action="install">Installer Aigle Proprio</button><div class="tiny muted" id="install-help" style="margin-top:8px">Si le bouton ne réagit pas : ouvrez le menu ⋮ de Chrome, puis « Ajouter à l\'écran d\'accueil ».</div></div>';
  }
  function renderLogin(error) {
    app.innerHTML = '<div class="auth-screen"><div class="auth-wrap"><div class="auth-brand"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="kicker">Centre d\'encadrement d\'excellence</div><h1>Le Grand Aigle</h1><p>Tableau de bord du propriétaire</p></div>' +
      '<div class="auth-card"><h2>Accès propriétaire</h2><p class="sub">Saisissez votre code personnel pour consulter la situation du centre en temps réel. Cet espace est en lecture seule.</p><form id="owner-login" novalidate><div class="field"><label for="owner-code">Code propriétaire</label><input id="owner-code" class="code-input" type="password" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="AIGLE-PROP-••••••••" required></div><div id="owner-error" class="alert error"' + (error ? '' : ' style="display:none"') + '>' + esc(error || '') + '</div><button class="btn btn-primary btn-block" id="owner-btn" type="submit">Consulter le tableau de bord</button></form>' + installBlockHtml() + '</div><div class="auth-foot">Créé par docteur Salomon – 06 872 42 25</div></div></div>';
    const form = document.getElementById('owner-login'), input = document.getElementById('owner-code'), btn = document.getElementById('owner-btn'), err = document.getElementById('owner-error');
    setTimeout(() => { try { input.focus(); } catch (e) {} }, 150);
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); const code = C.normalizeCode(input.value);
      if (!code) { err.textContent = 'Veuillez saisir votre code.'; err.style.display = 'block'; return; }
      btn.disabled = true; btn.textContent = 'Vérification…'; err.style.display = 'none';
      try { if (!vault) vault = await V.fetchVault(); const o = await V.unlockVault(vault, code, ROLE); state = C.migrate(o.state); dataKeyB64 = o.dataKeyB64; sessionStorage.setItem(SESSION_KEY, dataKeyB64); afterLogin(); }
      catch (e) { err.textContent = e.message === 'reseau' ? 'Connexion Internet nécessaire. Vérifiez votre réseau.' : 'Code incorrect. Vérifiez-le et réessayez.'; err.style.display = 'block'; btn.disabled = false; btn.textContent = 'Consulter le tableau de bord'; input.select(); }
    });
    updateInstallUI();
  }
  const isLocked = () => !!(vault && vault.lock && vault.lock.locked);
  function renderLocked() {
    lockedShown = true;
    app.innerHTML = '<div class="auth-screen"><div class="auth-wrap"><div class="auth-brand"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="kicker">Centre d\'encadrement d\'excellence</div><h1>Le Grand Aigle</h1><p>Tableau de bord du propriétaire</p></div><div class="auth-card center"><h2>Applications bloquées</h2><p class="sub">L\'accès au centre est momentanément suspendu par le créateur de l\'application.</p><div class="alert warn"><strong>Veuillez contacter le docteur Salomon – 06 872 42 25.</strong></div><button class="btn btn-primary btn-block" type="button" data-action="refresh">Actualiser</button></div></div></div>';
  }
  function startWatch() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => { if (document.visibilityState !== 'hidden') refresh(false); }, 15000);
  }
  function afterLogin() {
    refreshedAt = new Date();
    if (isLocked()) renderLocked(); else renderShell();
    startWatch();
  }
  function renderShell() {
    lockedShown = false;
    app.innerHTML = '<header class="app-header"><div class="app-header-inner"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="app-title"><strong>Le Grand Aigle</strong><span>Tableau de bord · Propriétaire</span></div><div class="header-spacer"></div><button class="icon-btn" data-action="install" title="Installer Aigle Proprio" aria-label="Installer Aigle Proprio">' + icon('download') + '</button><button class="icon-btn" data-action="refresh" title="Actualiser" aria-label="Actualiser">' + icon('refresh') + '</button><button class="icon-btn" data-action="logout" title="Se déconnecter" aria-label="Se déconnecter">' + icon('logout') + '</button></div></header><main class="app-main" id="view">' + dashboardHtml() + '</main><div id="modal-root"></div>';
    updateInstallUI();
  }
  function renderView() { const v = document.getElementById('view'); if (v) v.innerHTML = dashboardHtml(); }
  async function refresh(manual) {
    if (refreshBusy) return;
    refreshBusy = true;
    try {
      const fresh = await V.fetchVault(); vault = fresh;
      if (fresh.lock && fresh.lock.locked) { renderLocked(); if (manual) toast('Applications bloquées. Contactez le docteur Salomon.', true); return; }
      if (!dataKeyB64) { if (lockedShown) { lockedShown = false; renderLogin(); } return; }
      const o = await V.unlockWithDataKey(fresh, dataKeyB64);
      state = C.migrate(o.state); refreshedAt = new Date(); if (lockedShown) renderShell(); else renderView(); if (manual) toast('Tableau de bord actualisé.');
    } catch (e) { if (manual) toast('Actualisation impossible. Vérifiez Internet.', true); }
    finally { refreshBusy = false; }
  }
  app.addEventListener('click', ev => {
    const el = ev.target.closest('[data-action]'); if (!el) return;
    if (el.dataset.action === 'install') doInstall();
    if (el.dataset.action === 'refresh') refresh(true);
    if (el.dataset.action === 'journal-read') { try { localStorage.setItem(JOURNAL_KEY, String(Date.now())); } catch (e) {} renderView(); toast('Journal marqué comme lu.'); }
    if (el.dataset.action === 'logout') { sessionStorage.removeItem(SESSION_KEY); state = null; vault = null; dataKeyB64 = null; renderLogin(); }
  });

  if (document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && dataKeyB64) refresh(false); });
  window.addEventListener('focus', () => { if (dataKeyB64) refresh(false); });
  window.addEventListener('online', () => { if (dataKeyB64) refresh(false); });
  window.addEventListener('storage', ev => { if (ev && ev.key === 'ga_sync_ts' && dataKeyB64) refresh(false); });
  window.addEventListener('pageshow', () => { if (dataKeyB64) refresh(false); });

  function compact(n) { n = Number(n || 0); if (Math.abs(n) >= 1000000) return (n / 1000000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' M'; if (Math.abs(n) >= 1000) return Math.round(n / 1000) + ' k'; return String(Math.round(n)); }
  function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; const step = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10; return step * p; }
  function timeHM(d) { return d ? C.pad(d.getHours()) + ':' + C.pad(d.getMinutes()) : '—'; }

  function financeChart(series) {
    const W = 640, H = 232, L = 58, R = 12, T = 14, B = 38, pw = W - L - R, ph = H - T - B, base = T + ph;
    const max = niceMax(Math.max(1, ...series.map(s => Math.max(s.recettes, s.depenses))));
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Recettes et dépenses des six derniers mois">';
    for (let i = 0; i <= 2; i++) { const y = T + ph - (ph * i / 2); const val = max * i / 2; svg += '<line x1="' + L + '" y1="' + y + '" x2="' + (W - R) + '" y2="' + y + '" stroke="#E4EDF6" stroke-width="1"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12" fill="#718398">' + compact(val) + '</text>'; }
    const gw = pw / series.length; const bw = Math.min(24, gw * 0.27); const gap = Math.min(7, gw * 0.08);
    series.forEach((s, i) => {
      const cx = L + gw * i + gw / 2;
      const hr = Math.max(0, (s.recettes / max) * ph), hd = Math.max(0, (s.depenses / max) * ph);
      svg += '<rect x="' + (cx - gap / 2 - bw) + '" y="' + (base - hr) + '" width="' + bw + '" height="' + hr + '" rx="4" fill="#1D7FD0"><title>' + s.label + ' — recettes ' + C.formatFCFA(s.recettes) + '</title></rect>';
      svg += '<rect x="' + (cx + gap / 2) + '" y="' + (base - hd) + '" width="' + bw + '" height="' + hd + '" rx="4" fill="#D65A4A"><title>' + s.label + ' — dépenses ' + C.formatFCFA(s.depenses) + '</title></rect>';
      svg += '<text x="' + cx + '" y="' + (H - 12) + '" text-anchor="middle" font-size="13" font-weight="600" fill="#5C6B7A">' + esc(s.label) + '</text>';
    });
    return svg + '</svg><div class="legend"><span><i style="background:#1D7FD0"></i>Recettes</span><span><i style="background:#D65A4A"></i>Dépenses</span></div>';
  }
  function attendanceChart(series) {
    const W = 640, H = 232, L = 34, R = 12, T = 14, B = 38, pw = W - L - R, ph = H - T - B, base = T + ph;
    const max = niceMax(Math.max(1, ...series.map(s => s.total)));
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Présences et retards des quatorze derniers jours">';
    for (let i = 0; i <= 2; i++) { const y = T + ph - (ph * i / 2); svg += '<line x1="' + L + '" y1="' + y + '" x2="' + (W - R) + '" y2="' + y + '" stroke="#E4EDF6" stroke-width="1"/><text x="' + (L - 7) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12" fill="#718398">' + Math.round(max * i / 2) + '</text>'; }
    const gw = pw / series.length; const bw = Math.min(26, gw * 0.62);
    series.forEach((s, i) => {
      const cx = L + gw * i + gw / 2; let y = base;
      const hOn = s.total ? (s.onTime / max) * ph : 0, hLate = s.total ? (s.late / max) * ph : 0, hAbs = s.total ? (s.absents / max) * ph : 0;
      if (s.total) {
        if (hOn > 0) { svg += '<rect x="' + (cx - bw / 2) + '" y="' + (y - hOn) + '" width="' + bw + '" height="' + hOn + '" rx="3" fill="#16855A"><title>' + C.formatDateShort(s.date) + ' — à l\'heure ' + s.onTime + '</title></rect>'; y -= hOn; }
        if (hLate > 0) { svg += '<rect x="' + (cx - bw / 2) + '" y="' + (y - hLate) + '" width="' + bw + '" height="' + hLate + '" rx="3" fill="#E0A030"><title>' + C.formatDateShort(s.date) + ' — en retard ' + s.late + '</title></rect>'; y -= hLate; }
        if (hAbs > 0) { svg += '<rect x="' + (cx - bw / 2) + '" y="' + (y - hAbs) + '" width="' + bw + '" height="' + hAbs + '" rx="3" fill="#E7B2AB"><title>' + C.formatDateShort(s.date) + ' — absents ' + s.absents + '</title></rect>'; y -= hAbs; }
      } else { svg += '<rect x="' + (cx - bw / 2) + '" y="' + (base - 2) + '" width="' + bw + '" height="2" rx="1" fill="#DCE6F0"><title>' + C.formatDateShort(s.date) + ' — aucun appel</title></rect>'; }
      if (i % 2 === 0 || i === series.length - 1) svg += '<text x="' + cx + '" y="' + (H - 12) + '" text-anchor="middle" font-size="12" font-weight="600" fill="#5C6B7A">' + s.jourNum + '</text>';
    });
    return svg + '</svg><div class="legend"><span><i style="background:#16855A"></i>À l\'heure</span><span><i style="background:#E0A030"></i>En retard</span><span><i style="background:#E7B2AB"></i>Absents</span></div>';
  }
  function donutChart(counts) {
    const parts = [ { k: 'paye', label: 'Payé', color: '#16855A' }, { k: 'partiel', label: 'Partiel', color: '#E0A030' }, { k: 'impaye', label: 'Impayé', color: '#C94A3D' }, { k: 'non_defini', label: 'À définir', color: '#B8C4D0' } ];
    const total = parts.reduce((s, p) => s + (counts[p.k] || 0), 0);
    const r = 44, circ = 2 * Math.PI * r; let offset = 0;
    let svg = '<svg viewBox="0 0 120 120" role="img" aria-label="Répartition des paiements du mois"><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#E9F1F8" stroke-width="15"/>';
    if (total) parts.forEach(p => { const v = counts[p.k] || 0; if (!v) return; const len = circ * v / total; svg += '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + p.color + '" stroke-width="15" stroke-dasharray="' + len + ' ' + (circ - len) + '" stroke-dashoffset="' + (-offset) + '" transform="rotate(-90 60 60)"><title>' + p.label + ' : ' + v + '</title></circle>'; offset += len; });
    svg += '<text x="60" y="56" text-anchor="middle" font-size="22" font-weight="800" fill="#0B2C4D">' + (total ? Math.round((counts.paye || 0) / total * 100) + '%' : '—') + '</text><text x="60" y="73" text-anchor="middle" font-size="10" font-weight="700" fill="#718398">PAYÉ</text></svg>';
    let legend = '<div class="donut-legend">' + parts.map(p => '<div class="dl"><span><i style="background:' + p.color + '"></i>' + p.label + '</span><strong>' + (counts[p.k] || 0) + ' élève' + ((counts[p.k] || 0) > 1 ? 's' : '') + '</strong></div>').join('');
    if (!total) legend += '<div class="small muted mt8">Aucun élève inscrit pour le moment.</div>';
    return '<div class="donut-wrap">' + svg + legend + '</div>';
  }

  function journalDate(iso) {
    const d = new Date(iso); if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' à ' + C.pad(d.getHours()) + ':' + C.pad(d.getMinutes());
  }
  function journalHtml() {
    const list = Array.isArray(state.journal) ? state.journal.slice() : [];
    let seen = 0; try { seen = Number(localStorage.getItem(JOURNAL_KEY) || 0); } catch (e) {}
    const unread = list.filter(e => new Date(e.date).getTime() > seen).length;
    let h = '<div class="sec-head"><h2>Journal des modifications</h2>' + (unread ? '<span class="badge warn">' + unread + ' nouveauté' + (unread > 1 ? 's' : '') + '</span>' : '<span class="badge ok">À jour</span>') + '</div><div class="card tight">';
    if (!list.length) { h += '<div class="muted small center" style="padding:10px">Aucune modification du gestionnaire n\'est encore enregistrée. Chaque changement sera inscrit ici automatiquement, avec son heure et son détail.</div>'; return h + '</div>'; }
    if (unread) h += '<div class="row between mb8" style="gap:8px;flex-wrap:wrap"><div class="small bold" style="color:var(--warn)">Le gestionnaire a effectué ' + unread + ' modification' + (unread > 1 ? 's' : '') + ' depuis votre dernière consultation.</div><button class="btn btn-sm btn-soft" data-action="journal-read">Marquer comme lu</button></div>';
    h += list.slice(0, 60).map(e => {
      const isNew = new Date(e.date).getTime() > seen;
      const details = Array.isArray(e.changes) ? e.changes : [];
      return '<div class="list-line" style="align-items:flex-start"><div class="mini-ico" style="background:' + (isNew ? '#FFF1D9' : 'var(--sky)') + ';color:' + (isNew ? '#A76500' : 'var(--blue)') + '">' + icon('edit') + '</div><div class="grow"><div class="small bold">' + (isNew ? '<span class="badge warn" style="margin-right:5px">Nouveau</span>' : '') + esc(e.action || 'Modification') + '</div>' + details.map(x => '<div class="tiny" style="color:var(--ink);margin-top:3px">• ' + esc(x) + '</div>').join('') + '<div class="tiny muted" style="margin-top:4px">' + journalDate(e.date) + ' · ' + esc(e.auteur || 'Gestionnaire') + '</div></div></div>';
    }).join('');
    if (list.length > 60) h += '<div class="tiny muted center mt8">Les 60 modifications les plus récentes sont affichées.</div>';
    return h + '</div>';
  }

  function ownerStudentsHtml(month) {
    const monthShort = C.monthLabel(month, true);
    const all = (state.eleves || []).filter(e => e.statut !== 'sorti');
    const activeCount = all.filter(e => e.statut === 'inscrit').length;
    let h = '<div class="sec-head"><h2>Élèves par classe et paiements</h2><span class="badge info">' + activeCount + ' inscrit' + (activeCount > 1 ? 's' : '') + '</span></div>';
    h += '<div class="small muted" style="margin:0 2px 10px">Situation de <strong>' + esc(monthShort) + '</strong> : chaque élève est rangé sous sa classe, avec la mention <span class="badge ok">Payé</span> <span class="badge warn">Partiel</span> <span class="badge bad">Non payé</span>.</div>';
    if (!all.length) { h += '<div class="card tight"><div class="muted small center" style="padding:8px">Aucun élève enregistré pour le moment. Les noms apparaîtront ici dès les premières inscriptions.</div></div>'; return h; }
    C.sortedClasses(state).forEach(cls => {
      const list = C.sortedStudents(all.filter(e => e.classeId === cls.id));
      let paid = 0, partial = 0, unpaid = 0, pending = 0, undef = 0;
      const rows = list.map(e => {
        let badge = '', detail = '';
        if (e.statut === 'en_attente') { pending++; badge = '<span class="badge neutral">En attente</span>'; detail = 'Inscription à valider par le gestionnaire'; }
        else {
          const f = C.studentFinancials(e, state, month), m = f.current;
          if (!m) { badge = '<span class="badge neutral">À venir</span>'; detail = 'Scolarité à partir de ' + C.monthLabel(C.monthKey(e.dateInscription || C.todayISO())); }
          else if (m.status === 'paye') { paid++; badge = '<span class="badge ok">Payé</span>'; detail = m.due > 0 ? monthShort + ' réglé : ' + C.formatFCFA(m.paid) : 'Aucun frais mensuel à payer'; }
          else if (m.status === 'partiel') { partial++; badge = '<span class="badge warn">Partiel</span>'; detail = C.formatFCFA(m.paid) + ' sur ' + C.formatFCFA(m.due) + ' · reste ' + C.formatFCFA(m.outstanding); }
          else if (m.status === 'impaye') { unpaid++; badge = '<span class="badge bad">Non payé</span>'; detail = monthShort + ' à payer : ' + C.formatFCFA(m.due); }
          else { undef++; badge = '<span class="badge neutral">Frais à définir</span>'; detail = 'Mensualité non définie par le gestionnaire'; }
        }
        return '<div class="list-line"><div class="avatar" style="width:38px;height:38px;font-size:.78rem">' + esc(C.initials(e)) + '</div><div class="grow"><div class="small bold truncate">' + esc(C.fullName(e)) + '</div><div class="tiny muted">' + detail + '</div></div><div>' + badge + '</div></div>';
      }).join('');
      const bits = []; if (paid) bits.push(paid + ' payé' + (paid > 1 ? 's' : '')); if (partial) bits.push(partial + ' partiel' + (partial > 1 ? 's' : '')); if (unpaid) bits.push(unpaid + ' non payé' + (unpaid > 1 ? 's' : '')); if (undef) bits.push(undef + ' frais à définir'); if (pending) bits.push(pending + ' en attente');
      h += '<div class="card tight"><div class="row between mb8"><strong>' + esc(cls.nom) + '</strong><span class="badge ' + ((unpaid + partial) ? 'warn' : (paid && paid === list.length ? 'ok' : 'info')) + '">' + list.length + ' élève' + (list.length > 1 ? 's' : '') + '</span></div>';
      if (!list.length) h += '<div class="muted small center" style="padding:2px 0">Aucun élève inscrit dans cette classe.</div>';
      else { if (bits.length) h += '<div class="tiny muted mb8">' + bits.join(' · ') + '</div>'; h += rows; }
      h += '</div>';
    });
    return h;
  }

  function dashboardHtml() {
    if (!state) return '';
    const now = refreshedAt || new Date(), today = C.todayISO(now), month = C.monthKey(now);
    const fin = C.financeOverview(state, now), active = C.activeStudents(state), pending = state.eleves.filter(e => e.statut === 'en_attente').length;
    const imp = C.impayes(state, month), impTotal = imp.reduce((s, x) => s + x.total, 0);
    const counts = C.paymentStatusCounts(state, month);
    const d30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 12); const st30 = C.attendanceStats(state, { from: C.todayISO(d30), to: today });
    const todayStats = C.attendanceStats(state, { from: today, to: today });
    const series6 = C.monthlyFinanceSeries(state, 6, now); const series14 = C.dailyAttendanceSeries(state, { days: 14, now });
    const byClass = C.financeParClasse(state, month); const ops = C.lastOperations(state, 8);
    const anyFees = state.classes.some(c => C.isConfigured(c.fraisInscription) || C.isConfigured(c.mensualite));
    const anyActivity = state.presences.length > 0 || state.paiements.length > 0 || state.depenses.length > 0;

    let h = '<div class="hero-card"><div class="eyebrow">' + esc(C.formatDateLong(today)) + '</div><h1>Tableau de bord du centre</h1><p>Vision en temps réel · mis à jour à ' + timeHM(refreshedAt) + '</p><div class="hero-stats">' +
      '<div class="hero-stat"><div class="lbl">Total encaissé</div><div class="val">' + C.formatFCFA(fin.totalEncaisse) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Total dépenses</div><div class="val">' + C.formatFCFA(fin.totalDepenses) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Solde disponible</div><div class="val">' + C.formatFCFA(fin.solde) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Recettes de ' + C.monthLabel(month, true) + '</div><div class="val">' + C.formatFCFA(fin.monthEncaisse) + '</div></div></div></div>';

    if (!anyFees) h += '<div class="alert warn"><strong>Frais non encore définis :</strong> le gestionnaire doit saisir les frais d\'inscription et les mensualités dans l\'application. Les montants attendus et les impayés resteront à zéro jusque-là.</div>';
    if (!anyActivity) h += '<div class="alert info">Le centre vient d\'ouvrir son espace numérique. Les indicateurs se rempliront dès les premières inscriptions, le premier appel et les premiers paiements.</div>';

    h += journalHtml();

    h += '<div class="sec-head"><h2>Effectifs et ponctualité</h2></div><div class="stat-grid">' +
      '<div class="stat blue"><div class="lbl">Élèves inscrits</div><div class="val">' + active.length + '</div><div class="hint">' + pending + ' en attente d\'inscription</div></div>' +
      '<div class="stat"><div class="lbl">Présence · 30 jours</div><div class="val">' + C.formatPercent(st30.tauxPresence) + '</div><div class="hint">' + st30.presents + ' présents sur ' + st30.total + ' appels</div></div>' +
      '<div class="stat good"><div class="lbl">À l\'heure</div><div class="val">' + C.formatPercent(st30.tauxPonctualite) + '</div><div class="hint">parmi les élèves présents</div></div>' +
      '<div class="stat warn"><div class="lbl">Retard moyen</div><div class="val">' + C.formatMinutes(st30.retardMoyen) + '</div><div class="hint">' + st30.late + ' retard' + (st30.late > 1 ? 's' : '') + ' enregistré' + (st30.late > 1 ? 's' : '') + '</div></div></div>';

    h += '<div class="dash-grid">';
    h += '<div class="card span2"><div class="row between mb8"><h2>Recettes et dépenses</h2><span class="badge info">6 mois</span></div><div class="chart">' + financeChart(series6) + '</div></div>';
    h += '<div class="card"><div class="row between mb8"><h2>Paiements de ' + C.monthLabel(month) + '</h2><span class="badge info">' + active.length + ' inscrit' + (active.length > 1 ? 's' : '') + '</span></div>' + donutChart(counts) + '</div>';
    h += '<div class="card"><div class="row between mb8"><h2>Présences · 14 jours</h2>' + (todayStats.total ? '<span class="badge ok">Appel du jour fait</span>' : '<span class="badge neutral">Appel du jour à faire</span>') + '</div><div class="chart">' + attendanceChart(series14) + '</div></div>';
    h += '</div>';

    h += '<div class="sec-head"><h2>Élèves à relancer</h2><span class="badge ' + (imp.length ? 'bad' : 'ok') + '">' + imp.length + ' élève' + (imp.length > 1 ? 's' : '') + '</span></div><div class="card tight">';
    if (!imp.length) h += '<div class="muted small center" style="padding:8px">' + (anyFees ? 'Aucun impayé enregistré. Tous les élèves sont à jour.' : 'Les frais n\'étant pas encore définis, aucun impayé n\'est calculé.') + '</div>';
    else {
      h += imp.slice(0, 20).map(x => { const detail = []; if (x.arrear > 0) detail.push('arriérés ' + C.formatFCFA(x.arrear)); if (x.current > 0) detail.push(C.monthLabel(month, true) + ' ' + C.formatFCFA(x.current)); if (x.registration > 0) detail.push('inscription ' + C.formatFCFA(x.registration)); return '<div class="list-line"><div class="avatar" style="width:38px;height:38px;font-size:.78rem">' + esc(C.initials(x.eleve)) + '</div><div class="grow"><div class="small bold truncate">' + esc(C.fullName(x.eleve)) + '</div><div class="tiny muted">' + esc(x.classe ? x.classe.nom : '') + ' · ' + esc(detail.join(' · ')) + '</div></div><div class="amount-out">' + C.formatFCFA(x.total) + '</div></div>'; }).join('');
      if (imp.length > 20) h += '<div class="small muted center mt8">et ' + (imp.length - 20) + ' autre(s) élève(s) à relancer.</div>';
    }
    h += '</div>';

    h += '<div class="sec-head"><h2>Recouvrement par classe</h2></div><div class="card tight"><div class="table-wrap"><table class="data-table"><thead><tr><th>Classe</th><th>Effectif</th><th>Attendu</th><th>Encaissé</th><th>Reste</th></tr></thead><tbody>';
    byClass.forEach(r => { h += '<tr><td class="bold">' + esc(r.classe.nom) + '</td><td>' + r.effectif + '</td><td>' + (r.attendu ? C.formatFCFA(r.attendu) : '—') + '</td><td class="amount-in">' + C.formatFCFA(r.encaisse) + '</td><td class="' + (r.reste > 0 ? 'amount-out' : '') + '">' + (r.reste > 0 ? C.formatFCFA(r.reste) : '—') + '</td></tr>'; });
    h += '</tbody></table></div></div>';

    h += ownerStudentsHtml(month);

    h += '<div class="sec-head"><h2>Dernières opérations</h2></div><div class="card tight">';
    if (!ops.length) h += '<div class="muted small center" style="padding:8px">Aucun mouvement enregistré pour le moment.</div>';
    else h += ops.map(op => '<div class="list-line"><div class="mini-ico ' + (op.kind === 'entree' ? 'in' : 'out') + '">' + icon(op.kind === 'entree' ? 'money' : 'receipt') + '</div><div class="grow"><div class="small bold truncate">' + esc(op.libelle) + '</div><div class="tiny muted">' + C.formatDateShort(op.date) + '</div></div><div class="' + (op.kind === 'entree' ? 'amount-in' : 'amount-out') + '">' + (op.kind === 'entree' ? '+' : '−') + ' ' + C.formatFCFA(Math.abs(op.montant)) + '</div></div>').join('');
    h += '</div>';

    h += '<div class="card tight center"><img src="../assets/logo.png" alt="" style="height:44px;margin:0 auto 6px"><div class="small muted">Centre d\'encadrement d\'Excellence Le Grand Aigle · ' + esc(state.meta.anneeScolaire) + '</div><div class="tiny muted mt8"> Consultation en lecture seule · Créé par docteur Salomon – 06 872 42 25</div></div>';
    return h;
  }

  if ('serviceWorker' in navigator) { window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js?v=7').then(reg => { try { reg.update(); } catch (e) {} }).catch(() => {})); }
  init();
})();
