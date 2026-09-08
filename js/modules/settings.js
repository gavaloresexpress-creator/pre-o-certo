/* =====================================================
   PREÇO CERTO — Settings Module
   ===================================================== */
window.PC = window.PC || {};

window.PC.Settings = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;

  let _userId   = null;
  let _settings = {};

  function init(userId, settings) { _userId = userId; _settings = settings; }
  function refresh(settings) { _settings = settings; }

  /* ─── Render ─── */
  function render(container) {
    _settings = S().getSettings(_userId);

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-gear" style="color:var(--accent-light)"></i> Configurações</h2>
            <p>Personalize o sistema de acordo com o seu negócio</p>
          </div>
        </div>

        <!-- Empresa -->
        <div class="settings-section">
          <h3><i class="fa-solid fa-building"></i> Dados da Empresa</h3>
          <div class="form-grid">
            <div class="form-group">
              <label>Nome da Empresa</label>
              <input type="text" class="form-control" id="cfg-biz-name" placeholder="Nome do seu negócio" value="${_settings.businessName||''}">
            </div>
            <div class="form-group">
              <label>Nome do Responsável</label>
              <input type="text" class="form-control" id="cfg-user-name" placeholder="Seu nome" value="${_settings.userName||''}">
            </div>
          </div>
        </div>

        <!-- Regime Tributário -->
        <div class="settings-section">
          <h3><i class="fa-solid fa-file-invoice-dollar"></i> Regime Tributário</h3>
          <div class="regime-cards" id="regime-cards">
            ${renderRegimeCards()}
          </div>
          <div id="regime-details">${renderRegimeDetails()}</div>
        </div>

        <!-- Despesas Padrão -->
        <div class="settings-section">
          <h3><i class="fa-solid fa-sliders"></i> Despesas Padrão (para novos itens)</h3>
          <div class="form-grid">
            <div class="form-group">
              <label>Despesas Fixas Rateadas (%)</label>
              <div class="input-icon-wrap">
                <span class="icon">%</span>
                <input type="number" class="form-control" id="cfg-fixed-rate" placeholder="10" min="0" max="100" step="0.1" value="${_settings.fixedExpensesRate||10}">
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem">Rateio de aluguel, energia, salários fixos, etc.</small>
            </div>
            <div class="form-group">
              <label>Despesas Variáveis (%)</label>
              <div class="input-icon-wrap">
                <span class="icon">%</span>
                <input type="number" class="form-control" id="cfg-variable-rate" placeholder="5" min="0" max="100" step="0.1" value="${_settings.variableExpensesRate||5}">
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem">Taxas de cartão, frete, comissões, etc.</small>
            </div>
            <div class="form-group">
              <label>Faturamento Mensal Estimado (R$)</label>
              <div class="input-icon-wrap">
                <span class="icon">R$</span>
                <input type="number" class="form-control" id="cfg-monthly-rev" placeholder="0,00" min="0" step="100" value="${_settings.monthlyRevenue||''}">
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem">Usado como referência para cálculo de rateio</small>
            </div>
          </div>

          <!-- Despesas Fixas Detalhadas -->
          <div class="mt-20">
            <div class="d-flex justify-between mb-12">
              <label style="font-size:0.8rem;font-weight:600;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.04em">Despesas Fixas Mensais (Detalhadas)</label>
              <button class="btn btn-ghost btn-sm" id="cfg-add-expense"><i class="fa-solid fa-plus"></i> Adicionar</button>
            </div>
            <div id="fixed-expenses-list" class="item-list"></div>
            <div id="fixed-expenses-total" style="text-align:right;margin-top:8px;font-size:0.875rem;color:var(--text-secondary)"></div>
          </div>
        </div>

        <!-- Categorias -->
        <div class="settings-section">
          <h3><i class="fa-solid fa-tags"></i> Categorias</h3>
          <div class="tabs" id="cat-tabs">
            <button class="tab-btn active" data-cat="products">Produtos</button>
            <button class="tab-btn" data-cat="services">Serviços</button>
            <button class="tab-btn" data-cat="recipes">Receitas</button>
            <button class="tab-btn" data-cat="fichas">Fichas</button>
          </div>
          <div id="cat-panel">
            ${renderCatPanel('products')}
          </div>
        </div>

        <div class="d-flex justify-between mt-20">
          <button class="btn btn-ghost btn-sm" id="cfg-clear-data" style="color:var(--danger)">
            <i class="fa-solid fa-trash"></i> Limpar todos os dados
          </button>
          <button class="btn btn-primary" id="cfg-save"><i class="fa-solid fa-check"></i> Salvar Configurações</button>
        </div>
      </div>`;

    bindEvents();
    renderFixedExpenses();
    updateExpensesTotal();
  }

  function renderRegimeCards() {
    const regimes = [
      { key: 'simples',  label: 'Simples Nacional', desc: 'Micro e pequenas empresas', rate: `${_settings.taxes?.simples?.rate||6}%` },
      { key: 'presumido',label: 'Lucro Presumido', desc: 'Empresas faturamento médio', rate: 'Variável' },
      { key: 'real',     label: 'Lucro Real', desc: 'Grandes empresas', rate: 'Variável' },
      { key: 'mei',      label: 'MEI', desc: 'Microempreendedor individual', rate: 'DASMEI' },
      { key: 'custom',   label: 'Personalizado', desc: 'Alíquota customizada', rate: `${_settings.taxes?.custom?.rate||0}%` },
    ];
    return regimes.map(r => `
      <div class="regime-card ${_settings.taxRegime === r.key ? 'selected' : ''}" data-regime="${r.key}">
        <h4>${r.label}</h4>
        <p>${r.desc}</p>
        <div class="regime-rate">${r.rate}</div>
      </div>`).join('');
  }

  function renderRegimeDetails() {
    const r    = _settings.taxRegime || 'simples';
    const tx   = _settings.taxes || {};
    const F    = Fmt();

    if (r === 'simples') return `
      <div class="form-grid mt-12">
        <div class="form-group">
          <label>Alíquota Simples Nacional (%)</label>
          <div class="input-icon-wrap"><span class="icon">%</span>
            <input type="number" class="form-control" id="cfg-simples-rate" value="${tx.simples?.rate||6}" min="0" max="28" step="0.01">
          </div>
          <small style="color:var(--text-muted);font-size:0.75rem">Varia por faixa de faturamento e atividade (4% a 22%)</small>
        </div>
      </div>`;

    if (r === 'presumido') return `
      <div class="form-grid mt-12">
        <div class="form-group"><label>IRPJ (%)</label><div class="input-icon-wrap"><span class="icon">%</span><input type="number" class="form-control" id="cfg-pres-irpj" value="${tx.presumido?.irpj||4.8}" min="0" step="0.01"></div></div>
        <div class="form-group"><label>CSLL (%)</label><div class="input-icon-wrap"><span class="icon">%</span><input type="number" class="form-control" id="cfg-pres-csll" value="${tx.presumido?.csll||2.88}" min="0" step="0.01"></div></div>
        <div class="form-group"><label>PIS (%)</label><div class="input-icon-wrap"><span class="icon">%</span><input type="number" class="form-control" id="cfg-pres-pis" value="${tx.presumido?.pis||0.65}" min="0" step="0.01"></div></div>
        <div class="form-group"><label>COFINS (%)</label><div class="input-icon-wrap"><span class="icon">%</span><input type="number" class="form-control" id="cfg-pres-cofins" value="${tx.presumido?.cofins||3}" min="0" step="0.01"></div></div>
      </div>`;

    if (r === 'real') return `
      <div class="form-grid mt-12">
        <div class="form-group"><label>IRPJ (%)</label><div class="input-icon-wrap"><span class="icon">%</span><input type="number" class="form-control" id="cfg-real-irpj" value="${tx.real?.irpj||15}" min="0" step="0.01"></div></div>
        <div class="form-group"><label>CSLL (%)</label><div class="input-icon-wrap"><span class="icon">%</span><input type="number" class="form-control" id="cfg-real-csll" value="${tx.real?.csll||9}" min="0" step="0.01"></div></div>
        <div class="form-group"><label>PIS (%)</label><div class="input-icon-wrap"><span class="icon">%</span><input type="number" class="form-control" id="cfg-real-pis" value="${tx.real?.pis||1.65}" min="0" step="0.01"></div></div>
        <div class="form-group"><label>COFINS (%)</label><div class="input-icon-wrap"><span class="icon">%</span><input type="number" class="form-control" id="cfg-real-cofins" value="${tx.real?.cofins||7.6}" min="0" step="0.01"></div></div>
      </div>`;

    if (r === 'mei') return `
      <div class="alert alert-info mt-12" style="margin-bottom:0">
        <i class="fa-solid fa-info-circle"></i>
        <div>MEI paga DAS mensal fixo (não % sobre faturamento). O campo de imposto será zerado nos cálculos de precificação, mas você pode adicionar um valor personalizado nos custos.</div>
      </div>`;

    if (r === 'custom') return `
      <div class="form-grid mt-12">
        <div class="form-group">
          <label>Alíquota Total Personalizada (%)</label>
          <div class="input-icon-wrap"><span class="icon">%</span>
            <input type="number" class="form-control" id="cfg-custom-rate" value="${tx.custom?.rate||0}" min="0" max="100" step="0.01">
          </div>
        </div>
      </div>`;

    return '';
  }

  function renderCatPanel(type) {
    const cats = _settings.categories?.[type] || [];
    return `
      <div id="cat-list-${type}">
        <div class="item-list" id="cat-items-${type}">
          ${cats.map((c, i) => `
            <div class="item-row expense-row" data-idx="${i}">
              <div><input type="text" class="form-control cat-name" value="${c}" placeholder="Nome da categoria"></div>
              <div></div>
              <button class="btn btn-danger btn-sm" onclick="this.closest('.item-row').remove()"><i class="fa-solid fa-xmark"></i></button>
            </div>`).join('')}
        </div>
        <button class="add-item-btn mt-8" id="cat-add-${type}"><i class="fa-solid fa-plus"></i> Adicionar Categoria</button>
      </div>`;
  }

  function renderFixedExpenses() {
    const list = document.getElementById('fixed-expenses-list');
    if (!list) return;
    list.innerHTML = '';
    (_settings.fixedExpenses || []).forEach((exp, idx) => addExpenseRow(exp, idx));
  }

  function addExpenseRow(exp, idx) {
    const list = document.getElementById('fixed-expenses-list');
    if (!list) return;
    if (idx === undefined) {
      idx = list.children.length;
      if (!_settings.fixedExpenses) _settings.fixedExpenses = [];
      _settings.fixedExpenses.push({ name: '', value: 0 });
    }

    const row = document.createElement('div');
    row.className = 'item-row expense-row';
    row.dataset.idx = idx;
    row.innerHTML = `
      <div>
        <label>Despesa</label>
        <input type="text" class="form-control exp-name" placeholder="Ex: Aluguel" value="${exp?.name||''}">
      </div>
      <div>
        <label>Valor (R$)</label>
        <input type="number" class="form-control exp-value" placeholder="0,00" min="0" step="0.01" value="${exp?.value||''}">
      </div>
      <button class="btn btn-danger btn-sm" style="align-self:flex-end" title="Remover"><i class="fa-solid fa-xmark"></i></button>`;

    list.appendChild(row);
    row.querySelector('.exp-name')?.addEventListener('input',  e => { _settings.fixedExpenses[idx].name  = e.target.value; });
    row.querySelector('.exp-value')?.addEventListener('input', e => { _settings.fixedExpenses[idx].value = parseFloat(e.target.value)||0; updateExpensesTotal(); });
    row.querySelector('button')?.addEventListener('click', () => { _settings.fixedExpenses.splice(idx, 1); row.remove(); updateExpensesTotal(); });
  }

  function updateExpensesTotal() {
    const total = (_settings.fixedExpenses || []).reduce((s, e) => s + (parseFloat(e.value)||0), 0);
    const el    = document.getElementById('fixed-expenses-total');
    if (el) el.innerHTML = `Total despesas fixas: <strong style="color:var(--text-primary)">${Fmt().currency(total)}/mês</strong>`;
  }

  function bindEvents() {
    // Regime cards
    document.querySelectorAll('.regime-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.regime-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        _settings.taxRegime = card.dataset.regime;
        document.getElementById('regime-details').innerHTML = renderRegimeDetails();
      });
    });

    // Cat tabs
    document.querySelectorAll('#cat-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#cat-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('cat-panel').innerHTML = renderCatPanel(btn.dataset.cat);
        bindCatAdd(btn.dataset.cat);
      });
    });
    bindCatAdd('products');

    // Add expense
    document.getElementById('cfg-add-expense')?.addEventListener('click', () => {
      if (!_settings.fixedExpenses) _settings.fixedExpenses = [];
      const idx = _settings.fixedExpenses.length;
      _settings.fixedExpenses.push({ name: '', value: 0 });
      addExpenseRow({ name:'', value:0 }, idx);
    });

    // Save
    document.getElementById('cfg-save')?.addEventListener('click', save);

    // Clear data
    document.getElementById('cfg-clear-data')?.addEventListener('click', () => {
      if (!confirm('⚠️ ATENÇÃO: Isso excluirá TODOS os seus dados (produtos, serviços, receitas, fichas). Deseja continuar?')) return;
      if (!confirm('Tem certeza? Esta ação NÃO pode ser desfeita.')) return;
      ['products','services','recipes','fichas'].forEach(c => S().clearCollection(_userId, c));
      UI().toast('Todos os dados foram removidos.', 'warning');
      PC.Dashboard.updateBadges?.();
    });
  }

  function bindCatAdd(type) {
    document.getElementById(`cat-add-${type}`)?.addEventListener('click', () => {
      const list = document.getElementById(`cat-items-${type}`);
      if (!list) return;
      const idx = list.children.length;
      const row = document.createElement('div');
      row.className = 'item-row expense-row';
      row.dataset.idx = idx;
      row.innerHTML = `
        <div><input type="text" class="form-control cat-name" placeholder="Nova categoria" value=""></div>
        <div></div>
        <button class="btn btn-danger btn-sm" onclick="this.closest('.item-row').remove()"><i class="fa-solid fa-xmark"></i></button>`;
      list.appendChild(row);
      row.querySelector('.cat-name')?.focus();
    });
  }

  function save() {
    const settings = { ..._settings };

    // Empresa
    settings.businessName = document.getElementById('cfg-biz-name')?.value?.trim() || '';
    settings.userName     = document.getElementById('cfg-user-name')?.value?.trim() || '';

    // Regime
    settings.taxRegime = document.querySelector('.regime-card.selected')?.dataset.regime || 'simples';
    settings.taxes     = { ...(_settings.taxes || {}) };

    // Tax details
    if (settings.taxRegime === 'simples') {
      settings.taxes.simples = { rate: parseFloat(document.getElementById('cfg-simples-rate')?.value) || 6 };
    } else if (settings.taxRegime === 'presumido') {
      settings.taxes.presumido = {
        irpj:   parseFloat(document.getElementById('cfg-pres-irpj')?.value)   || 4.8,
        csll:   parseFloat(document.getElementById('cfg-pres-csll')?.value)   || 2.88,
        pis:    parseFloat(document.getElementById('cfg-pres-pis')?.value)    || 0.65,
        cofins: parseFloat(document.getElementById('cfg-pres-cofins')?.value) || 3
      };
    } else if (settings.taxRegime === 'real') {
      settings.taxes.real = {
        irpj:   parseFloat(document.getElementById('cfg-real-irpj')?.value)   || 15,
        csll:   parseFloat(document.getElementById('cfg-real-csll')?.value)   || 9,
        pis:    parseFloat(document.getElementById('cfg-real-pis')?.value)    || 1.65,
        cofins: parseFloat(document.getElementById('cfg-real-cofins')?.value) || 7.6
      };
    } else if (settings.taxRegime === 'custom') {
      settings.taxes.custom = { rate: parseFloat(document.getElementById('cfg-custom-rate')?.value) || 0 };
    }

    // Despesas
    settings.fixedExpensesRate    = parseFloat(document.getElementById('cfg-fixed-rate')?.value) || 10;
    settings.variableExpensesRate = parseFloat(document.getElementById('cfg-variable-rate')?.value) || 5;
    settings.monthlyRevenue       = parseFloat(document.getElementById('cfg-monthly-rev')?.value) || 0;

    // Fixed expenses list (from DOM)
    const expRows = document.querySelectorAll('#fixed-expenses-list .item-row');
    settings.fixedExpenses = Array.from(expRows).map(row => ({
      name:  row.querySelector('.exp-name')?.value  || '',
      value: parseFloat(row.querySelector('.exp-value')?.value) || 0
    })).filter(e => e.name);

    // Categories
    const catType = document.querySelector('#cat-tabs .tab-btn.active')?.dataset.cat || 'products';
    settings.categories = { ...(_settings.categories || {}) };
    ['products','services','recipes','fichas'].forEach(type => {
      const catItems = document.querySelectorAll(`#cat-items-${type} .cat-name`);
      if (catItems.length) {
        settings.categories[type] = Array.from(catItems).map(i => i.value.trim()).filter(Boolean);
      }
    });

    S().saveSettings(_userId, settings);
    _settings = settings;

    // Propagate to all modules
    if (window.PC.App) {
      PC.App.reloadSettings();
    }

    UI().toast('Configurações salvas!', 'success');
  }

  function getSettings() { return _settings; }

  return { init, render, refresh, getSettings };

})();
