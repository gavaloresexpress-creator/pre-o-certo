/* =====================================================
   PREÇO CERTO — Main App Router + UI Utilities
   ===================================================== */
window.PC = window.PC || {};

window.PC.UI = (function () {

  /* ─── Toast ─── */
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
    t.innerHTML = `<i class="fa-solid ${icons[type]||icons.success}"></i><span>${message}</span>`;
    container.appendChild(t);

    setTimeout(() => {
      t.classList.add('fadeOut');
      setTimeout(() => t.remove(), 300);
    }, 3000);
  }

  return { toast };

})();

/* ─────────────────────────────────────────────────────────
   APP ROUTER
   ───────────────────────────────────────────────────────── */
window.PC.App = (function () {

  const Auth     = () => window.PC.Auth;
  const Storage  = () => window.PC.Storage;
  const UI       = () => window.PC.UI;

  let _userId   = null;
  let _settings = {};
  let _currentPage = '';

  /* ─── Bootstrap ─── */
  function boot() {
    if (!Auth().requireAuth()) return;

    const user = Auth().currentUser();
    _userId = user.id;
    _settings = Storage().getSettings(_userId);

    // Init all modules
    PC.Dashboard.init(_userId, _settings);
    PC.Products.init(_userId, _settings);
    PC.Services.init(_userId, _settings);
    PC.Recipes.init(_userId, _settings);
    PC.Fichas.init(_userId, _settings);
    PC.Settings.init(_userId, _settings);

    // Render sidebar
    renderSidebar(user);
    bindGlobal();

    // Navigate to initial page
    const hash = window.location.hash.slice(1) || 'dashboard';
    navigate(hash);

    // Update nav badges
    PC.Dashboard.updateBadges();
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
          <div class="user-role">${_settings.taxRegime ? _settings.taxRegime.charAt(0).toUpperCase() + _settings.taxRegime.slice(1) : 'Simples'}</div>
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

    // Update active nav
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.nav === page);
    });

    // Update topbar title
    const titles = {
      dashboard: 'Dashboard',
      products:  'Produtos',
      services:  'Serviços',
      recipes:   'Receitas',
      fichas:    'Fichas Técnicas',
      settings:  'Configurações'
    };
    const pageTitle = document.getElementById('topbar-title');
    if (pageTitle) pageTitle.textContent = titles[page] || 'Preço Certo';

    // Close mobile sidebar
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-overlay')?.classList.remove('show');

    // Render module
    switch (page) {
      case 'dashboard': PC.Dashboard.render(content);  break;
      case 'products':  PC.Products.render(content);   break;
      case 'services':  PC.Services.render(content);   break;
      case 'recipes':   PC.Recipes.render(content);    break;
      case 'fichas':    PC.Fichas.render(content);     break;
      case 'settings':  PC.Settings.render(content);   break;
      default:          PC.Dashboard.render(content);
    }
  }

  /* ─── Reload settings (after saving) ─── */
  function reloadSettings() {
    _settings = Storage().getSettings(_userId);
    PC.Dashboard.refresh(_settings);
    PC.Products.refresh(_settings);
    PC.Services.refresh(_settings);
    PC.Recipes.refresh(_settings);
    PC.Fichas.refresh(_settings);
    PC.Settings.refresh(_settings);

    // Update sidebar biz name
    const logoText = document.querySelector('.sidebar-logo-text h2');
    if (logoText) logoText.textContent = _settings.businessName || 'Preço Certo';
    const userRole = document.querySelector('.user-role');
    if (userRole) userRole.textContent = _settings.taxRegime ? _settings.taxRegime.charAt(0).toUpperCase() + _settings.taxRegime.slice(1) : 'Simples';
  }

  /* ─── Global Bindings ─── */
  function bindGlobal() {
    // Mobile menu
    document.getElementById('menu-toggle')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.toggle('open');
      document.getElementById('sidebar-overlay')?.classList.toggle('show');
    });
    document.getElementById('sidebar-overlay')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebar-overlay')?.classList.remove('show');
    });

    // Hash change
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
