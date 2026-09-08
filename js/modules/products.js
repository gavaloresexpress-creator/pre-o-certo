/* =====================================================
   PREÇO CERTO — Products Module
   ===================================================== */
window.PC = window.PC || {};

window.PC.Products = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;
  const Exp  = () => window.PC.Export;

  let _userId   = null;
  let _settings = {};
  let _items    = [];
  let _editingId= null;

  function init(userId, settings) {
    _userId   = userId;
    _settings = settings;
  }

  /* ─── Load ─── */
  function load() {
    _items = S().getAll(_userId, 'products');
  }

  function refresh(settings) {
    _settings = settings;
  }

  /* ─── Render ─── */
  function render(container) {
    load();
    const cats = (_settings.categories?.products || []).join(',');

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-box" style="color:var(--accent-light)"></i> Produtos</h2>
            <p>Precifique produtos para revenda ou fabricação própria</p>
          </div>
          <div class="page-actions">
            <div class="export-bar">
              <button class="btn btn-ghost btn-sm" id="prod-print"><i class="fa-solid fa-print"></i> Imprimir</button>
              <button class="btn btn-ghost btn-sm" id="prod-excel"><i class="fa-solid fa-file-excel"></i> Excel</button>
              <button class="btn btn-ghost btn-sm" id="prod-pdf"><i class="fa-solid fa-file-pdf"></i> PDF</button>
            </div>
            <button class="btn btn-primary" id="prod-add-btn"><i class="fa-solid fa-plus"></i> Novo Produto</button>
          </div>
        </div>

        <div class="search-bar">
          <div class="search-input-wrap">
            <i class="fa-solid fa-search"></i>
            <input type="text" id="prod-search" placeholder="Buscar produto…">
          </div>
          <select class="filter-select" id="prod-cat-filter">
            <option value="">Todas as categorias</option>
            ${(_settings.categories?.products || []).map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>

        <div class="card">
          <div class="table-wrap">
            <table id="prod-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Categoria</th>
                  <th>Custo</th>
                  <th>Preço Sugerido</th>
                  <th>Markup</th>
                  <th>Mg. Bruta</th>
                  <th>Mg. Líquida</th>
                  <th>Lucro Líq.</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="prod-tbody"></tbody>
            </table>
          </div>
        </div>

        <div id="prod-empty" class="empty-state hidden">
          <div class="empty-icon"><i class="fa-solid fa-box-open"></i></div>
          <h3>Nenhum produto cadastrado</h3>
          <p>Adicione seu primeiro produto para começar a precificar</p>
          <button class="btn btn-primary" id="prod-add-empty"><i class="fa-solid fa-plus"></i> Adicionar Produto</button>
        </div>
      </div>`;

    renderTable('');
    bindEvents();
  }

  function renderTable(filter, catFilter) {
    const tbody  = document.getElementById('prod-tbody');
    const empty  = document.getElementById('prod-empty');
    const table  = document.querySelector('.card');
    if (!tbody) return;

    let items = _items;
    if (filter)    items = items.filter(i => i.name.toLowerCase().includes(filter.toLowerCase()));
    if (catFilter) items = items.filter(i => i.category === catFilter);

    if (!items.length) {
      tbody.innerHTML = '';
      empty?.classList.remove('hidden');
      table?.classList.add('hidden');
      return;
    }
    empty?.classList.add('hidden');
    table?.classList.remove('hidden');

    tbody.innerHTML = items.map(item => {
      const r   = Calc().calcProduct(item, _settings);
      const mCl = Fmt().marginClass(r.netMargin);
      return `
        <tr>
          <td class="text-primary">${item.name}</td>
          <td><span class="badge badge-purple">${item.category || '—'}</span></td>
          <td>${Fmt().currency(r.cost)}</td>
          <td><strong style="color:var(--accent-light)">${Fmt().currency(r.suggestedPrice)}</strong></td>
          <td>${(r.markup||0).toFixed(2)}x</td>
          <td><span class="badge ${r.grossMargin>=20?'badge-green':r.grossMargin>=10?'badge-yellow':'badge-red'}">${Fmt().percent(r.grossMargin)}</span></td>
          <td class="${mCl}">${Fmt().percent(r.netMargin)}</td>
          <td class="${mCl}">${Fmt().currency(r.netProfit)}</td>
          <td>
            <div class="td-actions">
              <button class="btn btn-ghost btn-sm" onclick="PC.Products.openDetail('${item.id}')"><i class="fa-solid fa-chart-bar"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Products.openEdit('${item.id}')"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="PC.Products.remove('${item.id}')"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  function bindEvents() {
    document.getElementById('prod-add-btn')?.addEventListener('click', () => openModal());
    document.getElementById('prod-add-empty')?.addEventListener('click', () => openModal());
    document.getElementById('prod-search')?.addEventListener('input', e => {
      renderTable(e.target.value, document.getElementById('prod-cat-filter')?.value);
    });
    document.getElementById('prod-cat-filter')?.addEventListener('change', e => {
      renderTable(document.getElementById('prod-search')?.value, e.target.value);
    });
    document.getElementById('prod-print')?.addEventListener('click', () => {
      Exp().printTable(_items, 'products', Calc(), _settings, _settings.businessName);
    });
    document.getElementById('prod-excel')?.addEventListener('click', () => {
      Exp().toExcel(_items, 'products', Calc(), _settings, _settings.businessName);
    });
    document.getElementById('prod-pdf')?.addEventListener('click', () => {
      Exp().toPDF(_items, 'products', Calc(), _settings, _settings.businessName);
    });
  }

  /* ─── Modal ─── */
  function openModal(id) {
    _editingId = id || null;
    const item = id ? S().getById(_userId, 'products', id) : null;
    const cats = _settings.categories?.products || [];
    const taxRate = Calc().getTaxRate(_settings);

    const modalHtml = `
      <div class="modal-overlay" id="prod-modal">
        <div class="modal modal-lg">
          <div class="modal-header">
            <div class="modal-title"><i class="fa-solid fa-box"></i> ${id ? 'Editar' : 'Novo'} Produto</div>
            <button class="modal-close" id="prod-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group col-span-2">
                <label>Nome do Produto *</label>
                <input type="text" class="form-control" id="p-name" placeholder="Ex: Camiseta Básica" value="${item?.name||''}">
              </div>
              <div class="form-group">
                <label>Categoria</label>
                <select class="form-control" id="p-category">
                  <option value="">Selecione…</option>
                  ${cats.map(c => `<option value="${c}" ${item?.category===c?'selected':''}>${c}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>Unidade</label>
                <select class="form-control" id="p-unit">
                  ${['un','kg','g','L','mL','cx','pc','m','m²'].map(u => `<option value="${u}" ${item?.unit===u?'selected':''}>${u}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="divider"></div>

            <div class="form-grid">
              <div class="form-group">
                <label>Custo de Aquisição / Fabricação (R$) *</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control" id="p-cost" placeholder="0,00" min="0" step="0.01" value="${item?.acquisitionCost||''}">
                </div>
              </div>
              <div class="form-group">
                <label>Impostos (%) <small style="color:var(--text-muted)">— Regime: ${taxRate.toFixed(1)}%</small></label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="p-tax" placeholder="${taxRate}" min="0" max="100" step="0.1" value="${item?.taxRate ?? taxRate}">
                </div>
              </div>
              <div class="form-group">
                <label>Despesas Fixas Rateadas (%)</label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="p-fixed" placeholder="${_settings.fixedExpensesRate||10}" min="0" max="100" step="0.1" value="${item?.fixedExpensesRate ?? _settings.fixedExpensesRate ?? 10}">
                </div>
              </div>
              <div class="form-group">
                <label>Despesas Variáveis (%)</label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="p-var" placeholder="${_settings.variableExpensesRate||5}" min="0" max="100" step="0.1" value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 5}">
                </div>
              </div>
              <div class="form-group">
                <label>Margem de Lucro Desejada (%)</label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="p-margin" placeholder="20" min="0" max="99" step="0.1" value="${item?.desiredMargin||20}">
                </div>
              </div>
              <div class="form-group">
                <label>Desconto Máximo (%)</label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="p-discount" placeholder="0" min="0" max="100" step="0.1" value="${item?.maxDiscount||0}">
                </div>
              </div>
            </div>

            <div class="results-panel" id="prod-results">
              <h4><i class="fa-solid fa-calculator"></i> Resultado do Cálculo</h4>
              <div class="results-grid" id="prod-results-grid">
                <div class="result-item"><div class="result-label">Preço Sugerido</div><div class="result-value highlight" id="r-price">—</div></div>
                <div class="result-item"><div class="result-label">Markup</div><div class="result-value" id="r-markup">—</div></div>
                <div class="result-item"><div class="result-label">Lucro Bruto</div><div class="result-value" id="r-gross">—</div></div>
                <div class="result-item"><div class="result-label">Mg. Bruta</div><div class="result-value" id="r-gross-pct">—</div></div>
                <div class="result-item"><div class="result-label">Impostos</div><div class="result-value" id="r-taxes">—</div></div>
                <div class="result-item"><div class="result-label">Desp. Fixas</div><div class="result-value" id="r-fixed">—</div></div>
                <div class="result-item"><div class="result-label">Desp. Variáveis</div><div class="result-value" id="r-variable">—</div></div>
                <div class="result-item"><div class="result-label">Lucro Líquido</div><div class="result-value success" id="r-net">—</div></div>
                <div class="result-item"><div class="result-label">Mg. Líquida</div><div class="result-value" id="r-net-pct">—</div></div>
                <div class="result-item"><div class="result-label">Preço Mínimo</div><div class="result-value" id="r-min">—</div></div>
                <div class="result-item"><div class="result-label">Preço c/ Desconto</div><div class="result-value" id="r-disc">—</div></div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="prod-modal-cancel">Cancelar</button>
            <button class="btn btn-ghost btn-sm" id="prod-pdf-item" style="margin-right:auto"><i class="fa-solid fa-file-pdf"></i> PDF</button>
            <button class="btn btn-primary" id="prod-save"><i class="fa-solid fa-check"></i> Salvar</button>
          </div>
        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    setTimeout(() => document.getElementById('prod-modal').classList.add('show'), 10);

    const close = () => {
      const m = document.getElementById('prod-modal');
      m.classList.remove('show');
      setTimeout(() => m.remove(), 200);
    };

    document.getElementById('prod-modal-close')?.addEventListener('click', close);
    document.getElementById('prod-modal-cancel')?.addEventListener('click', close);
    document.getElementById('prod-modal')?.addEventListener('click', e => { if (e.target.id === 'prod-modal') close(); });

    // Live calculation
    const calcFields = ['p-cost','p-tax','p-fixed','p-var','p-margin','p-discount'];
    calcFields.forEach(id => document.getElementById(id)?.addEventListener('input', calcLive));
    calcLive();

    document.getElementById('prod-save')?.addEventListener('click', save);
    document.getElementById('prod-pdf-item')?.addEventListener('click', () => {
      const r = getLiveResult();
      if (r && r.suggestedPrice > 0) {
        const fakeItem = { name: document.getElementById('p-name')?.value || 'Produto' };
        Exp().itemToPDF(fakeItem, r, 'products', _settings, _settings.businessName);
      }
    });
  }

  function getLiveResult() {
    const cost     = parseFloat(document.getElementById('p-cost')?.value)    || 0;
    const taxRate  = parseFloat(document.getElementById('p-tax')?.value)     || Calc().getTaxRate(_settings);
    const fixed    = parseFloat(document.getElementById('p-fixed')?.value)   || 0;
    const variable = parseFloat(document.getElementById('p-var')?.value)     || 0;
    const margin   = parseFloat(document.getElementById('p-margin')?.value)  || 0;
    const discount = parseFloat(document.getElementById('p-discount')?.value)|| 0;
    if (!cost) return null;
    const r = Calc().price(cost, taxRate, fixed, variable, margin);
    r.taxRate      = taxRate;
    r.fixedExpRate = fixed;
    r.variableExpRate = variable;
    r.desiredMargin= margin;
    r.cost         = cost;
    r.minPrice     = Calc().minimumPrice(cost, taxRate, fixed, variable);
    r.discountedPrice = Calc().priceWithDiscount(r.suggestedPrice, discount);
    return r;
  }

  function calcLive() {
    const r = getLiveResult();
    if (!r || !r.suggestedPrice) return;
    const F = Fmt();
    document.getElementById('r-price').textContent    = F.currency(r.suggestedPrice);
    document.getElementById('r-markup').textContent   = (r.markup||0).toFixed(2) + 'x';
    document.getElementById('r-gross').textContent    = F.currency(r.grossProfit);
    document.getElementById('r-gross-pct').textContent= F.percent(r.grossMargin);
    document.getElementById('r-taxes').textContent    = F.currency(r.taxes);
    document.getElementById('r-fixed').textContent    = F.currency(r.fixedExpenses);
    document.getElementById('r-variable').textContent = F.currency(r.variableExpenses);
    document.getElementById('r-net').textContent      = F.currency(r.netProfit);
    document.getElementById('r-net-pct').textContent  = F.percent(r.netMargin);
    document.getElementById('r-min').textContent      = F.currency(r.minPrice);
    document.getElementById('r-disc').textContent     = F.currency(r.discountedPrice);

    const netEl = document.getElementById('r-net');
    netEl.className = 'result-value ' + (r.netProfit >= 0 ? 'success' : 'danger');
    const netPctEl = document.getElementById('r-net-pct');
    netPctEl.className = 'result-value ' + F.marginClass(r.netMargin);
  }

  function save() {
    const name     = document.getElementById('p-name')?.value?.trim();
    const cost     = parseFloat(document.getElementById('p-cost')?.value) || 0;
    const taxRate  = parseFloat(document.getElementById('p-tax')?.value);
    const fixed    = parseFloat(document.getElementById('p-fixed')?.value);
    const variable = parseFloat(document.getElementById('p-var')?.value);
    const margin   = parseFloat(document.getElementById('p-margin')?.value) || 0;
    const discount = parseFloat(document.getElementById('p-discount')?.value) || 0;
    const category = document.getElementById('p-category')?.value;
    const unit     = document.getElementById('p-unit')?.value;

    if (!name) { UI().toast('Informe o nome do produto.', 'error'); return; }
    if (!cost)  { UI().toast('Informe o custo do produto.', 'error'); return; }

    const item = {
      id:                  _editingId || S().generateId(),
      name, category, unit,
      acquisitionCost:     cost,
      taxRate:             isNaN(taxRate) ? Calc().getTaxRate(_settings) : taxRate,
      fixedExpensesRate:   isNaN(fixed) ? (_settings.fixedExpensesRate||10) : fixed,
      variableExpensesRate:isNaN(variable) ? (_settings.variableExpensesRate||5) : variable,
      desiredMargin:       margin,
      maxDiscount:         discount
    };

    S().save(_userId, 'products', item);
    load();

    const modal = document.getElementById('prod-modal');
    modal.classList.remove('show');
    setTimeout(() => modal.remove(), 200);

    renderTable(
      document.getElementById('prod-search')?.value || '',
      document.getElementById('prod-cat-filter')?.value || ''
    );
    UI().toast(_editingId ? 'Produto atualizado!' : 'Produto cadastrado!', 'success');
    _editingId = null;
    PC.Dashboard.updateBadges?.();
  }

  function openEdit(id) { openModal(id); }

  function openDetail(id) {
    const item = S().getById(_userId, 'products', id);
    if (!item) return;
    const r = Calc().calcProduct(item, _settings);
    Exp().itemToPDF(item, r, 'products', _settings, _settings.businessName);
  }

  function remove(id) {
    if (!confirm('Excluir este produto?')) return;
    S().remove(_userId, 'products', id);
    load();
    renderTable(
      document.getElementById('prod-search')?.value || '',
      document.getElementById('prod-cat-filter')?.value || ''
    );
    UI().toast('Produto excluído.', 'success');
    PC.Dashboard.updateBadges?.();
  }

  function getItems()    { return _items; }
  function getSettings() { return _settings; }

  return { init, render, refresh, openEdit, openDetail, remove, getItems, getSettings };

})();
