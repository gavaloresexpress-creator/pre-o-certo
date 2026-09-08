/* =====================================================
   PREÇO CERTO — Auth Module
   SHA-256 hashing • Session management
   ===================================================== */
window.PC = window.PC || {};

window.PC.Auth = (function () {

  const S = window.PC.Storage;

  /* ─── SHA-256 using Web Crypto API ─── */
  async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password + '_precoCertoSalt2024');
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /* ─── Get current user ─── */
  function currentUser() {
    return S.getSession();
  }

  function isLoggedIn() {
    return !!S.getSession();
  }

  /* ─── Register ─── */
  async function register({ name, email, password }) {
    email = email.trim().toLowerCase();
    name  = name.trim();

    if (!name || !email || !password) {
      return { ok: false, error: 'Preencha todos os campos.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'Senha deve ter no mínimo 6 caracteres.' };
    }
    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRx.test(email)) {
      return { ok: false, error: 'E-mail inválido.' };
    }

    const existing = S.getUserByEmail(email);
    if (existing) {
      return { ok: false, error: 'E-mail já cadastrado.' };
    }

    const passwordHash = await hashPassword(password);
    const user = {
      id:           S.generateId(),
      name,
      email,
      passwordHash,
      createdAt:    new Date().toISOString()
    };

    const users = S.getUsers();
    users.push(user);
    S.saveUsers(users);

    const sessionData = { id: user.id, name: user.name, email: user.email };
    S.saveSession(sessionData);

    return { ok: true, user: sessionData };
  }

  /* ─── Login ─── */
  async function login({ email, password }) {
    email = email.trim().toLowerCase();

    if (!email || !password) {
      return { ok: false, error: 'Preencha todos os campos.' };
    }

    const user = S.getUserByEmail(email);
    if (!user) {
      return { ok: false, error: 'E-mail não encontrado.' };
    }

    const hash = await hashPassword(password);
    if (hash !== user.passwordHash) {
      return { ok: false, error: 'Senha incorreta.' };
    }

    const sessionData = { id: user.id, name: user.name, email: user.email };
    S.saveSession(sessionData);

    return { ok: true, user: sessionData };
  }

  /* ─── Logout ─── */
  function logout() {
    S.clearSession();
    window.location.href = 'login.html';
  }

  /* ─── Guard: redirect if not logged in ─── */
  function requireAuth() {
    if (!isLoggedIn()) {
      window.location.href = 'login.html';
      return false;
    }
    return true;
  }

  /* ─── Guard: redirect if already logged in ─── */
  function requireGuest() {
    if (isLoggedIn()) {
      window.location.href = 'index.html';
      return false;
    }
    return true;
  }

  return { hashPassword, currentUser, isLoggedIn, register, login, logout, requireAuth, requireGuest };

})();
