/* =====================================================
   PREÇO CERTO — Recipes Module (Receitas Culinárias)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Recipes = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;
  const Exp  = () => window.PC.Export;

  let _userId    = null;
  let _settings  = {};
  let _items     = [];
  let _editingId = null;
  let _ingredients = [];

  function init(userId, settings) { _userId = userId; _settings = settings; }
  function load() { _items = S().getAll(_userId, 'recipes'); }
  function refresh(settings) { _settings = settings; }

  /* ─── Render ─── */
  function render(container) {
    load();

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-utensils" style="color:var(--accent-light)"></i> Receitas</h2>
            <p>Precifique receitas culinárias com lista de ingredientes</p>
          </div>
          <div class="page-actions">
            <div class="export-bar">
              <button class="btn btn-ghost btn-sm" id="rec-print"><i class="fa-solid fa-print"></i> Imprimir</button>
              <button class="btn btn-ghost btn-sm" id="rec-excel"><i class="fa-solid fa-file-excel"></i> Excel</button>
              <button class="btn btn-ghost btn-sm" id="rec-pdf"><i class="fa-solid fa-file-pdf"></i> PDF</button>
            </div>
            <button class="btn btn-primary" id="rec-add-btn"><i class="fa-solid fa-plus"></i> Nova Receita</button>
          </div>
        </div>

        <div class="search-bar">
          <div class="search-input-wrap">
            <i class="fa-solid fa-search"></i>
            <input type="text" id="rec-search" placeholder="Buscar receita…">
          </div>
          <select class="filter-select" id="rec-cat-filter">
            <option value="">Todas as categorias</option>
            ${(_settings.categories?.recipes || []).map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>

        <div class="card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Categoria</th>
                  <th>Rendimento</th>
                  <th>Custo/Porção</th>
                  <th>Preço/Porção</th>
                  <th>Markup</th>
                  <th>Mg. Bruta</th>
                  <th>Mg. Líquida</th>
                  <th>Lucro Líq.</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="rec-tbody"></tbody>
            </table>
          </div>
        </div>

        <div id="rec-empty" class="empty-state hidden">
          <div class="empty-icon"><i class="fa-solid fa-bowl-food"></i></div>
          <h3>Nenhuma receita cadastrada</h3>
          <p>Adicione ingredientes e calcule o custo por porção automaticamente</p>
          <button class="btn btn-primary" id="rec-add-empty"><i class="fa-solid fa-plus"></i> Adicionar Receita</button>
        </div>
      </div>`;

    renderTable('', '');
    bindEvents();
  }

  function renderTable(filter, catFilter) {
    const tbody = document.getElementById('rec-tbody');
    const empty = document.getElementById('rec-empty');
    const card  = document.querySelector('#rec-tbody')?.closest('.card');
    if (!tbody) return;

    let items = _items;
    if (filter)    items = items.filter(i => i.name.toLowerCase().includes(filter.toLowerCase()));
    if (catFilter) items = items.filter(i => i.category === catFilter);

    if (!items.length) {
      tbody.innerHTML = '';
      empty?.classList.remove('hidden');
      card?.classList.add('hidden');
      return;
    }
    empty?.classList.add('hidden');
    card?.classList.remove('hidden');

    tbody.innerHTML = items.map(item => {
      const r   = Calc().calcRecipe(item, _settings);
      const mCl = Fmt().marginClass(r.netMargin);
      return `
        <tr>
          <td class="text-primary">${item.name}</td>
          <td><span class="badge badge-green">${item.category || '—'}</span></td>
          <td>${item.yield || 1} ${item.yieldUnit || 'porções'}</td>
          <td>${Fmt().currency(r.costPerPortion)}</td>
          <td><strong style="color:var(--accent-light)">${Fmt().currency(r.suggestedPrice)}</strong></td>
          <td>${(r.markup||0).toFixed(2)}x</td>
          <td><span class="badge ${r.grossMargin>=20?'badge-green':r.grossMargin>=10?'badge-yellow':'badge-red'}">${Fmt().percent(r.grossMargin)}</span></td>
          <td class="${mCl}">${Fmt().percent(r.netMargin)}</td>
          <td class="${mCl}">${Fmt().currency(r.netProfit)}</td>
          <td>
            <div class="td-actions">
              <button class="btn btn-ghost btn-sm" onclick="PC.Recipes.openDetail('${item.id}')"><i class="fa-solid fa-file-pdf"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Recipes.openEdit('${item.id}')"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="PC.Recipes.remove('${item.id}')"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  function bindEvents() {
    document.getElementById('rec-add-btn')?.addEventListener('click', () => openModal());
    document.getElementById('rec-add-empty')?.addEventListener('click', () => openModal());
    document.getElementById('rec-search')?.addEventListener('input', e => renderTable(e.target.value, document.getElementById('rec-cat-filter')?.value));
    document.getElementById('rec-cat-filter')?.addEventListener('change', e => renderTable(document.getElementById('rec-search')?.value, e.target.value));
    document.getElementById('rec-print')?.addEventListener('click', () => Exp().printTable(_items,'recipes',Calc(),_settings,_settings.businessName));
    document.getElementById('rec-excel')?.addEventListener('click', () => Exp().toExcel(_items,'recipes',Calc(),_settings,_settings.businessName));
    document.getElementById('rec-pdf')?.addEventListener('click',   () => Exp().toPDF(_items,'recipes',Calc(),_settings,_settings.businessName));
  }

  /* ─── Modal ─── */
  function openModal(id) {
    _editingId   = id || null;
    const item   = id ? S().getById(_userId, 'recipes', id) : null;
    const cats   = _settings.categories?.recipes || [];
    const taxRate= Calc().getTaxRate(_settings);

    _ingredients = item?.ingredients ? JSON.parse(JSON.stringify(item.ingredients)) : [];

    const html = `
      <div class="modal-overlay" id="rec-modal">
        <div class="modal modal-xl">
          <div class="modal-header">
            <div class="modal-title"><i class="fa-solid fa-utensils"></i> ${id ? 'Editar' : 'Nova'} Receita</div>
            <button class="modal-close" id="rec-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">
            <!-- Tabs -->
            <div class="tabs">
              <button class="tab-btn active" data-tab="rec-tab-info">Informações</button>
              <button class="tab-btn" data-tab="rec-tab-ingredients">Ingredientes</button>
              <button class="tab-btn" data-tab="rec-tab-costs">Custos & Precificação</button>
            </div>

            <!-- Tab: Informações -->
            <div class="tab-panel active" id="rec-tab-info">
              <div class="form-grid">
                <div class="form-group col-span-2">
                  <label>Nome da Receita *</label>
                  <input type="text" class="form-control" id="rc-name" placeholder="Ex: Bolo de Chocolate" value="${item?.name||''}">
                </div>
                <div class="form-group">
                  <label>Categoria</label>
                  <select class="form-control" id="rc-cat">
                    <option value="">Selecione…</option>
                    ${cats.map(c => `<option value="${c}" ${item?.category===c?'selected':''}>${c}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label>Rendimento (quantidade)</label>
                  <input type="number" class="form-control" id="rc-yield" placeholder="10" min="0.01" step="0.1" value="${item?.yield||''}">
                </div>
                <div class="form-group">
                  <label>Unidade de Rendimento</label>
                  <select class="form-control" id="rc-yield-unit">
                    ${['porções','unidades','fatias','kg','g','L','mL'].map(u => `<option value="${u}" ${item?.yieldUnit===u?'selected':''}>${u}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label>Perda / Desperdício (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="rc-waste" placeholder="0" min="0" max="100" step="0.1" value="${item?.wastePct||0}">
                  </div>
                </div>
              </div>
            </div>

            <!-- Tab: Ingredientes -->
            <div class="tab-panel" id="rec-tab-ingredients">
              <div id="ingredient-list" class="item-list"></div>
              <button class="add-item-btn" id="rec-add-ingredient">
                <i class="fa-solid fa-plus"></i> Adicionar Ingrediente
              </button>
              <div class="mt-16">
                <div class="results-panel">
                  <h4><i class="fa-solid fa-list"></i> Resumo dos Ingredientes</h4>
                  <div class="results-grid">
                    <div class="result-item"><div class="result-label">Custo Total Ingred.</div><div class="result-value" id="rc-ingr-total">R$ 0,00</div></div>
                    <div class="result-item"><div class="result-label">Após Desperdício</div><div class="result-value" id="rc-after-waste">R$ 0,00</div></div>
                    <div class="result-item"><div class="result-label">Custo por Porção</div><div class="result-value highlight" id="rc-per-portion">—</div></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Tab: Custos & Precificação -->
            <div class="tab-panel" id="rec-tab-costs">
              <div class="form-grid">
                <div class="form-group">
                  <label>Custo de Embalagem (R$) por Lote</label>
                  <div class="input-icon-wrap">
                    <span class="icon">R$</span>
                    <input type="number" class="form-control" id="rc-packaging" placeholder="0,00" min="0" step="0.01" value="${item?.packagingCost||''}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Mão de Obra (R$) por Lote</label>
                  <div class="input-icon-wrap">
                    <span class="icon">R$</span>
                    <input type="number" class="form-control" id="rc-labor" placeholder="0,00" min="0" step="0.01" value="${item?.laborCost||''}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Impostos (%) <small style="color:var(--text-muted)">— ${taxRate.toFixed(1)}%</small></label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="rc-tax" min="0" max="100" step="0.1" value="${item?.taxRate ?? taxRate}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Despesas Fixas (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="rc-fixed" min="0" max="100" step="0.1" value="${item?.fixedExpensesRate ?? _settings.fixedExpensesRate ?? 10}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Despesas Variáveis (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="rc-var" min="0" max="100" step="0.1" value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 5}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Margem de Lucro Desejada (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="rc-margin" min="0" max="99" step="0.1" value="${item?.desiredMargin||30}">
                  </div>
                </div>
              </div>

              <div class="results-panel mt-20">
                <h4><i class="fa-solid fa-calculator"></i> Resultado da Precificação</h4>
                <div class="results-grid">
                  <div class="result-item"><div class="result-label">Custo Total Lote</div><div class="result-value" id="rcr-total">—</div></div>
                  <div class="result-item"><div class="result-label">Custo/Porção</div><div class="result-value" id="rcr-portion">—</div></div>
                  <div class="result-item"><div class="result-label">Preço/Porção</div><div class="result-value highlight" id="rcr-price">—</div></div>
                  <div class="result-item"><div class="result-label">Markup</div><div class="result-value" id="rcr-markup">—</div></div>
                  <div class="result-item"><div class="result-label">Lucro Bruto/Porção</div><div class="result-value" id="rcr-gross">—</div></div>
                  <div class="result-item"><div class="result-label">Mg. Bruta</div><div class="result-value" id="rcr-gross-pct">—</div></div>
                  <div class="result-item"><div class="result-label">Lucro Líquido/Porção</div><div class="result-value success" id="rcr-net">—</div></div>
                  <div class="result-item"><div class="result-label">Mg. Líquida</div><div class="result-value" id="rcr-net-pct">—</div></div>
                  <div class="result-item"><div class="result-label">Receita Total Lote</div><div class="result-value" id="rcr-total-rev">—</div></div>
                  <div class="result-item"><div class="result-label">Preço Mínimo</div><div class="result-value" id="rcr-min">—</div></div>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="rec-cancel">Cancelar</button>
            <button class="btn btn-ghost btn-sm" id="rec-pdf-item" style="margin-right:auto"><i class="fa-solid fa-file-pdf"></i> PDF</button>
            <button class="btn btn-primary" id="rec-save"><i class="fa-solid fa-check"></i> Salvar</button>
          </div>
        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', html);
    setTimeout(() => document.getElementById('rec-modal').classList.add('show'), 10);

    // Tabs
    document.querySelectorAll('#rec-modal .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#rec-modal .tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('#rec-modal .tab-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab)?.classList.add('active');
      });
    });

    const close = () => {
      const m = document.getElementById('rec-modal');
      m.classList.remove('show');
      setTimeout(() => m.remove(), 200);
    };

    document.getElementById('rec-modal-close')?.addEventListener('click', close);
    document.getElementById('rec-cancel')?.addEventListener('click', close);
    document.getElementById('rec-modal')?.addEventListener('click', e => { if (e.target.id === 'rec-modal') close(); });
    document.getElementById('rec-add-ingredient')?.addEventListener('click', () => addIngredientRow());
    document.getElementById('rec-save')?.addEventListener('click', save);

    // Calc events
    ['rc-yield','rc-waste','rc-packaging','rc-labor','rc-tax','rc-fixed','rc-var','rc-margin'].forEach(id =>
      document.getElementById(id)?.addEventListener('input', calcLive));

    // Render existing ingredients
    renderIngredients();
    calcLive();

    document.getElementById('rec-pdf-item')?.addEventListener('click', () => {
      const r = getLiveResult();
      if (r?.suggestedPrice > 0) {
        Exp().itemToPDF({ name: document.getElementById('rc-name')?.value || 'Receita' }, r, 'recipes', _settings, _settings.businessName);
      }
    });
  }

  function renderIngredients() {
    const list = document.getElementById('ingredient-list');
    if (!list) return;
    list.innerHTML = '';
    _ingredients.forEach((ing, idx) => addIngredientRow(ing, idx));
    calcLive();
  }

  function addIngredientRow(ing, idx) {
    const list = document.getElementById('ingredient-list');
    if (!list) return;
    if (idx === undefined) {
      idx = _ingredients.length;
      _ingredients.push({ name: '', quantity: '', unit: 'g', unitCost: '' });
    }

    const row = document.createElement('div');
    row.className = 'item-row ingredient-row';
    row.dataset.idx = idx;
    row.innerHTML = `
      <div>
        <label>Ingrediente</label>
        <input type="text" class="form-control ing-name" placeholder="Ex: Farinha de trigo" value="${ing?.name||''}">
      </div>
      <div>
        <label>Qtd.</label>
        <input type="number" class="form-control ing-qty" placeholder="500" min="0" step="0.001" value="${ing?.quantity||''}">
      </div>
      <div>
        <label>Unidade</label>
        <select class="form-control ing-unit">
          ${['g','kg','mL','L','un','xícara','colher sopa','colher chá','pitada'].map(u => `<option value="${u}" ${(ing?.unit||'g')===u?'selected':''}>${u}</option>`).join('')}
        </select>
      </div>
      <div>
        <label>Custo Unit. (R$)</label>
        <input type="number" class="form-control ing-cost" placeholder="0,00" min="0" step="0.001" value="${ing?.unitCost||''}">
      </div>
      <button class="btn btn-danger btn-sm item-row-remove" title="Remover"><i class="fa-solid fa-xmark"></i></button>`;

    list.appendChild(row);

    // Bind events
    row.querySelector('.ing-name')?.addEventListener('input', e => { _ingredients[idx].name     = e.target.value; });
    row.querySelector('.ing-qty')?.addEventListener('input',  e => { _ingredients[idx].quantity = e.target.value; calcLive(); });
    row.querySelector('.ing-unit')?.addEventListener('change',e => { _ingredients[idx].unit     = e.target.value; });
    row.querySelector('.ing-cost')?.addEventListener('input', e => { _ingredients[idx].unitCost = e.target.value; calcLive(); });
    row.querySelector('.item-row-remove')?.addEventListener('click', () => {
      _ingredients.splice(idx, 1);
      row.remove();
      // Re-index
      document.querySelectorAll('#ingredient-list .item-row').forEach((r2, i) => r2.dataset.idx = i);
      calcLive();
    });
  }

  function getLiveResult() {
    const yieldAmt   = parseFloat(document.getElementById('rc-yield')?.value)     || 1;
    const wastePct   = parseFloat(document.getElementById('rc-waste')?.value)     || 0;
    const packaging  = parseFloat(document.getElementById('rc-packaging')?.value) || 0;
    const labor      = parseFloat(document.getElementById('rc-labor')?.value)     || 0;
    const taxRate    = parseFloat(document.getElementById('rc-tax')?.value)       || Calc().getTaxRate(_settings);
    const fixed      = parseFloat(document.getElementById('rc-fixed')?.value)     || 0;
    const variable   = parseFloat(document.getElementById('rc-var')?.value)       || 0;
    const margin     = parseFloat(document.getElementById('rc-margin')?.value)    || 0;

    const fakeRecipe = { ingredients: _ingredients, yield: yieldAmt, wastePct, packagingCost: packaging, laborCost: labor, taxRate, fixedExpensesRate: fixed, variableExpensesRate: variable, desiredMargin: margin };
    return Calc().calcRecipe(fakeRecipe, { ..._settings, taxes: { ..._settings.taxes }, taxRegime: _settings.taxRegime });
  }

  function calcLive() {
    const r = getLiveResult();
    const F = Fmt();

    // Ingredient tab
    const ingrTot = document.getElementById('rc-ingr-total');
    const afterW  = document.getElementById('rc-after-waste');
    const perP    = document.getElementById('rc-per-portion');
    if (ingrTot) ingrTot.textContent = F.currency(r.ingredientsCost);
    if (afterW)  afterW.textContent  = F.currency(r.wasteAdjustedCost);
    if (perP)    perP.textContent    = F.currency(r.costPerPortion);

    // Costs tab
    const setT = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setT('rcr-total',     F.currency(r.totalRecipeCost));
    setT('rcr-portion',   F.currency(r.costPerPortion));
    setT('rcr-price',     F.currency(r.suggestedPrice));
    setT('rcr-markup',    (r.markup||0).toFixed(2) + 'x');
    setT('rcr-gross',     F.currency(r.grossProfit));
    setT('rcr-gross-pct', F.percent(r.grossMargin));
    setT('rcr-net',       F.currency(r.netProfit));
    setT('rcr-net-pct',   F.percent(r.netMargin));
    setT('rcr-total-rev', F.currency(r.suggestedPriceTotal));
    setT('rcr-min',       F.currency(r.minPrice));

    const netEl = document.getElementById('rcr-net');
    if (netEl) netEl.className = 'result-value ' + (r.netProfit >= 0 ? 'success' : 'danger');
    const pctEl = document.getElementById('rcr-net-pct');
    if (pctEl) pctEl.className = 'result-value ' + F.marginClass(r.netMargin);
  }

  function save() {
    const name       = document.getElementById('rc-name')?.value?.trim();
    const cat        = document.getElementById('rc-cat')?.value;
    const yieldAmt   = parseFloat(document.getElementById('rc-yield')?.value)     || 1;
    const yieldUnit  = document.getElementById('rc-yield-unit')?.value;
    const wastePct   = parseFloat(document.getElementById('rc-waste')?.value)     || 0;
    const packaging  = parseFloat(document.getElementById('rc-packaging')?.value) || 0;
    const labor      = parseFloat(document.getElementById('rc-labor')?.value)     || 0;
    const taxRate    = parseFloat(document.getElementById('rc-tax')?.value);
    const fixed      = parseFloat(document.getElementById('rc-fixed')?.value);
    const variable   = parseFloat(document.getElementById('rc-var')?.value);
    const margin     = parseFloat(document.getElementById('rc-margin')?.value) || 0;

    if (!name) { UI().toast('Informe o nome da receita.', 'error'); return; }
    if (!_ingredients.length) { UI().toast('Adicione ao menos um ingrediente.', 'error'); return; }

    // Sync ingredient values from DOM
    document.querySelectorAll('#ingredient-list .item-row').forEach(row => {
      const i = parseInt(row.dataset.idx);
      if (!isNaN(i) && _ingredients[i]) {
        _ingredients[i].name     = row.querySelector('.ing-name')?.value || '';
        _ingredients[i].quantity = parseFloat(row.querySelector('.ing-qty')?.value) || 0;
        _ingredients[i].unit     = row.querySelector('.ing-unit')?.value || 'g';
        _ingredients[i].unitCost = parseFloat(row.querySelector('.ing-cost')?.value) || 0;
      }
    });

    const item = {
      id:                  _editingId || S().generateId(),
      name, category: cat, yield: yieldAmt, yieldUnit, wastePct,
      ingredients:         _ingredients.filter(i => i.name || i.quantity),
      packagingCost:       packaging,
      laborCost:           labor,
      taxRate:             isNaN(taxRate) ? Calc().getTaxRate(_settings) : taxRate,
      fixedExpensesRate:   isNaN(fixed)   ? (_settings.fixedExpensesRate||10) : fixed,
      variableExpensesRate:isNaN(variable)? (_settings.variableExpensesRate||5) : variable,
      desiredMargin:       margin
    };

    S().save(_userId, 'recipes', item);
    load();
    const modal = document.getElementById('rec-modal');
    modal.classList.remove('show');
    setTimeout(() => modal.remove(), 200);
    renderTable(document.getElementById('rec-search')?.value || '', document.getElementById('rec-cat-filter')?.value || '');
    UI().toast(_editingId ? 'Receita atualizada!' : 'Receita cadastrada!', 'success');
    _editingId = null;
    _ingredients = [];
    PC.Dashboard.updateBadges?.();
  }

  function openEdit(id) { openModal(id); }
  function openDetail(id) {
    const item = S().getById(_userId, 'recipes', id);
    if (!item) return;
    const r = Calc().calcRecipe(item, _settings);
    Exp().itemToPDF(item, { ...r, cost: r.costPerPortion }, 'recipes', _settings, _settings.businessName);
  }
  function remove(id) {
    if (!confirm('Excluir esta receita?')) return;
    S().remove(_userId, 'recipes', id);
    load();
    renderTable(document.getElementById('rec-search')?.value || '', document.getElementById('rec-cat-filter')?.value || '');
    UI().toast('Receita excluída.', 'success');
    PC.Dashboard.updateBadges?.();
  }

  function getItems()    { return _items; }
  function getSettings() { return _settings; }

  return { init, render, refresh, openEdit, openDetail, remove, getItems, getSettings };

})();
