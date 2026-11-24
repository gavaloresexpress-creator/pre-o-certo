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

  let _userId      = null;
  let _settings    = {};
  let _currentPage = '';

  /* ─── Bootstrap — aguarda Firebase Auth ─── */
  function boot() {
    // Aguarda o Firebase resolver o estado de autenticação
    // (pode ser usuário já logado, sessão expirada, etc.)
    PC.Auth.onAuthReady(async (user) => {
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
  async function _startCloudSync(user) {
    try {
      const FB = window.PC.Firebase;
      const hasCloud = await FB.hasCloudData(_userId);
      const hasLocal = ['products','services','recipes','fichas'].some(c =>
        Storage().getAll(_userId, c).length > 0
      );

      if (!hasCloud && hasLocal) {
        // Primeiro acesso com Firebase: migrar dados locais para a nuvem
        console.log('[Sync] Migrando dados locais para a nuvem…');
        await FB.syncToCloud(_userId);
        console.log('[Sync] Migração concluída.');
        UI().toast('Dados migrados para a nuvem com sucesso! ☁️', 'success');
      } else if (hasCloud) {
        // Sincronizar da nuvem para local
        const synced = await FB.syncFromCloud(_userId);
        if (synced) {
          _settings = Storage().getSettings(_userId);
          reloadSettings();
          PC.Dashboard.updateBadges();
          // Re-renderizar a página atual com dados atualizados
          const page = window.location.hash.slice(1) || 'dashboard';
          navigate(page);
        }
      }

      // Mostrar indicador de sincronizado
      const el = document.getElementById('sync-indicator');
      if (el) {
        el.title   = 'Dados sincronizados com a nuvem';
        el.style.color = 'var(--success)';
        el.innerHTML   = '<i class="fa-solid fa-cloud-arrow-up"></i>';
      }
    } catch (err) {
      console.warn('[Sync] Falha na sincronização inicial:', err);
      const el = document.getElementById('sync-indicator');
      if (el) {
        el.title   = 'Offline — dados salvos localmente';
        el.style.color = 'var(--text-muted)';
        el.innerHTML   = '<i class="fa-solid fa-cloud-slash"></i>';
      }
    }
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
  }

  return { boot, navigate, reloadSettings };

})();

/* ─── Boot on DOM ready ─── */
document.addEventListener('DOMContentLoaded', () => {
  window.PC.App.boot();
});
