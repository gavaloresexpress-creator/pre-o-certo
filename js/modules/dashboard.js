/* =====================================================
   PREÇO CERTO — Dashboard Module
   ===================================================== */
window.PC = window.PC || {};

window.PC.Dashboard = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;

  let _userId   = null;
  let _settings = {};
  let _charts   = {};

  function init(userId, settings) { _userId = userId; _settings = settings; }
  function refresh(settings) { _settings = settings; }

  /* ─── Render ─── */
  function render(container) {
    const products = S().getAll(_userId, 'products');
    const services = S().getAll(_userId, 'services');
    const recipes  = S().getAll(_userId, 'recipes');
    const fichas   = S().getAll(_userId, 'fichas');
    const settings = _settings;

    const prodStats = Calc().summaryStats(products, 'products', settings);
    const svcStats  = Calc().summaryStats(services, 'services', settings);
    const recStats  = Calc().summaryStats(recipes,  'recipes',  settings);
    const ftStats   = Calc().summaryStats(fichas,   'fichas',   settings);

    const allItems  = [...prodStats.calculated, ...svcStats.calculated, ...recStats.calculated, ...ftStats.calculated];
    const avgAll    = allItems.length ? allItems.reduce((s, i) => s + (i._result.netMargin||0), 0) / allItems.length : 0;
    const lowMargin = allItems.filter(i => i._result.netMargin < 10);
    const negMargin = allItems.filter(i => i._result.netMargin < 0);

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2>Olá, ${_settings.userName?.split(' ')[0] || 'bem-vindo'}! 👋</h2>
            <p>Aqui está o resumo do seu negócio — ${new Date().toLocaleDateString('pt-BR', { weekday:'long', day:'numeric', month:'long' })}</p>
          </div>
          <div class="page-actions">
            <span class="badge badge-purple"><i class="fa-solid fa-circle-dot"></i> ${_settings.taxRegime?.toUpperCase() || 'SIMPLES'}</span>
          </div>
        </div>

        ${negMargin.length ? `<div class="alert alert-danger"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>${negMargin.length} item(ns) com margem negativa!</strong> Revise a precificação urgentemente.</div></div>` : ''}
        ${lowMargin.length && !negMargin.length ? `<div class="alert alert-warning"><i class="fa-solid fa-exclamation-circle"></i><div><strong>${lowMargin.length} item(ns) com margem abaixo de 10%.</strong> Considere ajustar o preço.</div></div>` : ''}

        <!-- Summary Cards -->
        <div class="stats-grid">
          <div class="stat-card info">
            <div class="stat-header">
              <span class="stat-label">Produtos</span>
              <div class="stat-icon blue"><i class="fa-solid fa-box"></i></div>
            </div>
            <div class="stat-value">${products.length}</div>
            <div class="stat-sub">Mg. média: <span class="fw-700 ${Fmt().marginClass(prodStats.avgMargin)}">${Fmt().percent(prodStats.avgMargin)}</span></div>
          </div>
          <div class="stat-card success">
            <div class="stat-header">
              <span class="stat-label">Serviços</span>
              <div class="stat-icon green"><i class="fa-solid fa-screwdriver-wrench"></i></div>
            </div>
            <div class="stat-value">${services.length}</div>
            <div class="stat-sub">Mg. média: <span class="fw-700 ${Fmt().marginClass(svcStats.avgMargin)}">${Fmt().percent(svcStats.avgMargin)}</span></div>
          </div>
          <div class="stat-card">
            <div class="stat-header">
              <span class="stat-label">Receitas</span>
              <div class="stat-icon purple"><i class="fa-solid fa-utensils"></i></div>
            </div>
            <div class="stat-value">${recipes.length}</div>
            <div class="stat-sub">Mg. média: <span class="fw-700 ${Fmt().marginClass(recStats.avgMargin)}">${Fmt().percent(recStats.avgMargin)}</span></div>
          </div>
          <div class="stat-card warning">
            <div class="stat-header">
              <span class="stat-label">Fichas Técnicas</span>
              <div class="stat-icon yellow"><i class="fa-solid fa-clipboard-list"></i></div>
            </div>
            <div class="stat-value">${fichas.length}</div>
            <div class="stat-sub">Mg. média: <span class="fw-700 ${Fmt().marginClass(ftStats.avgMargin)}">${Fmt().percent(ftStats.avgMargin)}</span></div>
          </div>
          <div class="stat-card ${avgAll >= 20 ? 'success' : avgAll >= 10 ? 'warning' : 'danger'}">
            <div class="stat-header">
              <span class="stat-label">Mg. Líquida Geral</span>
              <div class="stat-icon ${avgAll >= 20 ? 'green' : avgAll >= 10 ? 'yellow' : 'red'}"><i class="fa-solid fa-percent"></i></div>
            </div>
            <div class="stat-value ${Fmt().marginClass(avgAll)}">${Fmt().percent(avgAll)}</div>
            <div class="stat-sub">${allItems.length} itens analisados</div>
          </div>
          <div class="stat-card ${negMargin.length ? 'danger' : lowMargin.length ? 'warning' : 'success'}">
            <div class="stat-header">
              <span class="stat-label">Alertas</span>
              <div class="stat-icon ${negMargin.length ? 'red' : lowMargin.length ? 'yellow' : 'green'}"><i class="fa-solid fa-bell"></i></div>
            </div>
            <div class="stat-value">${lowMargin.length}</div>
            <div class="stat-sub">Itens com mg. &lt; 10% (${negMargin.length} negativos)</div>
          </div>
        </div>

        <!-- Charts Row -->
        <div class="chart-grid">
          <div class="card">
            <div class="card-header">
              <div class="card-title"><i class="fa-solid fa-chart-bar"></i> Margem Líquida por Módulo</div>
            </div>
            <div class="card-body">
              <div class="chart-wrap"><canvas id="chart-margins"></canvas></div>
            </div>
          </div>
          <div class="card">
            <div class="card-header">
              <div class="card-title"><i class="fa-solid fa-chart-pie"></i> Distribuição de Itens</div>
            </div>
            <div class="card-body">
              <div class="chart-wrap"><canvas id="chart-distribution"></canvas></div>
            </div>
          </div>
        </div>

        <!-- Top Items -->
        <div class="chart-grid">
          <div class="card">
            <div class="card-header">
              <div class="card-title"><i class="fa-solid fa-trophy" style="color:var(--warning)"></i> Melhores Margens</div>
            </div>
            <div class="card-body">
              ${renderTopList(allItems.sort((a,b) => b._result.netMargin - a._result.netMargin).slice(0,5), 'top')}
            </div>
          </div>
          <div class="card">
            <div class="card-header">
              <div class="card-title"><i class="fa-solid fa-triangle-exclamation" style="color:var(--danger)"></i> Menores Margens</div>
            </div>
            <div class="card-body">
              ${renderTopList(allItems.sort((a,b) => a._result.netMargin - b._result.netMargin).slice(0,5), 'bottom')}
            </div>
          </div>
        </div>

        <!-- Regime Info -->
        <div class="card mt-20">
          <div class="card-header">
            <div class="card-title"><i class="fa-solid fa-building-columns"></i> Configuração Tributária</div>
            <button class="btn btn-ghost btn-sm" onclick="PC.App.navigate('settings')"><i class="fa-solid fa-gear"></i> Configurar</button>
          </div>
          <div class="card-body">
            <div class="stats-grid" style="margin-bottom:0">
              <div class="result-item">
                <div class="result-label">Regime Tributário</div>
                <div class="result-value" style="font-size:1rem">${getRegimeName(_settings.taxRegime)}</div>
              </div>
              <div class="result-item">
                <div class="result-label">Alíquota de Imposto</div>
                <div class="result-value" style="font-size:1rem">${Fmt().percent(Calc().getTaxRate(_settings))}</div>
              </div>
              <div class="result-item">
                <div class="result-label">Despesas Fixas Padrão</div>
                <div class="result-value" style="font-size:1rem">${Fmt().percent(_settings.fixedExpensesRate||10)}</div>
              </div>
              <div class="result-item">
                <div class="result-label">Despesas Variáveis Padrão</div>
                <div class="result-value" style="font-size:1rem">${Fmt().percent(_settings.variableExpensesRate||5)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    // Draw charts
    setTimeout(() => drawCharts(prodStats, svcStats, recStats, ftStats), 100);
  }

  function renderTopList(items, type) {
    if (!items.length) return '<div class="empty-state" style="padding:20px"><p>Nenhum item cadastrado</p></div>';
    return items.map((item, idx) => {
      const r   = item._result;
      const pct = r.netMargin || 0;
      const col = pct < 0 ? 'danger' : pct < 10 ? 'warning' : 'success';
      return `
        <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border);">
          <div style="width:24px;height:24px;background:var(--bg-tertiary);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:0.75rem;font-weight:700;color:var(--text-muted);flex-shrink:0">${idx+1}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:0.875rem;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${item.name}</div>
            <div style="font-size:0.75rem;color:var(--text-muted)">${Fmt().currency(r.suggestedPrice || r.suggestedPrice)}</div>
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div style="font-size:0.875rem;font-weight:700" class="${Fmt().marginClass(pct)}">${Fmt().percent(pct)}</div>
            <div class="progress" style="width:80px;margin-top:4px"><div class="progress-bar ${col}" style="width:${Math.max(0,Math.min(100,pct))}%"></div></div>
          </div>
        </div>`;
    }).join('');
  }

  function drawCharts(prodStats, svcStats, recStats, ftStats) {
    if (typeof Chart === 'undefined') return;

    // Destroy old charts
    Object.values(_charts).forEach(c => { try { c.destroy(); } catch(e) {} });
    _charts = {};

    // Bar chart: margins by module
    const barCtx = document.getElementById('chart-margins');
    if (barCtx) {
      _charts.bar = new Chart(barCtx, {
        type: 'bar',
        data: {
          labels: ['Produtos', 'Serviços', 'Receitas', 'Fichas Técnicas'],
          datasets: [{
            label: 'Margem Líquida Média (%)',
            data: [prodStats.avgMargin, svcStats.avgMargin, recStats.avgMargin, ftStats.avgMargin].map(v => parseFloat(v.toFixed(2))),
            backgroundColor: ['rgba(59,130,246,0.7)', 'rgba(16,185,129,0.7)', 'rgba(124,58,237,0.7)', 'rgba(245,158,11,0.7)'],
            borderColor:     ['rgba(59,130,246,1)',   'rgba(16,185,129,1)',   'rgba(124,58,237,1)',   'rgba(245,158,11,1)'],
            borderWidth: 1,
            borderRadius: 6
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { color: '#94a3b8', callback: v => v + '%' }, grid: { color: 'rgba(255,255,255,0.05)' } },
            x: { ticks: { color: '#94a3b8' }, grid: { display: false } }
          }
        }
      });
    }

    // Donut chart: item distribution
    const pieCtx = document.getElementById('chart-distribution');
    const total  = prodStats.count + svcStats.count + recStats.count + ftStats.count;
    if (pieCtx && total > 0) {
      _charts.pie = new Chart(pieCtx, {
        type: 'doughnut',
        data: {
          labels: ['Produtos', 'Serviços', 'Receitas', 'Fichas Técnicas'],
          datasets: [{
            data: [prodStats.count, svcStats.count, recStats.count, ftStats.count],
            backgroundColor: ['rgba(59,130,246,0.8)', 'rgba(16,185,129,0.8)', 'rgba(124,58,237,0.8)', 'rgba(245,158,11,0.8)'],
            borderColor: 'rgba(14,17,24,0.8)',
            borderWidth: 2,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: '#94a3b8', padding: 16, font: { size: 12 } }
            }
          }
        }
      });
    } else if (pieCtx) {
      _charts.pie = new Chart(pieCtx, {
        type: 'doughnut',
        data: {
          labels: ['Nenhum item'],
          datasets: [{ data: [1], backgroundColor: ['rgba(71,85,105,0.3)'], borderColor: 'transparent' }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } }
        }
      });
    }
  }

  function getRegimeName(regime) {
    const names = { simples: 'Simples Nacional', presumido: 'Lucro Presumido', real: 'Lucro Real', mei: 'MEI', custom: 'Personalizado' };
    return names[regime] || regime;
  }

  function updateBadges() {
    const counts = {
      products: S().getAll(_userId, 'products').length,
      services: S().getAll(_userId, 'services').length,
      recipes:  S().getAll(_userId, 'recipes').length,
      fichas:   S().getAll(_userId, 'fichas').length,
    };
    ['products','services','recipes','fichas'].forEach(type => {
      const badge = document.querySelector(`[data-nav="${type}"] .nav-badge`);
      if (badge) {
        badge.textContent = counts[type];
        badge.style.display = counts[type] ? '' : 'none';
      }
    });
  }

  return { init, render, refresh, updateBadges };

})();
