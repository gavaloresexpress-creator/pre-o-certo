/* =====================================================
   PREÇO CERTO — Storage Module
   LocalStorage (cache local) + Firestore (sync nuvem)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Storage = (function () {

  const PREFIX = 'precoCerto_';

  function _key(userId, collection) { return `${PREFIX}${userId}_${collection}`; }

  function _get(userId, collection) {
    try {
      const raw = localStorage.getItem(_key(userId, collection));
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function _set(userId, collection, data) {
    try {
      localStorage.setItem(_key(userId, collection), JSON.stringify(data));
      return true;
    } catch (e) { return false; }
  }

  /* ─── Sync indicator ─── */
  function _showSyncing() {
    const el = document.getElementById('sync-indicator');
    if (el) { el.title = 'Sincronizando…'; el.style.color = 'var(--warning)'; el.innerHTML = '<i class="fa-solid fa-rotate fa-spin"></i>'; }
  }
  function _showSynced() {
    const el = document.getElementById('sync-indicator');
    if (el) { el.title = 'Dados sincronizados'; el.style.color = 'var(--success)'; el.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i>'; }
  }
  function _showSyncError() {
    const el = document.getElementById('sync-indicator');
    if (el) { el.title = 'Falha na sincronização (dados salvos localmente)'; el.style.color = 'var(--danger)'; el.innerHTML = '<i class="fa-solid fa-cloud-slash"></i>'; }
  }

  /* ─── Generic CRUD (LocalStorage — síncrono, imediato) ─── */

  function getAll(userId, collection) {
    return _get(userId, collection) || [];
  }

  function getById(userId, collection, id) {
    return getAll(userId, collection).find(i => i.id === id) || null;
  }

  function save(userId, collection, item) {
    // 1. Salvar localmente (imediato, síncrono)
    const all = getAll(userId, collection);
    const idx = all.findIndex(i => i.id === item.id);
    const now = new Date().toISOString();
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...item, updatedAt: now };
    } else {
      all.push({ ...item, createdAt: now, updatedAt: now });
    }
    _set(userId, collection, all);

    // 2. Sincronizar com Firestore em background
    if (window.PC && window.PC.Firebase) {
      _showSyncing();
      const itemToSync = idx >= 0 ? all[idx] : all[all.length - 1];
      window.PC.Firebase.saveItem(userId, collection, itemToSync)
        .then(_showSynced)
        .catch(err => {
          console.warn('[Storage] Firestore sync failed:', err);
          _showSyncError();
        });
    }

    return true;
  }

  function remove(userId, collection, id) {
    // 1. Remover localmente
    const all = getAll(userId, collection).filter(i => i.id !== id);
    _set(userId, collection, all);

    // 2. Remover no Firestore em background
    if (window.PC && window.PC.Firebase) {
      _showSyncing();
      window.PC.Firebase.deleteItem(userId, collection, id)
        .then(_showSynced)
        .catch(err => {
          console.warn('[Storage] Firestore delete failed:', err);
          _showSyncError();
        });
    }

    return true;
  }

  function clearCollection(userId, collection) {
    localStorage.removeItem(_key(userId, collection));
  }

  /* ─── Settings ─── */

  function getSettings(userId) {
    const defaults = {
      businessName: '',
      taxRegime: 'simples',
      taxes: {
        simples:  { rate: 6 },
        presumido:{ irpj: 4.8, csll: 2.88, pis: 0.65, cofins: 3 },
        real:     { irpj: 15, csll: 9, pis: 1.65, cofins: 7.6 },
        mei:      { rate: 0 },
        custom:   { rate: 0 }
      },
      fixedExpensesRate: 10,
      variableExpensesRate: 5,
      fixedExpenses: [],
      monthlyRevenue: 0,
      categories: {
        products: ['Alimentos','Bebidas','Vestuário','Eletrônicos','Outros'],
        services: ['Limpeza','Consultoria','Informática','Beleza','Outros'],
        recipes:  ['Salgados','Doces','Bolos','Bebidas','Pratos','Outros'],
        fichas:   ['Produção','Fabricação','Montagem','Outros']
      }
    };
    const saved = _get(userId, 'settings');
    if (!saved) return defaults;
    return {
      ...defaults, ...saved,
      taxes:      { ...defaults.taxes,      ...(saved.taxes      || {}) },
      categories: { ...defaults.categories, ...(saved.categories || {}) }
    };
  }

  function saveSettings(userId, settings) {
    const withTimestamp = { ...settings, updatedAt: new Date().toISOString() };
    _set(userId, 'settings', withTimestamp);

    // Sync to Firestore
    if (window.PC && window.PC.Firebase) {
      _showSyncing();
      window.PC.Firebase.saveSettings(userId, withTimestamp)
        .then(_showSynced)
        .catch(err => {
          console.warn('[Storage] Settings sync failed:', err);
          _showSyncError();
        });
    }

    return true;
  }

  /* ─── Legacy user system (não usado com Firebase, mantido por compatibilidade) ─── */

  function getUsers()              { try { return JSON.parse(localStorage.getItem(PREFIX + 'users') || '[]'); } catch(e) { return []; } }
  function saveUsers(users)        { try { localStorage.setItem(PREFIX + 'users', JSON.stringify(users)); return true; } catch(e) { return false; } }
  function getUserByEmail(email)   { return getUsers().find(u => u.email?.toLowerCase() === email?.toLowerCase()) || null; }
  function getUserById(id)         { return getUsers().find(u => u.id === id) || null; }

  /* ─── Session ─── */
  function getSession()            { try { return JSON.parse(sessionStorage.getItem(PREFIX + 'session')); } catch(e) { return null; } }
  function saveSession(data)       { try { sessionStorage.setItem(PREFIX + 'session', JSON.stringify(data)); return true; } catch(e) { return false; } }
  function clearSession()          { sessionStorage.removeItem(PREFIX + 'session'); }

  /* ─── ID Generator ─── */
  function generateId()            { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  return {
    getAll, getById, save, remove, clearCollection,
    getSettings, saveSettings,
    getUsers, saveUsers, getUserByEmail, getUserById,
    getSession, saveSession, clearSession,
    generateId
  };

})();
