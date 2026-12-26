/* Le Grand Aigle — coffre chiffré et synchronisation Supabase */
(function (global) {
  'use strict';
  const SB_URL = 'https://wggaryyvomuixposguzj.supabase.co';
  const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndnZ2FyeXl2b211aXhwb3NndXpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczOTQ3NTYsImV4cCI6MjExMjk3MDc1Nn0.vQvtzFHWmIRKaJ8Eq2uLHDGm3fgiViGq9dum4dUSfb4';
  const ROW_ID = 2, ITERATIONS = 210000;
  const AAD_WRAP = 'grand-aigle-centre:cle:v1', AAD_DATA = 'grand-aigle-centre:donnees:v1';
  function subtle() { if (!global.crypto || !global.crypto.subtle) throw new Error('Cryptographie indisponible sur ce navigateur.'); return global.crypto.subtle; }
  function randomBytes(n) { const b = new Uint8Array(n); global.crypto.getRandomValues(b); return b; }
  function bytesToB64(bytes) { let s = ''; const chunk = 0x8000; for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunk, bytes.length))); return global.btoa(s); }
  function b64ToBytes(str) { const bin = global.atob(str); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  function bufToB64(buf) { return bytesToB64(new Uint8Array(buf)); }
  function enc(text) { return new TextEncoder().encode(text); }
  function dec(buf) { return new TextDecoder().decode(buf); }
  async function deriveWrappingKey(code, salt, iterations) {
    const base = await subtle().importKey('raw', enc(code), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', salt, iterations: iterations || ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function importDataKey(raw) { return subtle().importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
  async function encryptBytes(key, bytes, aad) { const iv = randomBytes(12); const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc(aad) }, key, bytes); return { iv: bytesToB64(iv), data: bufToB64(ct) }; }
  async function decryptBytes(key, box, aad) { const iv = b64ToBytes(box.iv); const ct = b64ToBytes(box.data || box.wrapped); const plain = await subtle().decrypt({ name: 'AES-GCM', iv, additionalData: enc(aad) }, key, ct); return new Uint8Array(plain); }

  async function createVault(state, codes, now) {
    if (!codes || !codes.gestionnaire || !codes.proprietaire) throw new Error('Deux codes sont nécessaires.');
    const rawD = randomBytes(32);
    const dataKey = await importDataKey(rawD);
    const keys = {};
    for (const role of ['gestionnaire', 'proprietaire']) {
      const salt = randomBytes(16);
      const wrapKey = await deriveWrappingKey(codes[role], salt, ITERATIONS);
      const wrapped = await encryptBytes(wrapKey, rawD, AAD_WRAP + ':' + role);
      keys[role] = { salt: bytesToB64(salt), iv: wrapped.iv, wrapped: wrapped.data };
    }
    const payload = await encryptBytes(dataKey, enc(JSON.stringify(state)), AAD_DATA);
    const stamp = (now || new Date()).toISOString();
    const vault = { v: 1, app: 'grand-aigle-centre', rev: 1, createdAt: stamp, updatedAt: stamp, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS }, keys, payload };
    return { vault, dataKeyB64: bytesToB64(rawD) };
  }
  async function setRoleKey(vault, code, role, dataKeyB64, now) {
    if (!vault || !dataKeyB64) throw new Error('Coffre ou clé manquant.');
    const rawD = b64ToBytes(dataKeyB64);
    const salt = randomBytes(16);
    const wrapKey = await deriveWrappingKey(String(code || ''), salt, (vault.kdf && vault.kdf.iterations) || ITERATIONS);
    const wrapped = await encryptBytes(wrapKey, rawD, AAD_WRAP + ':' + role);
    const out = JSON.parse(JSON.stringify(vault));
    out.keys = Object.assign({}, out.keys, { [role]: { salt: bytesToB64(salt), iv: wrapped.iv, wrapped: wrapped.data } });
    out.rev = (Number(vault.rev) || 0) + 1;
    out.updatedAt = (now || new Date()).toISOString();
    return out;
  }
  async function unlockVault(vault, code, role) {
    if (!vault || vault.v !== 1 || !vault.keys || !vault.keys[role]) throw new Error('Code incorrect.');
    try {
      const k = vault.keys[role];
      const salt = b64ToBytes(k.salt);
      const wrapKey = await deriveWrappingKey(String(code || ''), salt, (vault.kdf && vault.kdf.iterations) || ITERATIONS);
      const rawD = await decryptBytes(wrapKey, { iv: k.iv, data: k.wrapped }, AAD_WRAP + ':' + role);
      const dataKey = await importDataKey(rawD);
      const plain = await decryptBytes(dataKey, vault.payload, AAD_DATA);
      return { state: JSON.parse(dec(plain)), dataKeyB64: bytesToB64(rawD) };
    } catch (e) { throw new Error('Code incorrect.'); }
  }
  async function unlockWithDataKey(vault, dataKeyB64) {
    if (!vault || vault.v !== 1 || !dataKeyB64) throw new Error('Session absente.');
    try {
      const dataKey = await importDataKey(b64ToBytes(dataKeyB64));
      const plain = await decryptBytes(dataKey, vault.payload, AAD_DATA);
      return { state: JSON.parse(dec(plain)), dataKeyB64 };
    } catch (e) { throw new Error('Session expirée.'); }
  }
  async function resealVault(vault, state, dataKeyB64, now) {
    const dataKey = await importDataKey(b64ToBytes(dataKeyB64));
    const payload = await encryptBytes(dataKey, enc(JSON.stringify(state)), AAD_DATA);
    const out = JSON.parse(JSON.stringify(vault));
    out.rev = (Number(vault.rev) || 0) + 1; out.updatedAt = (now || new Date()).toISOString(); out.payload = payload;
    return out;
  }
  function headers(extra) { return Object.assign({ apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, extra || {}); }
  async function fetchVault() {
    const url = SB_URL + '/rest/v1/aigle?id=eq.' + ROW_ID + '&select=contenu';
    let res;
    try { res = await global.fetch(url, { method: 'GET', headers: headers(), cache: 'no-store' }); } catch (e) { throw new Error('reseau'); }
    if (!res.ok) throw new Error('lecture_' + res.status);
    let rows; try { rows = await res.json(); } catch (e) { throw new Error('lecture_invalide'); }
    if (!Array.isArray(rows) || !rows.length || !rows[0].contenu) throw new Error('donnees_absentes');
    return rows[0].contenu;
  }
  async function saveVault(vault) {
    const url = SB_URL + '/rest/v1/aigle?id=eq.' + ROW_ID;
    let res;
    try { res = await global.fetch(url, { method: 'PATCH', headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify({ contenu: vault }) }); } catch (e) { throw new Error('reseau'); }
    if (!res.ok) throw new Error('enregistrement_' + res.status);
    return true;
  }
  global.GAVault = { SB_URL, ROW_ID, ITERATIONS, createVault, unlockVault, setRoleKey, unlockWithDataKey, resealVault, fetchVault, saveVault, bytesToB64, b64ToBytes };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.GAVault;
})(typeof window !== 'undefined' ? window : globalThis);
