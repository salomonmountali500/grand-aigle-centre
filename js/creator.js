/* Le Grand Aigle — espace privé du créateur */
(function () {
  'use strict';
  const C = window.GACore, V = window.GAVault, ROLE = 'createur', SESSION_KEY = 'ga_creator_key', app = document.getElementById('app');
  let vault = null, state = null, dataKeyB64 = null;
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const loadingHtml = '<div class="loading-screen"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="spinner"></div><div style="font-weight:700">Ouverture de l\'espace créateur…</div></div>';
  function toast(msg, isError) { let el = document.getElementById('toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); } el.textContent = msg; el.className = 'toast show' + (isError ? ' error' : ''); clearTimeout(toast._t); toast._t = setTimeout(() => { el.className = 'toast' + (isError ? ' error' : ''); }, 3500); }
  const isLocked = () => !!(vault && vault.lock && vault.lock.locked);
  const dt = iso => { const d = new Date(iso); return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' à ' + C.pad(d.getHours()) + ':' + C.pad(d.getMinutes()); };
  function renderLogin(error) {
    app.innerHTML = '<div class="auth-screen"><div class="auth-wrap"><div class="auth-brand"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="kicker">Espace privé du créateur</div><h1>Le Grand Aigle</h1><p>Docteur Salomon</p></div><div class="auth-card"><h2>Accès créateur</h2><p class="sub">Cet espace est réservé au créateur de l\'application. Il permet de bloquer ou de réactiver les applications Gestionnaire et Propriétaire.</p><form id="creator-login" novalidate><div class="field"><label for="creator-code">Code créateur</label><input id="creator-code" class="code-input" type="password" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="AIGLE-CREA-••••-••••" required></div><div id="creator-error" class="alert error"' + (error ? '' : ' style="display:none"') + '>' + esc(error || '') + '</div><button class="btn btn-primary btn-block" id="creator-btn" type="submit">Entrer dans l\'espace créateur</button></form></div><div class="auth-foot">Créé par docteur Salomon – 06 872 42 25</div></div></div>';
    const form = document.getElementById('creator-login'), input = document.getElementById('creator-code'), btn = document.getElementById('creator-btn'), err = document.getElementById('creator-error');
    setTimeout(() => { try { input.focus(); } catch (e) {} }, 150);
    form.addEventListener('submit', async ev => { ev.preventDefault(); const code = C.normalizeCode(input.value); if (!code) { err.textContent = 'Veuillez saisir votre code.'; err.style.display = 'block'; return; } btn.disabled = true; btn.textContent = 'Vérification…'; err.style.display = 'none'; try { if (!vault) vault = await V.fetchVault(); const o = await V.unlockVault(vault, code, ROLE); state = C.migrate(o.state); dataKeyB64 = o.dataKeyB64; sessionStorage.setItem(SESSION_KEY, dataKeyB64); renderDashboard(); } catch (e) { err.textContent = e.message === 'reseau' ? 'Connexion Internet nécessaire. Vérifiez votre réseau.' : 'Code incorrect. Vérifiez-le et réessayez.'; err.style.display = 'block'; btn.disabled = false; btn.textContent = 'Entrer dans l\'espace créateur'; input.select(); } });
  }
  function renderDashboard() {
    const active = state ? C.activeStudents(state).length : 0;
    const locked = isLocked(), since = vault.lock && vault.lock.updatedAt ? dt(vault.lock.updatedAt) : null;
    app.innerHTML = '<header class="app-header"><div class="app-header-inner"><img src="../assets/logo.png" alt="Le Grand Aigle"><div class="app-title"><strong>Le Grand Aigle</strong><span>Espace créateur · Docteur Salomon</span></div><div class="header-spacer"></div><button class="icon-btn" data-action="logout" title="Se déconnecter" aria-label="Se déconnecter"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg></button></div></header><main class="app-main" style="max-width:720px"><div class="hero-card"><div class="eyebrow">Contrôle général</div><h1>Applications du Grand Aigle</h1><p>État actuel : ' + (locked ? 'BLOQUÉ' : 'actif') + (since ? ' · depuis le ' + since : '') + '</p></div><div class="card"><div class="alert ' + (locked ? 'error' : 'info') + '"><strong>' + (locked ? 'Les deux applications sont bloquées.' : 'Les applications sont actives.') + '</strong><br>' + (locked ? 'Le gestionnaire et le propriétaire voient uniquement le message de contacter le docteur Salomon.' : 'Vous pouvez tout bloquer en un geste ; le blocage s\'applique aux deux espaces.') + '</div><div class="stat-grid" style="margin:12px 0"><div class="stat"><div class="lbl">Élèves actifs</div><div class="val">' + active + '</div></div><div class="stat"><div class="lbl">Classes</div><div class="val">' + (state ? state.classes.length : 0) + '</div></div></div>' + (locked ? '<button class="btn btn-primary btn-block" data-action="unlock">Débloquer les applications</button>' : '<button class="btn btn-danger btn-block" data-action="lock">Bloquer les applications</button>') + '<div class="tiny muted center" style="margin-top:10px">Le code créateur reste strictement personnel. La réactivation se fait ici, avec votre code.</div></div><div class="card tight center"><div class="small muted">Créé par docteur Salomon – 06 872 42 25</div></div></main>';
  }
  async function setLock(flag) {
    const btn = document.querySelector('[data-action="' + (flag ? 'lock' : 'unlock') + '"]'); if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement…'; }
    try {
      const fresh = await V.fetchVault(), next = JSON.parse(JSON.stringify(fresh));
      if (isLocked() === flag && fresh.lock && fresh.lock.updatedAt) { vault = fresh; renderDashboard(); return; }
      next.lock = { locked: flag, updatedAt: new Date().toISOString(), par: 'createur' };
      next.rev = (Number(fresh.rev) || 0) + 1; next.updatedAt = next.lock.updatedAt;
      await V.saveVault(next); vault = next; renderDashboard(); toast(flag ? 'Les deux applications sont bloquées.' : 'Les applications sont débloquées.');
    } catch (e) { toast('Opération impossible. Vérifiez Internet puis réessayez.', true); renderDashboard(); }
  }
  app.addEventListener('click', ev => { const el = ev.target.closest('[data-action]'); if (!el) return; if (el.dataset.action === 'logout') { sessionStorage.removeItem(SESSION_KEY); vault = null; state = null; dataKeyB64 = null; init(); } if (el.dataset.action === 'lock') setLock(true); if (el.dataset.action === 'unlock') setLock(false); });
  async function init() {
    app.innerHTML = loadingHtml;
    try { vault = await V.fetchVault(); const stored = sessionStorage.getItem(SESSION_KEY); if (stored) { try { const o = await V.unlockWithDataKey(vault, stored); state = C.migrate(o.state); dataKeyB64 = stored; renderDashboard(); return; } catch (e) { sessionStorage.removeItem(SESSION_KEY); } } renderLogin(); } catch (e) { renderLogin(e.message === 'reseau' ? 'Connexion Internet nécessaire pour ouvrir l\'espace créateur.' : 'La base du centre ne répond pas pour le moment.'); }
  }
  if ('serviceWorker' in navigator) { window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js?v=1').catch(() => {})); }
  init();
})();
