/* =====================================================
   PREÇO CERTO — Fichas Técnicas Module (with Nominal Gastos)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Fichas = (function () {

  const S = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt = () => window.PC.Fmt;
  const UI = () => window.PC.UI;
  const Exp = () => window.PC.Export;

  let _userId = null;
  let _settings = {};
  let _items = [];
  let _editingId = null;
  let _components = [];
  let _currentFichaBreakdownHtml = '';

  function init(userId, settings) { _userId = userId; _settings = settings || {}; }
  function load() { _items = S().getAll(_userId, 'fichas'); }
  function refresh(settings) { _settings = settings || {}; }

  /* ─── Render ─── */
  function render(container) {
    load();

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-clipboard-list" style="color:var(--accent-light)"></i> Fichas Técnicas</h2>
            <p>Precifique peças e produções industriais ou artesanais calculando insumos, mão de obra, energia e frete</p>
          </div>
          <div class="page-actions">
            <div class="export-bar">
              <button class="btn btn-ghost btn-sm" id="ft-print"><i class="fa-solid fa-print"></i> Imprimir</button>
              <button class="btn btn-ghost btn-sm" id="ft-excel"><i class="fa-solid fa-file-excel"></i> Excel</button>
              <button class="btn btn-ghost btn-sm" id="ft-pdf"><i class="fa-solid fa-file-pdf"></i> PDF</button>
            </div>
            <button class="btn btn-primary" id="ft-add-btn"><i class="fa-solid fa-plus"></i> Nova Ficha Técnica</button>
          </div>
        </div>

        <div class="search-bar">
          <div class="search-input-wrap">
            <i class="fa-solid fa-search"></i>
            <input type="text" id="ft-search" placeholder="Buscar ficha técnica…">
          </div>
          <select class="filter-select" id="ft-cat-filter">
            <option value="">Todas as categorias</option>
            ${(_settings.categories?.fichas || []).map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>

        <div class="card">
          <div class="table-wrap">
            <table id="ft-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Ref.</th>
                  <th>Lote</th>
                  <th>Custo/Un.</th>
                  <th>Preço/Un.</th>
                  <th>Receita Lote</th>
                  <th>Markup</th>
                  <th>Mg. Líquida</th>
                  <th>Lucro Lote (R$)</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="ft-tbody"></tbody>
            </table>
          </div>
        </div>

        <div id="ft-empty" class="empty-state hidden">
          <div class="empty-icon"><i class="fa-solid fa-clipboard-list"></i></div>
          <h3>Nenhuma ficha técnica cadastrada</h3>
          <p>Crie sua primeira ficha técnica para detalhar custos de fabricação, montagem ou confecção</p>
          <button class="btn btn-primary" id="ft-add-empty"><i class="fa-solid fa-plus"></i> Adicionar Ficha</button>
        </div>
      </div>`;

    renderTable('');
    bindEvents();
  }

  function renderTable(filter, catFilter) {
    const tbody = document.getElementById('ft-tbody');
    const empty = document.getElementById('ft-empty');
    const card = document.querySelector('.card');
    if (!tbody) return;

    let items = _items;
    if (filter) items = items.filter(i => i.name.toLowerCase().includes(filter.toLowerCase()));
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
      const r = Calc().calcFicha(item, _settings);
      const mCl = Fmt().marginClass(r.netMargin);
      const totalNet = (r.netProfit || 0) * (parseFloat(item.quantity) || 1);
      return `
        <tr>
          <td class="text-primary"><strong>${item.name}</strong></td>
          <td><span class="badge badge-gray">${item.reference || '—'}</span></td>
          <td>${item.quantity || 1} ${item.unit || 'un'}</td>
          <td>${Fmt().currency(r.unitCost)}</td>
          <td><strong style="color:var(--accent-light);font-size:1.05rem">${Fmt().currency(r.suggestedPrice)}</strong></td>
          <td>${Fmt().currency(r.suggestedPriceTotal)}</td>
          <td>${(r.markup || 0).toFixed(2)}x</td>
          <td class="${mCl}"><strong>${Fmt().percent(r.netMargin)}</strong></td>
          <td class="${mCl}"><strong>${Fmt().currency(totalNet)}</strong></td>
          <td>
            <div class="td-actions">
              <button class="btn btn-ghost btn-sm" onclick="PC.Fichas.openDetail('${item.id}')" title="Ver Raio-X e PDF"><i class="fa-solid fa-chart-bar"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Fichas.openEdit('${item.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="PC.Fichas.remove('${item.id}')" title="Excluir"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  function bindEvents() {
    document.getElementById('ft-add-btn')?.addEventListener('click', () => openModal());
    document.getElementById('ft-add-empty')?.addEventListener('click', () => openModal());
    document.getElementById('ft-search')?.addEventListener('input', e => {
      renderTable(e.target.value, document.getElementById('ft-cat-filter')?.value);
    });
    document.getElementById('ft-cat-filter')?.addEventListener('change', e => {
      renderTable(document.getElementById('ft-search')?.value, e.target.value);
    });
    document.getElementById('ft-print')?.addEventListener('click', () => Exp().printTable(_items, 'fichas', Calc(), _settings, _settings.businessName));
    document.getElementById('ft-excel')?.addEventListener('click', () => Exp().toExcel(_items, 'fichas', Calc(), _settings, _settings.businessName));
    document.getElementById('ft-pdf')?.addEventListener('click', () => Exp().toPDF(_items, 'fichas', Calc(), _settings, _settings.businessName));
  }

  /* ─── Modal ─── */
  function openModal(id) {
    _editingId = id || null;
    const item = id ? S().getById(_userId, 'fichas', id) : null;
    const cats = _settings.categories?.fichas || [];
    const taxRate = Calc().getTaxRate(_settings);

    _components = item?.components ? JSON.parse(JSON.stringify(item.components)) : [];

    const html = `
      <div class="modal-overlay" id="ft-modal">
        <div class="modal modal-xl">
          <div class="modal-header">
            <div class="modal-title"><i class="fa-solid fa-clipboard-list"></i> ${id ? 'Editar' : 'Nova'} Ficha Técnica</div>
            <button class="modal-close" id="ft-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">
            <div class="tabs">
              <button class="tab-btn active" data-tab="ft-tab-info">1. Identificação & Lote</button>
              <button class="tab-btn" data-tab="ft-tab-components">2. Componentes / Insumos</button>
              <button class="tab-btn" data-tab="ft-tab-pricing">3. Custos Operacionais & Precificação</button>
            </div>

            <!-- Tab: Identificação -->
            <div class="tab-panel active" id="ft-tab-info">
              <div class="form-grid">
                <div class="form-group col-span-2">
                  <label>Nome do Produto / Peça *</label>
                  <input type="text" class="form-control" id="ft-name" placeholder="Ex: Cinto de Couro Artesanal, Luminária Rústica..." value="${item?.name || ''}">
                </div>
                <div class="form-group">
                  <label>Referência / Código</label>
                  <input type="text" class="form-control" id="ft-ref" placeholder="Ex: FT-001" value="${item?.reference || ''}">
                </div>
                <div class="form-group">
                  <label>Categoria</label>
                  <select class="form-control" id="ft-cat">
                    <option value="">Selecione…</option>
                    ${cats.map(c => `<option value="${c}" ${item?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label>Quantidade Produzida por Lote</label>
                  <input type="number" class="form-control" id="ft-qty" placeholder="1" min="1" step="1" value="${item?.quantity || 1}">
                </div>
                <div class="form-group">
                  <label>Unidade</label>
                  <select class="form-control" id="ft-unit">
                    ${['un', 'kg', 'g', 'L', 'm', 'm²', 'cx', 'par', 'jogo'].map(u => `<option value="${u}" ${(item?.unit || 'un') === u ? 'selected' : ''}>${u}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group col-span-2">
                  <label>Descrição / Observações Técnicas</label>
                  <input type="text" class="form-control" id="ft-desc" placeholder="Detalhes de acabamento ou fabricação..." value="${item?.description || ''}">
                </div>
              </div>
            </div>

            <!-- Tab: Componentes -->
            <div class="tab-panel" id="ft-tab-components">
              <div id="component-list" class="item-list"></div>
              <button class="add-item-btn" id="ft-add-component">
                <i class="fa-solid fa-plus"></i> Adicionar Componente / Insumo
              </button>
              <div class="mt-16">
                <div class="results-panel">
                  <h4><i class="fa-solid fa-list"></i> Resumo dos Componentes</h4>
                  <div class="results-grid">
                    <div class="result-item"><div class="result-label">Custo Total Componentes</div><div class="result-value" id="ft-comp-total">R$ 0,00</div></div>
                    <div class="result-item"><div class="result-label">Após Desperdício</div><div class="result-value" id="ft-after-waste">R$ 0,00</div></div>
                    <div class="result-item"><div class="result-label">Após Overhead (CIF)</div><div class="result-value" id="ft-with-overhead">R$ 0,00</div></div>
                    <div class="result-item"><div class="result-label">Custo/Unidade Base</div><div class="result-value highlight" id="ft-unit-cost">—</div></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Tab: Custos & Precificação -->
            <div class="tab-panel" id="ft-tab-pricing">
              
              <!-- Custos Nominais de Produção -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-industry"></i> Custos Operacionais da Fabricação (Mão de Obra, Energia, Frete)
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Mão de Obra por Unidade (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-user-group"></i></span>
                      <input type="number" class="form-control" id="ft-labor" placeholder="0,00" min="0" step="0.01" value="${item?.laborPerUnit || ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Valor pago a artesãos ou operários por peça</small>
                  </div>

                  <div class="form-group">
                    <label>Energia / Maquinário Rateado (R$ por Lote)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-bolt"></i></span>
                      <input type="number" class="form-control" id="ft-energy" placeholder="0,00" min="0" step="0.01" value="${item?.energyCost || ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Consumo elétrico de serras, fornos, costura</small>
                  </div>

                  <div class="form-group">
                    <label>Embalagem / Caixas por Lote (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-box-open"></i></span>
                      <input type="number" class="form-control" id="ft-packaging" placeholder="0,00" min="0" step="0.01" value="${item?.packagingCost || ''}">
                    </div>
                  </div>

                  <div class="form-group">
                    <label>Frete / Deslocamento de Materiais (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-truck"></i></span>
                      <input type="number" class="form-control" id="ft-freight" placeholder="0,00" min="0" step="0.01" value="${item?.freightCost || ''}">
                    </div>
                  </div>

                  <div class="form-group">
                    <label>Perda / Desperdício (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="ft-waste" placeholder="0" min="0" max="100" step="0.1" value="${item?.wastePct || 0}">
                    </div>
                  </div>

                  <div class="form-group">
                    <label>Overhead / CIF Indireto (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="ft-overhead" placeholder="0" min="0" max="200" step="0.1" value="${item?.overheadPct || 0}">
                    </div>
                  </div>
                </div>
              </div>

              <!-- Deduções e Lucro -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-coins"></i> Deduções & Lucro Desejado
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Impostos (%) <small style="color:var(--text-muted)">— ${taxRate.toFixed(1)}%</small></label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="ft-tax" min="0" max="100" step="0.1" value="${item?.taxRate ?? taxRate}">
                    </div>
                  </div>

                  <div class="form-group">
                    <label>Despesas Fixas Rateadas (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="ft-fixed" min="0" max="100" step="0.1" value="${item?.fixedExpensesRate ?? _settings.fixedExpensesRate ?? 10}">
                    </div>
                  </div>

                  <div class="form-group">
                    <label>Despesas Variáveis / Cartão (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="ft-var" min="0" max="100" step="0.1" value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 3.5}">
                    </div>
                  </div>

                  <div class="form-group">
                    <label>Margem de Lucro Desejada (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="ft-margin" min="0" max="99" step="0.5" value="${item?.desiredMargin || 25}">
                    </div>
                  </div>
                </div>
              </div>

              <!-- Raio-X da Ficha -->
              <div class="price-breakdown-card">
                <div class="price-hero-header">
                  <div>
                    <div class="price-hero-tag">Preço Sugerido por Unidade</div>
                    <div class="price-hero-value" id="ftr-price">R$ 0,00</div>
                    <div style="font-size:0.85rem;color:var(--text-muted)" id="ftr-unit-label">Custo Unitário: R$ 0,00</div>
                  </div>
                  <div style="text-align:right">
                    <div class="price-hero-tag">Lucro Líquido no Lote Todo</div>
                    <div style="font-size:1.4rem;font-weight:800;color:var(--success)" id="ftr-net-batch">R$ 0,00</div>
                    <span class="badge badge-green" id="ftr-net-pct">0,0% margem</span>
                  </div>
                </div>

                <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                  <span style="font-size:0.8rem;color:var(--text-muted)" id="ft-didactic-brief">Preencha os componentes e custos para ver a precificação da unidade.</span>
                  <button type="button" class="help-chip" id="ft-didactic-btn" onclick="PC.Fichas.showBreakdownHelp()" style="display:none">
                    <i class="fa-solid fa-lightbulb"></i> Explicação desta Ficha Técnica
                  </button>
                </div>

                <div class="divider" style="margin:14px 0"></div>

                <div class="d-flex justify-between" style="font-size:0.8rem;color:var(--text-secondary);flex-wrap:wrap;gap:8px">
                  <span>Custo Total do Lote: <strong style="color:var(--text-primary)" id="ftr-batch">R$ 0,00</strong></span>
                  <span>Receita Total do Lote: <strong style="color:var(--accent-light)" id="ftr-total-rev">R$ 0,00</strong></span>
                  <span>Markup: <strong style="color:var(--text-primary)" id="ftr-markup">0.00x</strong></span>
                  <span>Preço Mínimo / Un.: <strong style="color:var(--warning)" id="ftr-min">R$ 0,00</strong></span>
                </div>
              </div>

            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="ft-cancel">Cancelar</button>
            <button class="btn btn-ghost btn-sm" id="ft-pdf-item" style="margin-right:auto"><i class="fa-solid fa-file-pdf"></i> PDF da Ficha</button>
            <button class="btn btn-primary" id="ft-save"><i class="fa-solid fa-check"></i> Salvar Ficha Técnica</button>
          </div>
        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', html);
    setTimeout(() => document.getElementById('ft-modal')?.classList.add('show'), 10);

    // Tabs
    document.querySelectorAll('#ft-modal .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#ft-modal .tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('#ft-modal .tab-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab)?.classList.add('active');
      });
    });

    const close = () => {
      const m = document.getElementById('ft-modal');
      if (m) {
        m.classList.remove('show');
        setTimeout(() => m.remove(), 200);
      }
    };

    document.getElementById('ft-modal-close')?.addEventListener('click', close);
    document.getElementById('ft-cancel')?.addEventListener('click', close);

    document.getElementById('ft-add-component')?.addEventListener('click', () => addComponentRow());
    document.getElementById('ft-save')?.addEventListener('click', save);

    const calcInputs = ['ft-qty', 'ft-waste', 'ft-overhead', 'ft-energy', 'ft-packaging', 'ft-labor', 'ft-freight', 'ft-tax', 'ft-fixed', 'ft-var', 'ft-margin'];
    calcInputs.forEach(id => document.getElementById(id)?.addEventListener('input', calcLive));

    renderComponents();
    calcLive();

    document.getElementById('ft-pdf-item')?.addEventListener('click', () => {
      const r = getLiveResult();
      if (r?.suggestedPrice > 0) {
        Exp().itemToPDF({ name: document.getElementById('ft-name')?.value || 'Ficha Técnica' }, { ...r, cost: r.unitCost }, 'fichas', _settings, _settings.businessName);
      }
    });
  }

  function renderComponents() {
    const list = document.getElementById('component-list');
    if (!list) return;
    list.innerHTML = '';
    _components.forEach((comp, idx) => addComponentRow(comp, idx));
    calcLive();
  }

  function addComponentRow(comp, idx) {
    const list = document.getElementById('component-list');
    if (!list) return;
    if (idx === undefined) {
      idx = _components.length;
      _components.push({ name: '', quantity: '', unit: 'un', unitCost: '' });
    }

    const row = document.createElement('div');
    row.className = 'item-row ingredient-row';
    row.dataset.idx = idx;
    row.innerHTML = `
      <div>
        <label>Componente / Insumo</label>
        <input type="text" class="form-control comp-name" placeholder="Ex: Couro bovino, Tecido, Madeira" value="${comp?.name || ''}">
      </div>
      <div>
        <label>Quantidade</label>
        <input type="number" class="form-control comp-qty" placeholder="1" min="0" step="0.001" value="${comp?.quantity || ''}">
      </div>
      <div>
        <label>Unidade</label>
        <select class="form-control comp-unit">
          ${['un', 'kg', 'g', 'm', 'm²', 'L', 'mL', 'cm', 'par', 'cx', 'rolo', 'chapa'].map(u => `<option value="${u}" ${(comp?.unit || 'un') === u ? 'selected' : ''}>${u}</option>`).join('')}
        </select>
      </div>
      <div>
        <label>Custo Unit. (R$)</label>
        <input type="number" class="form-control comp-cost" placeholder="0,00" min="0" step="0.001" value="${comp?.unitCost || ''}">
      </div>
      <button class="btn btn-danger btn-sm item-row-remove" title="Remover"><i class="fa-solid fa-xmark"></i></button>`;

    list.appendChild(row);

    row.querySelector('.comp-name')?.addEventListener('input', e => { _components[idx].name = e.target.value; });
    row.querySelector('.comp-qty')?.addEventListener('input', e => { _components[idx].quantity = e.target.value; calcLive(); });
    row.querySelector('.comp-unit')?.addEventListener('change', e => { _components[idx].unit = e.target.value; });
    row.querySelector('.comp-cost')?.addEventListener('input', e => { _components[idx].unitCost = e.target.value; calcLive(); });
    row.querySelector('.item-row-remove')?.addEventListener('click', () => {
      _components.splice(idx, 1);
      row.remove();
      document.querySelectorAll('#component-list .item-row').forEach((r2, i) => r2.dataset.idx = i);
      calcLive();
    });
  }

  function getLiveResult() {
    const qty = parseFloat(document.getElementById('ft-qty')?.value) || 1;
    const waste = parseFloat(document.getElementById('ft-waste')?.value) || 0;
    const overhead = parseFloat(document.getElementById('ft-overhead')?.value) || 0;
    const energy = parseFloat(document.getElementById('ft-energy')?.value) || 0;
    const packaging = parseFloat(document.getElementById('ft-packaging')?.value) || 0;
    const labor = parseFloat(document.getElementById('ft-labor')?.value) || 0;
    const freight = parseFloat(document.getElementById('ft-freight')?.value) || 0;
    const taxRate = parseFloat(document.getElementById('ft-tax')?.value) || Calc().getTaxRate(_settings);
    const fixed = parseFloat(document.getElementById('ft-fixed')?.value) || 0;
    const variable = parseFloat(document.getElementById('ft-var')?.value) || 0;
    const margin = parseFloat(document.getElementById('ft-margin')?.value) || 0;

    const fakeFicha = {
      components: _components,
      quantity: qty,
      wastePct: waste,
      overheadPct: overhead,
      energyCost: energy,
      packagingCost: packaging,
      laborPerUnit: labor,
      freightCost: freight,
      taxRate,
      fixedExpensesRate: fixed,
      variableExpensesRate: variable,
      desiredMargin: margin
    };

    return Calc().calcFicha(fakeFicha, _settings);
  }

  function calcLive() {
    const r = getLiveResult();
    const F = Fmt();
    const qty = parseFloat(document.getElementById('ft-qty')?.value) || 1;
    const unit = document.getElementById('ft-unit')?.value || 'un';

    // Components tab
    const setT = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setT('ft-comp-total', F.currency(r.componentsCost));
    setT('ft-after-waste', F.currency(r.wasteAdjusted));
    setT('ft-with-overhead', F.currency(r.withOverhead));
    setT('ft-unit-cost', F.currency(r.unitCost));

    // Hero box
    setT('ftr-price', F.currency(r.suggestedPrice));
    setT('ftr-unit-label', `Custo Unitário: ${F.currency(r.unitCost)} / ${unit}`);
    setT('ftr-batch', F.currency(r.totalBatch));
    setT('ftr-total-rev', F.currency(r.suggestedPriceTotal));
    setT('ftr-markup', (r.markup || 0).toFixed(2) + 'x');
    setT('ftr-min', F.currency(r.minPrice));

    const totalBatchNet = (r.netProfit || 0) * qty;
    setT('ftr-net-batch', F.currency(totalBatchNet));
    setT('ftr-net-pct', F.percent(r.netMargin) + ' margem');

    _currentFichaBreakdownHtml = `
      <div style="line-height:1.6;font-size:0.9rem">
        <p style="margin-bottom:12px">Lote de <strong>${qty} ${unit}</strong> com custo total de <strong>${Fmt().currency(r.totalBatch)}</strong> (${Fmt().currency(r.unitCost)} por ${unit}).</p>
        <div style="background:var(--bg-tertiary);border-radius:var(--r-md);padding:14px;border:1px solid var(--border);margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>Custo Unitário:</span><strong>${Fmt().currency(r.unitCost)}</strong></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>Preço Sugerido por ${unit}:</span><strong style="color:var(--accent-light)">${Fmt().currency(r.suggestedPrice)}</strong></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>Faturamento do Lote:</span><strong>${Fmt().currency(r.suggestedPriceTotal)}</strong></div>
          <div style="display:flex;justify-content:space-between;border-top:1px solid var(--border);padding-top:6px"><span>Lucro Limpo no Lote:</span><strong style="color:var(--success)">${Fmt().currency(totalBatchNet)} (${Fmt().percent(r.netMargin)})</strong></div>
        </div>
      </div>
    `;

    const briefEl = document.getElementById('ft-didactic-brief');
    if (briefEl) briefEl.innerHTML = `Lote de ${qty} ${unit} • Faturamento <strong>${Fmt().currency(r.suggestedPriceTotal)}</strong> • Lucro <strong>${Fmt().currency(totalBatchNet)}</strong>`;
    const btn = document.getElementById('ft-didactic-btn');
    if (btn) btn.style.display = 'inline-flex';
  }

  function save() {
    const name = document.getElementById('ft-name')?.value?.trim();
    const ref = document.getElementById('ft-ref')?.value?.trim();
    const cat = document.getElementById('ft-cat')?.value;
    const qty = parseFloat(document.getElementById('ft-qty')?.value) || 1;
    const unit = document.getElementById('ft-unit')?.value || 'un';
    const desc = document.getElementById('ft-desc')?.value?.trim();
    const waste = parseFloat(document.getElementById('ft-waste')?.value) || 0;
    const overhead = parseFloat(document.getElementById('ft-overhead')?.value) || 0;
    const energy = parseFloat(document.getElementById('ft-energy')?.value) || 0;
    const packaging = parseFloat(document.getElementById('ft-packaging')?.value) || 0;
    const labor = parseFloat(document.getElementById('ft-labor')?.value) || 0;
    const freight = parseFloat(document.getElementById('ft-freight')?.value) || 0;
    const taxRate = parseFloat(document.getElementById('ft-tax')?.value);
    const fixed = parseFloat(document.getElementById('ft-fixed')?.value);
    const variable = parseFloat(document.getElementById('ft-var')?.value);
    const margin = parseFloat(document.getElementById('ft-margin')?.value) || 0;

    if (!name) { UI().toast('Informe o nome da peça/produto.', 'error'); return; }
    if (!_components.length) { UI().toast('Adicione ao menos um componente.', 'error'); return; }

    document.querySelectorAll('#component-list .item-row').forEach(row => {
      const i = parseInt(row.dataset.idx);
      if (!isNaN(i) && _components[i]) {
        _components[i].name = row.querySelector('.comp-name')?.value || '';
        _components[i].quantity = parseFloat(row.querySelector('.comp-qty')?.value) || 0;
        _components[i].unit = row.querySelector('.comp-unit')?.value || 'un';
        _components[i].unitCost = parseFloat(row.querySelector('.comp-cost')?.value) || 0;
      }
    });

    const item = {
      id: _editingId || S().generateId(),
      name, reference: ref, category: cat, quantity: qty, unit, description: desc,
      components: _components.filter(c => c.name || c.quantity),
      wastePct: waste,
      overheadPct: overhead,
      energyCost: energy,
      packagingCost: packaging,
      laborPerUnit: labor,
      freightCost: freight,
      taxRate: isNaN(taxRate) ? Calc().getTaxRate(_settings) : taxRate,
      fixedExpensesRate: isNaN(fixed) ? (_settings.fixedExpensesRate || 10) : fixed,
      variableExpensesRate: isNaN(variable) ? (_settings.variableExpensesRate || 5) : variable,
      desiredMargin: margin
    };

    S().save(_userId, 'fichas', item);
    load();
    const modal = document.getElementById('ft-modal');
    if (modal) {
      modal.classList.remove('show');
      setTimeout(() => modal.remove(), 200);
    }
    renderTable(document.getElementById('ft-search')?.value || '', document.getElementById('ft-cat-filter')?.value || '');
    UI().toast(_editingId ? 'Ficha atualizada!' : 'Ficha cadastrada!', 'success');
    _editingId = null;
    _components = [];
    PC.Dashboard.updateBadges?.();
  }

  function openEdit(id) { openModal(id); }
  function openDetail(id) {
    const item = S().getById(_userId, 'fichas', id);
    if (!item) return;
    const r = Calc().calcFicha(item, _settings);
    Exp().itemToPDF(item, { ...r, cost: r.unitCost }, 'fichas', _settings, _settings.businessName);
  }
  function remove(id) {
    if (!confirm('Excluir esta ficha técnica?')) return;
    S().remove(_userId, 'fichas', id);
    load();
    renderTable(document.getElementById('ft-search')?.value || '', document.getElementById('ft-cat-filter')?.value || '');
    UI().toast('Ficha excluída.', 'success');
    PC.Dashboard.updateBadges?.();
  }

  function showBreakdownHelp() {
    if (!_currentFichaBreakdownHtml) return;
    UI().help('💡 Raio-X da Ficha Técnica', _currentFichaBreakdownHtml);
  }

  function getItems() { return _items; }
  function getSettings() { return _settings; }

  return { init, render, refresh, openEdit, openDetail, remove, getItems, getSettings, showBreakdownHelp };

})();
