/* =====================================================
   PREÇO CERTO — Auth Module (Firebase Auth)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Auth = (function () {

  function _auth() { return window.PC.Firebase.getAuth(); }

  /* ─── Tradução de erros Firebase ─── */
  function _translateError(code) {
    const map = {
      'auth/user-not-found':                      'E-mail não encontrado.',
      'auth/wrong-password':                       'Senha incorreta.',
      'auth/invalid-credential':                   'E-mail ou senha incorretos.',
      'auth/email-already-in-use':                 'Este e-mail já está cadastrado.',
      'auth/invalid-email':                        'E-mail inválido.',
      'auth/weak-password':                        'Senha muito fraca (mínimo 6 caracteres).',
      'auth/too-many-requests':                    'Muitas tentativas. Aguarde alguns minutos.',
      'auth/network-request-failed':               'Sem conexão. Verifique sua internet.',
      'auth/operation-not-allowed':                'Método de login não habilitado no Firebase.',
      'auth/popup-blocked':                        'Popup bloqueado pelo navegador. Permita popups para este site.',
      'auth/popup-closed-by-user':                 null, // silencioso
      'auth/account-exists-with-different-credential': 'Este e-mail já está cadastrado com outro método de login.',
      'auth/cancelled-popup-request':              null, // silencioso
    };
    return map[code] !== undefined ? map[code] : 'Erro ao autenticar. Tente novamente.';
  }

  /* ─── Sessão ─── */
  function _saveSession(user) {
    const data = { id: user.uid, name: user.displayName || user.email, email: user.email };
    sessionStorage.setItem('precoCerto_session', JSON.stringify(data));
    return data;
  }

  function currentUser() {
    try {
      const raw = sessionStorage.getItem('precoCerto_session');
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function isLoggedIn() { return !!currentUser(); }

  /* ─── Cadastro ─── */
  async function register({ name, email, password }) {
    name  = (name  || '').trim();
    email = (email || '').trim().toLowerCase();

    if (!name || !email || !password) return { ok: false, error: 'Preencha todos os campos.' };
    if (password.length < 6)          return { ok: false, error: 'Senha deve ter no mínimo 6 caracteres.' };

    try {
      const cred = await _auth().createUserWithEmailAndPassword(email, password);
      await cred.user.updateProfile({ displayName: name });

      const sessionData = _saveSession({ uid: cred.user.uid, displayName: name, email });

      // Salvar perfil no Firestore em background
      PC.Firebase.saveProfile(cred.user.uid, {
        name, email, createdAt: new Date().toISOString()
      }).catch(console.warn);

      return { ok: true, user: sessionData };
    } catch (e) {
      console.error('[Auth] register error:', e);
      return { ok: false, error: _translateError(e.code) };
    }
  }

  /* ─── Login ─── */
  async function login({ email, password }) {
    email = (email || '').trim().toLowerCase();

    if (!email || !password) return { ok: false, error: 'Preencha todos os campos.' };

    try {
      const cred = await _auth().signInWithEmailAndPassword(email, password);
      const sessionData = _saveSession(cred.user);
      return { ok: true, user: sessionData };
    } catch (e) {
      console.error('[Auth] login error:', e);
      return { ok: false, error: _translateError(e.code) };
    }
  }

  /* ─── Logout ─── */
  function logout() {
    _auth().signOut().catch(console.warn);
    sessionStorage.removeItem('precoCerto_session');
    window.location.href = 'login.html';
  }

  /* ─── Login com Google ─── */
  async function loginWithGoogle() {
    try {
      const provider = new firebase.auth.GoogleAuthProvider();
      // Pedir sempre qual conta Google usar
      provider.setCustomParameters({ prompt: 'select_account' });

      const result = await _auth().signInWithPopup(provider);
      const sessionData = _saveSession(result.user);

      // Salvar perfil no Firestore se for primeiro acesso
      PC.Firebase.saveProfile(result.user.uid, {
        name:      result.user.displayName || result.user.email,
        email:     result.user.email,
        photo:     result.user.photoURL || null,
        updatedAt: new Date().toISOString()
      }).catch(console.warn);

      return { ok: true, user: sessionData };
    } catch (e) {
      const msg = _translateError(e.code);
      // null = erro silencioso (usuário fechou o popup)
      if (msg === null) return { ok: false, cancelled: true };
      console.error('[Auth] Google login error:', e);
      return { ok: false, error: msg };
    }
  }

  /* ─── Guards ─── */
  // Usado em index.html — aguarda o Firebase resolver o estado de auth
  function onAuthReady(callback) {
    _auth().onAuthStateChanged(user => {
      if (user) {
        const sessionData = _saveSession(user);
        callback(sessionData);
      } else {
        sessionStorage.removeItem('precoCerto_session');
        window.location.href = 'login.html';
      }
    });
  }

  // Usado em login.html — se já logado, redireciona
  function onGuestReady(callback) {
    _auth().onAuthStateChanged(user => {
      if (user) {
        window.location.href = 'index.html';
      } else {
        callback();
      }
    });
  }

  // Compatibilidade com código existente
  function requireAuth()  { return isLoggedIn(); }
  function requireGuest() { return !isLoggedIn(); }

  return {
    currentUser, isLoggedIn,
    register, login, loginWithGoogle, logout,
    onAuthReady, onGuestReady,
    requireAuth, requireGuest
  };

})();
