/* =====================================================
   PREÇO CERTO — Main App Router + UI Utilities
   (Firebase Auth version)
   ===================================================== */
window.PC = window.PC || {};

window.PC.UI = (function () {

  function toast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const icons = { success: 'fa-check-circle', error: 'fa-xmark-circle', warning: 'fa-exclamation-circle', info: 'fa-info-circle' };
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<i class="fa-solid ${icons[type] || icons.success}"></i><span>${message}</span>`;
    container.appendChild(t);
    setTimeout(() => { t.classList.add('fadeOut'); setTimeout(() => t.remove(), 300); }, 3200);
  }

  function helpModal(title, contentHtml) {
    const existing = document.getElementById('pc-help-modal');
    if (existing) existing.remove();

    const html = `
      <div class="modal-overlay show" id="pc-help-modal" style="z-index:99999">
        <div class="modal" style="max-width:500px">
          <div class="modal-header" style="padding:16px 20px">
            <div class="modal-title" style="font-size:1.05rem;gap:8px">
              <i class="fa-solid fa-circle-question" style="color:var(--accent-light)"></i>
              ${title || 'Ajuda & Explicação'}
            </div>
            <button class="modal-close" onclick="document.getElementById('pc-help-modal').remove()">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="modal-body" style="font-size:0.88rem;line-height:1.65;color:var(--text-primary);padding:20px">
            ${contentHtml}
          </div>
          <div class="modal-footer" style="padding:12px 20px">
            <button class="btn btn-primary btn-sm" onclick="document.getElementById('pc-help-modal').remove()">Entendi, fechar</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
    const m = document.getElementById('pc-help-modal');
    m.addEventListener('click', e => {
      if (e.target === m) m.remove();
    });
  }

  return { toast, helpModal, help: helpModal };

})();

/* ─────────────────────────────────────────────────────────
   APP ROUTER
   ───────────────────────────────────────────────────────── */
window.PC.App = (function () {

  const Storage  = () => window.PC.Storage;
  const UI       = () => window.PC.UI;

  let _userId        = null;
  let _user          = null;
  let _settings      = {};
  let _currentPage   = '';
  let _lastSyncError = null;
  let _lastSyncTime  = null;

  /* ─── Bootstrap — aguarda Firebase Auth ─── */
  function boot() {
    // Aguarda o Firebase resolver o estado de autenticação
    // (pode ser usuário já logado, sessão expirada, etc.)
    PC.Auth.onAuthReady(async (user) => {
      _user     = user;
      _userId   = user.id;
      _settings = Storage().getSettings(_userId);

      // Sincronizar dados da nuvem em background
      _startCloudSync(user);

      // Inicializar módulos
      PC.Dashboard.init(_userId, _settings);
      PC.Products.init(_userId, _settings);
      PC.Services.init(_userId, _settings);
      PC.Recipes.init(_userId, _settings);
      PC.Fichas.init(_userId, _settings);
      PC.Expenses.init(_userId, _settings);
      PC.Quotes.init(_userId, _settings);
      PC.Finance.init(_userId, _settings);
      PC.Settings.init(_userId, _settings);

      renderSidebar(user);
      bindGlobal();

      const hash = window.location.hash.slice(1) || 'dashboard';
      navigate(hash);
      PC.Dashboard.updateBadges();
    });
  }

  /* ─── Cloud sync no boot ─── */
  async function _startCloudSync(user, manual = false) {
    const el = document.getElementById('sync-indicator');
    if (el) {
      el.style.cursor = 'pointer';
      el.title = 'Sincronizando com a nuvem… (clique para detalhes)';
      el.style.color = 'var(--warning)';
      el.innerHTML = '<i class="fa-solid fa-rotate fa-spin"></i>';
    }

    try {
      const FB = window.PC.Firebase;
      const hasCloud = await FB.hasCloudData(_userId);
      const hasLocal = ['products','services','recipes','fichas','quotes','finance'].some(c =>
        Storage().getAll(_userId, c).length > 0
      );

      if (!hasCloud && hasLocal) {
        // Primeiro acesso com Firebase: migrar dados locais para a nuvem
        console.log('[Sync] Migrando dados locais para a nuvem…');
        await FB.syncToCloud(_userId);
        console.log('[Sync] Migração concluída.');
        UI().toast('Dados migrados para a nuvem com sucesso! ☁️', 'success');
      } else {
        // Sincronização bidirecional (baixa da nuvem e envia itens locais pendentes)
        const synced = await FB.syncFromCloud(_userId);
        if (synced || manual) {
          _settings = Storage().getSettings(_userId);
          reloadSettings();
          PC.Dashboard.updateBadges();
          // Re-renderizar a página atual com dados atualizados
          const page = window.location.hash.slice(1) || 'dashboard';
          navigate(page);
        }
      }

      _lastSyncError = null;
      _lastSyncTime  = new Date().toLocaleTimeString('pt-BR');

      // Mostrar indicador de sincronizado
      if (el) {
        el.title       = 'Dados sincronizados com a nuvem (clique para ver detalhes)';
        el.style.color = 'var(--success)';
        el.innerHTML   = '<i class="fa-solid fa-cloud-arrow-up"></i>';
      }
      if (manual) UI().toast('Sincronização com a nuvem concluída! ☁️', 'success');
    } catch (err) {
      console.warn('[Sync] Falha na sincronização:', err);
      _lastSyncError = err?.code || err?.message || 'Erro desconhecido';
      if (el) {
        el.title       = 'Falha na sincronização — clique para ver o motivo';
        el.style.color = 'var(--danger)';
        el.innerHTML   = '<i class="fa-solid fa-cloud-slash"></i>';
      }
      if (manual) UI().toast('Falha ao sincronizar. Clique no ícone da nuvem para detalhes.', 'error');
    }
  }

  function showSyncStatus() {
    const isPermErr = String(_lastSyncError || '').includes('permission') || String(_lastSyncError || '').includes('PERMISSION_DENIED');
    const statusHtml = _lastSyncError
      ? `<div class="alert alert-danger" style="margin-bottom:12px">
           <i class="fa-solid fa-triangle-exclamation"></i>
           <div>
             <strong>Sincronização bloqueada ou offline</strong><br>
             <small>Erro: <code>${_lastSyncError}</code></small>
           </div>
         </div>`
      : `<div class="alert alert-info" style="margin-bottom:12px;border-color:rgba(16,185,129,0.3);background:rgba(16,185,129,0.08)">
           <i class="fa-solid fa-circle-check" style="color:var(--success)"></i>
           <div>
             <strong>Conectado ao Firebase!</strong><br>
             <small>${_lastSyncTime ? 'Última sincronização: ' + _lastSyncTime : 'Sincronização ativa.'}</small>
           </div>
         </div>`;

    const permHelp = isPermErr ? `
      <div style="background:var(--bg-tertiary);border:1px solid var(--border);border-radius:var(--r-md);padding:12px;margin-bottom:12px;font-size:0.82rem;line-height:1.5">
        <strong>Como corrigir no Console do Firebase (Firestore Rules):</strong>
        <p style="margin:6px 0;color:var(--text-secondary)">O modo de teste de 30 dias do Firestore expirou ou está bloqueado. Abra o Console do Firebase → <strong>Firestore Database → Regras</strong> e publique:</p>
        <pre style="background:rgba(0,0,0,0.4);padding:8px;border-radius:6px;overflow-x:auto;font-size:0.74rem;color:#a5b4fc">rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}</pre>
      </div>` : '';

    UI().help('☁️ Status da Sincronização na Nuvem', `
      ${statusHtml}
      ${permHelp}
      <div style="background:var(--bg-tertiary);border:1px solid var(--border);border-radius:var(--r-md);padding:12px;margin-bottom:14px;font-size:0.84rem">
        <div style="margin-bottom:6px"><strong>Conta conectada:</strong> ${_user?.email || '—'}</div>
        <div style="color:var(--text-muted);font-size:0.76rem"><strong>ID da conta (UID):</strong> <code>${_userId || '—'}</code></div>
        <small style="display:block;margin-top:6px;color:var(--text-secondary)">
          Para ver os mesmos dados no celular e no computador, os dois aparelhos precisam estar logados exatamente com o mesmo e-mail e método de login (Google ou E-mail/Senha).
        </small>
      </div>
      <button type="button" class="btn btn-primary" style="width:100%" onclick="document.getElementById('help-modal')?.remove(); PC.App.syncNow()">
        <i class="fa-solid fa-rotate"></i> Sincronizar Agora (Enviar e Baixar)
      </button>
    `);
  }

  function syncNow() {
    if (_user) _startCloudSync(_user, true);
  }

  /* ─── Sidebar ─── */
  function renderSidebar(user) {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    const avatarLetter = (user.name || user.email || '?')[0].toUpperCase();

    sidebar.innerHTML = `
      <div class="sidebar-header">
        <div class="sidebar-logo">
          <div class="sidebar-logo-icon"><i class="fa-solid fa-tags"></i></div>
          <div class="sidebar-logo-text">
            <h2>${_settings.businessName || 'Preço Certo'}</h2>
            <span>Precificação Profissional</span>
          </div>
        </div>
      </div>

      <div class="sidebar-user">
        <div class="user-avatar">${avatarLetter}</div>
        <div class="user-info">
          <div class="user-name">${user.name || user.email}</div>
          <div class="user-role">${_settings.taxRegime ? _settings.taxRegime.charAt(0).toUpperCase() + _settings.taxRegime.slice(1) : 'Simples Nacional'}</div>
        </div>
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section">
          <div class="nav-label">Principal</div>
          <div class="nav-item" data-nav="dashboard" onclick="PC.App.navigate('dashboard')">
            <i class="nav-icon fa-solid fa-chart-line"></i>
            <span>Dashboard</span>
          </div>
        </div>
        <div class="nav-section">
          <div class="nav-label">Módulos</div>
          <div class="nav-item" data-nav="products" onclick="PC.App.navigate('products')">
            <i class="nav-icon fa-solid fa-box"></i>
            <span>Produtos</span>
            <span class="nav-badge hidden">0</span>
          </div>
          <div class="nav-item" data-nav="services" onclick="PC.App.navigate('services')">
            <i class="nav-icon fa-solid fa-screwdriver-wrench"></i>
            <span>Serviços</span>
            <span class="nav-badge hidden">0</span>
          </div>
          <div class="nav-item" data-nav="recipes" onclick="PC.App.navigate('recipes')">
            <i class="nav-icon fa-solid fa-utensils"></i>
            <span>Receitas</span>
            <span class="nav-badge hidden">0</span>
          </div>
          <div class="nav-item" data-nav="fichas" onclick="PC.App.navigate('fichas')">
            <i class="nav-icon fa-solid fa-clipboard-list"></i>
            <span>Fichas Técnicas</span>
            <span class="nav-badge hidden">0</span>
          </div>
          <div class="nav-item" data-nav="expenses" onclick="PC.App.navigate('expenses')">
            <i class="nav-icon fa-solid fa-receipt"></i>
            <span>Minhas Contas</span>
          </div>
          <div class="nav-item" data-nav="quotes" onclick="PC.App.navigate('quotes')">
            <i class="nav-icon fa-solid fa-file-invoice-dollar"></i>
            <span>Orçamentos</span>
          </div>
          <div class="nav-item" data-nav="finance" onclick="PC.App.navigate('finance')">
            <i class="nav-icon fa-solid fa-wallet"></i>
            <span>Financeiro / Caixa</span>
          </div>
        </div>
        <div class="nav-section">
          <div class="nav-label">Sistema</div>
          <div class="nav-item" data-nav="settings" onclick="PC.App.navigate('settings')">
            <i class="nav-icon fa-solid fa-gear"></i>
            <span>Configurações</span>
          </div>
        </div>
      </nav>

      <div class="sidebar-footer">
        <button class="btn-logout" onclick="PC.Auth.logout()">
          <i class="fa-solid fa-right-from-bracket"></i>
          <span>Sair</span>
        </button>
      </div>`;
  }

  /* ─── Navigate ─── */
  function navigate(page) {
    _currentPage = page;
    window.location.hash = page;

    const content = document.getElementById('main-content');
    if (!content) return;
    content.innerHTML = '';

    document.querySelectorAll('.nav-item').forEach(el =>
      el.classList.toggle('active', el.dataset.nav === page));

    const titles = {
      dashboard: 'Dashboard', products: 'Produtos', services: 'Serviços',
      recipes: 'Receitas', fichas: 'Fichas Técnicas', expenses: 'Minhas Contas & Despesas Fixas',
      quotes: 'Orçamentos & Propostas Comerciais', finance: 'Financeiro & Livro Caixa', settings: 'Configurações'
    };
    const pageTitle = document.getElementById('topbar-title');
    if (pageTitle) pageTitle.textContent = titles[page] || 'Preço Certo';

    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-overlay')?.classList.remove('show');

    switch (page) {
      case 'dashboard': PC.Dashboard.render(content);  break;
      case 'products':  PC.Products.render(content);   break;
      case 'services':  PC.Services.render(content);   break;
      case 'recipes':   PC.Recipes.render(content);    break;
      case 'fichas':    PC.Fichas.render(content);     break;
      case 'expenses':  PC.Expenses.render(content);   break;
      case 'quotes':    PC.Quotes.render(content);     break;
      case 'finance':   PC.Finance.render(content);    break;
      case 'settings':  PC.Settings.render(content);   break;
      default:          PC.Dashboard.render(content);
    }
  }

  /* ─── Reload settings após salvar ─── */
  function reloadSettings() {
    _settings = Storage().getSettings(_userId);
    PC.Dashboard.refresh(_settings);
    PC.Products.refresh(_settings);
    PC.Services.refresh(_settings);
    PC.Recipes.refresh(_settings);
    PC.Fichas.refresh(_settings);
    PC.Expenses.refresh(_settings);
    PC.Quotes.refresh(_settings);
    PC.Finance?.refresh(_settings);
    PC.Settings.refresh(_settings);

    const logoText = document.querySelector('.sidebar-logo-text h2');
    if (logoText) logoText.textContent = _settings.businessName || 'Preço Certo';
    const userRole = document.querySelector('.user-role');
    if (userRole) userRole.textContent = _settings.taxRegime
      ? _settings.taxRegime.charAt(0).toUpperCase() + _settings.taxRegime.slice(1)
      : 'Simples Nacional';
  }

  /* ─── Global Bindings ─── */
  function bindGlobal() {
    document.getElementById('menu-toggle')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.toggle('open');
      document.getElementById('sidebar-overlay')?.classList.toggle('show');
    });
    document.getElementById('sidebar-overlay')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebar-overlay')?.classList.remove('show');
    });
    window.addEventListener('hashchange', () => {
      const page = window.location.hash.slice(1) || 'dashboard';
      if (page !== _currentPage) navigate(page);
    });
    document.getElementById('sync-indicator')?.addEventListener('click', showSyncStatus);
  }

  return { boot, navigate, reloadSettings, syncNow, showSyncStatus };

})();

/* ─── Boot on DOM ready ─── */
document.addEventListener('DOMContentLoaded', () => {
  window.PC.App.boot();
});
