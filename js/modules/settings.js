/* =====================================================
   PREÇO CERTO — Settings Module (with Smart Expenses Sync)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Settings = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;

  let _userId   = null;
  let _settings = {};

  const QUICK_EXPENSES = [
    { name: 'Conta de Luz',        icon: 'fa-bolt' },
    { name: 'Água e Esgoto',       icon: 'fa-droplet' },
    { name: 'Internet / Telefone', icon: 'fa-wifi' },
    { name: 'Gás de Cozinha',      icon: 'fa-fire-burner' },
    { name: 'IPVA / Veículo',      icon: 'fa-car' },
    { name: 'Aluguel do Espaço',   icon: 'fa-building' },
    { name: 'Funcionário / Ajudante', icon: 'fa-user-group' },
    { name: 'Alimentação Fixa',    icon: 'fa-utensils' },
    { name: 'MEI (DAS) / Contador', icon: 'fa-file-invoice-dollar' }
  ];

  function init(userId, settings) { _userId = userId; _settings = settings || {}; }
  function refresh(settings) { _settings = settings || {}; }

  /* ─── Render ─── */
  function render(container) {
    _settings = S().getSettings(_userId);

    const expRateio = window.PC.Expenses?.getRateio ? window.PC.Expenses.getRateio() : {
      total: Calc().calcTotalFixedExpenses(_settings.fixedExpenses || []),
      rate: (_settings.fixedExpensesRate || 10)
    };

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-gear" style="color:var(--accent-light)"></i> Configurações</h2>
            <p>Personalize as alíquotas, taxas e parâmetros de precificação do seu negócio</p>
          </div>
        </div>

        <!-- Empresa -->
        <div class="settings-section">
          <h3><i class="fa-solid fa-building"></i> Dados da Empresa</h3>
          <div class="form-grid">
            <div class="form-group">
              <label>Nome da Empresa / Negócio</label>
              <input type="text" class="form-control" id="cfg-biz-name" placeholder="Ex: Minha Loja, Oficina Express..." value="${_settings.businessName||''}">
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

        <!-- Despesas & Contas Fixas -->
        <div class="settings-section">
          <div class="d-flex justify-between align-center mb-16">
            <h3><i class="fa-solid fa-sliders"></i> Despesas Fixas & Taxas Padrão</h3>
            <button class="btn btn-secondary btn-sm" onclick="PC.App.navigate('expenses')">
              <i class="fa-solid fa-receipt"></i> Abrir Minhas Contas
            </button>
          </div>

          <div class="didactic-card mb-16">
            <div class="d-flex justify-between align-center" style="flex-wrap:wrap;gap:10px">
              <div>
                <strong>Total de contas cadastradas: ${Fmt().currency(expRateio.total)}/mês</strong>
                <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px">
                  ${_settings.monthlyRevenue > 0 ? `Com faturamento de ${Fmt().currency(_settings.monthlyRevenue)}, suas despesas fixas representam <strong>${expRateio.rate.toFixed(1)}%</strong> de cada venda.` : 'Informe seu faturamento estimado abaixo para calcular a porcentagem exata.'}
                </p>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="cfg-apply-calc-rate">
                <i class="fa-solid fa-wand-magic-sparkles"></i> Usar ${expRateio.rate.toFixed(1)}% como padrão
              </button>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label>Despesas Fixas Rateadas Padrão (%)</label>
              <div class="input-icon-wrap">
                <span class="icon">%</span>
                <input type="number" class="form-control" id="cfg-fixed-rate" placeholder="10" min="0" max="100" step="0.1" value="${_settings.fixedExpensesRate||10}">
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem">Rateio de aluguel, luz, gás, salários fixos, IPVA, etc.</small>
            </div>
            <div class="form-group">
              <label>Despesas Variáveis Padrão (%)</label>
              <div class="input-icon-wrap">
                <span class="icon">%</span>
                <input type="number" class="form-control" id="cfg-variable-rate" placeholder="3.5" min="0" max="100" step="0.1" value="${_settings.variableExpensesRate||3.5}">
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem">Taxas de cartão, maquininha, frete, comissões...</small>
            </div>
            <div class="form-group col-span-2">
              <label>Faturamento Mensal Estimado (R$)</label>
              <div class="input-icon-wrap">
                <span class="icon">R$</span>
                <input type="number" class="form-control" id="cfg-monthly-rev" placeholder="0,00" min="0" step="100" value="${_settings.monthlyRevenue||''}">
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem">Usado para converter suas contas em R$ na taxa de rateio % ideal</small>
            </div>
          </div>

          <!-- Adicionar contas rápidas -->
          <div class="mt-16">
            <label style="font-size:0.8rem;font-weight:600;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.04em;display:block;margin-bottom:8px">
              Adicionar Contas Comuns em 1 Clique
            </label>
            <div class="expense-chips">
              ${QUICK_EXPENSES.map(q => `
                <button type="button" class="expense-chip cfg-quick-chip" data-name="${q.name}">
                  <i class="fa-solid ${q.icon}"></i> ${q.name}
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Despesas Fixas Detalhadas -->
          <div class="mt-16">
            <div class="d-flex justify-between mb-12">
              <label style="font-size:0.8rem;font-weight:600;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.04em">Despesas Fixas Mensais em R$ (Detalhadas)</label>
              <button class="btn btn-ghost btn-sm" id="cfg-add-expense"><i class="fa-solid fa-plus"></i> Adicionar Despesa</button>
            </div>
            <div id="fixed-expenses-list" class="item-list"></div>
            <div id="fixed-expenses-total" style="text-align:right;margin-top:8px;font-size:0.875rem;color:var(--text-secondary)"></div>
          </div>
        </div>

        <!-- Hora Técnica & Veículo (Eletricista / Autônomo) -->
        <div class="settings-section">
          <div class="d-flex justify-between align-center mb-16" style="flex-wrap:wrap;gap:8px">
            <h3><i class="fa-solid fa-calculator" style="color:var(--accent-light)"></i> Hora Técnica & Veículo</h3>
            <button class="btn btn-ghost btn-sm" onclick="PC.Services.openHourlyCalculator()" style="color:var(--accent-light);border:1px solid var(--border-accent)">
              <i class="fa-solid fa-calculator"></i> Configurar Minha Hora Técnica
            </button>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label>Sua Hora Técnica Atual</label>
              <div style="font-size:1.3rem;font-weight:800;color:var(--accent-light)">
                ${_settings.hourlyRate ? Fmt().currency(_settings.hourlyRate) + '/hora' : 'R$ 60,00/hora (Padrão)'}
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem">Baseada em renda pessoal, custos fixos e horas faturáveis</small>
            </div>
            <div class="form-group">
              <label>Custo por Km do Veículo (R$/km)</label>
              <div style="font-size:1.1rem;font-weight:700;color:var(--text-primary)">
                ${Fmt().currency(_settings.hourlyRateConfig?.bikeCostKm || 0.50)}/km
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem">Combustível e desgaste para atendimentos e visitas</small>
            </div>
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
        <div>MEI paga DAS mensal fixo (não % sobre faturamento). O imposto fica 0% nas vendas, e você pode cadastrar a guia do DAS nas despesas fixas.</div>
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
        <label>Despesa / Conta</label>
        <input type="text" class="form-control exp-name" placeholder="Ex: Conta de Luz, IPVA..." value="${exp?.name||''}">
      </div>
      <div>
        <label>Valor Mensal (R$)</label>
        <input type="number" class="form-control exp-value" placeholder="0,00" min="0" step="0.01" value="${exp?.value||''}">
      </div>
      <button class="btn btn-danger btn-sm" style="align-self:flex-end" title="Remover"><i class="fa-solid fa-xmark"></i></button>`;

    list.appendChild(row);
    row.querySelector('.exp-name')?.addEventListener('input',  e => { if (_settings.fixedExpenses[idx]) _settings.fixedExpenses[idx].name  = e.target.value; });
    row.querySelector('.exp-value')?.addEventListener('input', e => { 
      if (_settings.fixedExpenses[idx]) _settings.fixedExpenses[idx].value = parseFloat(e.target.value)||0; 
      updateExpensesTotal(); 
    });
    row.querySelector('button')?.addEventListener('click', () => { 
      _settings.fixedExpenses.splice(idx, 1); 
      row.remove(); 
      updateExpensesTotal(); 
    });
  }

  function updateExpensesTotal() {
    const total = (_settings.fixedExpenses || []).reduce((s, e) => s + (parseFloat(e.value)||0), 0);
    const el    = document.getElementById('fixed-expenses-total');
    if (el) el.innerHTML = `Total de contas fixas: <strong style="color:var(--accent-light)">${Fmt().currency(total)}/mês</strong>`;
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

    // Quick chips
    document.querySelectorAll('.cfg-quick-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        addExpenseRow({ name: btn.dataset.name, value: '' });
      });
    });

    // Add expense button
    document.getElementById('cfg-add-expense')?.addEventListener('click', () => addExpenseRow());

    // Apply calculated rate button
    document.getElementById('cfg-apply-calc-rate')?.addEventListener('click', () => {
      const expRateio = window.PC.Expenses?.getRateio ? window.PC.Expenses.getRateio() : { rate: 10 };
      const inp = document.getElementById('cfg-fixed-rate');
      if (inp) inp.value = expRateio.rate.toFixed(1);
      UI().toast(`Taxa de ${expRateio.rate.toFixed(1)}% preenchida no campo de despesas fixas!`, 'success');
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

    document.getElementById('cfg-save')?.addEventListener('click', save);

    document.getElementById('cfg-clear-data')?.addEventListener('click', () => {
      if (!confirm('ATENÇÃO: Deseja realmente apagar TODOS os seus produtos, serviços, receitas e configurações?')) return;
      if (!confirm('Esta ação NÃO pode ser desfeita. Confirmar exclusão geral?')) return;
      ['products','services','recipes','fichas','settings'].forEach(c => S().clearCollection(_userId, c));
      UI().toast('Todos os dados foram apagados.', 'info');
      setTimeout(() => location.reload(), 1000);
    });
  }

  function bindCatAdd(type) {
    document.getElementById(`cat-add-${type}`)?.addEventListener('click', () => {
      const list = document.getElementById(`cat-items-${type}`);
      if (!list) return;
      const row = document.createElement('div');
      row.className = 'item-row expense-row';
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
    settings.variableExpensesRate = parseFloat(document.getElementById('cfg-variable-rate')?.value) || 3.5;
    settings.monthlyRevenue       = parseFloat(document.getElementById('cfg-monthly-rev')?.value) || 0;

    // Fixed expenses list (from DOM)
    const expRows = document.querySelectorAll('#fixed-expenses-list .item-row');
    settings.fixedExpenses = Array.from(expRows).map(row => ({
      name:  row.querySelector('.exp-name')?.value  || '',
      value: parseFloat(row.querySelector('.exp-value')?.value) || 0
    })).filter(e => e.name);

    // Categories
    settings.categories = { ...(_settings.categories || {}) };
    ['products','services','recipes','fichas'].forEach(type => {
      const catItems = document.querySelectorAll(`#cat-items-${type} .cat-name`);
      if (catItems.length) {
        settings.categories[type] = Array.from(catItems).map(i => i.value.trim()).filter(Boolean);
      }
    });

    S().saveSettings(_userId, settings);
    _settings = settings;

    if (window.PC.App) {
      PC.App.reloadSettings();
    }

    UI().toast('Configurações salvas com sucesso!', 'success');
  }

  function getSettings() { return _settings; }

  return { init, render, refresh, getSettings };

})();
