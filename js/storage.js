/* =====================================================
   PREÇO CERTO — Storage Module
   LocalStorage with per-user isolation
   ===================================================== */
window.PC = window.PC || {};

window.PC.Storage = (function () {

  const PREFIX = 'precoCerto_';

  function _key(userId, collection) {
    return `${PREFIX}${userId}_${collection}`;
  }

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

  /* ─── Generic CRUD ─── */

  function getAll(userId, collection) {
    return _get(userId, collection) || [];
  }

  function getById(userId, collection, id) {
    const all = getAll(userId, collection);
    return all.find(item => item.id === id) || null;
  }

  function save(userId, collection, item) {
    const all = getAll(userId, collection);
    const idx = all.findIndex(i => i.id === item.id);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...item, updatedAt: new Date().toISOString() };
    } else {
      all.push({ ...item, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    return _set(userId, collection, all);
  }

  function remove(userId, collection, id) {
    const all = getAll(userId, collection).filter(i => i.id !== id);
    return _set(userId, collection, all);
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
    // Deep merge
    return {
      ...defaults,
      ...saved,
      taxes: { ...defaults.taxes, ...(saved.taxes || {}) },
      categories: { ...defaults.categories, ...(saved.categories || {}) }
    };
  }

  function saveSettings(userId, settings) {
    return _set(userId, 'settings', settings);
  }

  /* ─── Users ─── */

  function getUsers() {
    try {
      const raw = localStorage.getItem(PREFIX + 'users');
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function saveUsers(users) {
    try {
      localStorage.setItem(PREFIX + 'users', JSON.stringify(users));
      return true;
    } catch (e) { return false; }
  }

  function getUserByEmail(email) {
    return getUsers().find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
  }

  function getUserById(id) {
    return getUsers().find(u => u.id === id) || null;
  }

  /* ─── Session ─── */

  function getSession() {
    try {
      const raw = sessionStorage.getItem(PREFIX + 'session');
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function saveSession(userData) {
    try {
      sessionStorage.setItem(PREFIX + 'session', JSON.stringify(userData));
      return true;
    } catch (e) { return false; }
  }

  function clearSession() {
    sessionStorage.removeItem(PREFIX + 'session');
  }

  /* ─── ID Generator ─── */

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  return {
    getAll, getById, save, remove, clearCollection,
    getSettings, saveSettings,
    getUsers, saveUsers, getUserByEmail, getUserById,
    getSession, saveSession, clearSession,
    generateId
  };

})();
