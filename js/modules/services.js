/* =====================================================
   PREÇO CERTO — Services Module
   ===================================================== */
window.PC = window.PC || {};

window.PC.Services = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;
  const Exp  = () => window.PC.Export;

  let _userId   = null;
  let _settings = {};
  let _items    = [];
  let _editingId= null;

  function init(userId, settings) { _userId = userId; _settings = settings; }
  function load() { _items = S().getAll(_userId, 'services'); }
  function refresh(settings) { _settings = settings; }

  /* ─── Render ─── */
  function render(container) {
    load();

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-screwdriver-wrench" style="color:var(--accent-light)"></i> Serviços</h2>
            <p>Precifique serviços por hora, projeto ou outra unidade</p>
          </div>
          <div class="page-actions">
            <div class="export-bar">
              <button class="btn btn-ghost btn-sm" id="svc-print"><i class="fa-solid fa-print"></i> Imprimir</button>
              <button class="btn btn-ghost btn-sm" id="svc-excel"><i class="fa-solid fa-file-excel"></i> Excel</button>
              <button class="btn btn-ghost btn-sm" id="svc-pdf"><i class="fa-solid fa-file-pdf"></i> PDF</button>
            </div>
            <button class="btn btn-primary" id="svc-add-btn"><i class="fa-solid fa-plus"></i> Novo Serviço</button>
          </div>
        </div>

        <div class="search-bar">
          <div class="search-input-wrap">
            <i class="fa-solid fa-search"></i>
            <input type="text" id="svc-search" placeholder="Buscar serviço…">
          </div>
          <select class="filter-select" id="svc-cat-filter">
            <option value="">Todas as categorias</option>
            ${(_settings.categories?.services || []).map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>

        <div class="card">
          <div class="table-wrap">
            <table id="svc-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Categoria</th>
                  <th>Unidade</th>
                  <th>Custo Total</th>
                  <th>Preço Sugerido</th>
                  <th>Markup</th>
                  <th>Mg. Bruta</th>
                  <th>Mg. Líquida</th>
                  <th>Lucro Líq.</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="svc-tbody"></tbody>
            </table>
          </div>
        </div>

        <div id="svc-empty" class="empty-state hidden">
          <div class="empty-icon"><i class="fa-solid fa-screwdriver-wrench"></i></div>
          <h3>Nenhum serviço cadastrado</h3>
          <p>Adicione seu primeiro serviço para começar a precificar</p>
          <button class="btn btn-primary" id="svc-add-empty"><i class="fa-solid fa-plus"></i> Adicionar Serviço</button>
        </div>
      </div>`;

    renderTable('', '');
    bindEvents();
  }

  function renderTable(filter, catFilter) {
    const tbody = document.getElementById('svc-tbody');
    const empty = document.getElementById('svc-empty');
    const card  = document.querySelector('#svc-table')?.closest('.card');
    if (!tbody) return;

    let items = _items;
    if (filter)    items = items.filter(i => i.name.toLowerCase().includes(filter.toLowerCase()) || (i.description||'').toLowerCase().includes(filter.toLowerCase()));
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
      const r   = Calc().calcService(item, _settings);
      const mCl = Fmt().marginClass(r.netMargin);
      return `
        <tr>
          <td class="text-primary">${item.name}</td>
          <td><span class="badge badge-blue">${item.category || '—'}</span></td>
          <td><span class="badge badge-gray">${item.unit || 'un'}</span></td>
          <td>${Fmt().currency(r.cost)}</td>
          <td><strong style="color:var(--accent-light)">${Fmt().currency(r.suggestedPrice)}</strong></td>
          <td>${(r.markup||0).toFixed(2)}x</td>
          <td><span class="badge ${r.grossMargin>=20?'badge-green':r.grossMargin>=10?'badge-yellow':'badge-red'}">${Fmt().percent(r.grossMargin)}</span></td>
          <td class="${mCl}">${Fmt().percent(r.netMargin)}</td>
          <td class="${mCl}">${Fmt().currency(r.netProfit)}</td>
          <td>
            <div class="td-actions">
              <button class="btn btn-ghost btn-sm" onclick="PC.Services.openDetail('${item.id}')"><i class="fa-solid fa-chart-bar"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Services.openEdit('${item.id}')"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="PC.Services.remove('${item.id}')"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  function bindEvents() {
    document.getElementById('svc-add-btn')?.addEventListener('click', () => openModal());
    document.getElementById('svc-add-empty')?.addEventListener('click', () => openModal());
    document.getElementById('svc-search')?.addEventListener('input', e => {
      renderTable(e.target.value, document.getElementById('svc-cat-filter')?.value);
    });
    document.getElementById('svc-cat-filter')?.addEventListener('change', e => {
      renderTable(document.getElementById('svc-search')?.value, e.target.value);
    });
    document.getElementById('svc-print')?.addEventListener('click', () => Exp().printTable(_items,'services',Calc(),_settings,_settings.businessName));
    document.getElementById('svc-excel')?.addEventListener('click', () => Exp().toExcel(_items,'services',Calc(),_settings,_settings.businessName));
    document.getElementById('svc-pdf')?.addEventListener('click',   () => Exp().toPDF(_items,'services',Calc(),_settings,_settings.businessName));
  }

  /* ─── Modal ─── */
  function openModal(id) {
    _editingId = id || null;
    const item   = id ? S().getById(_userId, 'services', id) : null;
    const cats   = _settings.categories?.services || [];
    const taxRate= Calc().getTaxRate(_settings);

    const html = `
      <div class="modal-overlay" id="svc-modal">
        <div class="modal modal-lg">
          <div class="modal-header">
            <div class="modal-title"><i class="fa-solid fa-screwdriver-wrench"></i> ${id ? 'Editar' : 'Novo'} Serviço</div>
            <button class="modal-close" id="svc-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group col-span-2">
                <label>Nome do Serviço *</label>
                <input type="text" class="form-control" id="s-name" placeholder="Ex: Consultoria por hora" value="${item?.name||''}">
              </div>
              <div class="form-group">
                <label>Categoria</label>
                <select class="form-control" id="s-cat">
                  <option value="">Selecione…</option>
                  ${cats.map(c => `<option value="${c}" ${item?.category===c?'selected':''}>${c}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>Unidade de Cobrança</label>
                <select class="form-control" id="s-unit">
                  ${['hora','projeto','m²','km','diária','mensal','visita','un'].map(u => `<option value="${u}" ${item?.unit===u?'selected':''}>${u}</option>`).join('')}
                </select>
              </div>
              <div class="form-group col-span-2">
                <label>Descrição</label>
                <input type="text" class="form-control" id="s-desc" placeholder="Descreva o serviço…" value="${item?.description||''}">
              </div>
            </div>

            <div class="divider"></div>

            <div class="form-grid">
              <div class="form-group">
                <label>Custo de Mão de Obra (R$) *</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control" id="s-labor" placeholder="0,00" min="0" step="0.01" value="${item?.laborCost||''}">
                </div>
              </div>
              <div class="form-group">
                <label>Custo de Materiais (R$)</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control" id="s-materials" placeholder="0,00" min="0" step="0.01" value="${item?.materialsCost||''}">
                </div>
              </div>
              <div class="form-group">
                <label>Horas estimadas</label>
                <input type="number" class="form-control" id="s-hours" placeholder="1" min="0.1" step="0.1" value="${item?.hours||1}">
              </div>
              <div class="form-group">
                <label>Impostos (%) <small style="color:var(--text-muted)">— ${taxRate.toFixed(1)}%</small></label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="s-tax" placeholder="${taxRate}" min="0" max="100" step="0.1" value="${item?.taxRate ?? taxRate}">
                </div>
              </div>
              <div class="form-group">
                <label>Despesas Fixas (%)</label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="s-fixed" min="0" max="100" step="0.1" value="${item?.fixedExpensesRate ?? _settings.fixedExpensesRate ?? 10}">
                </div>
              </div>
              <div class="form-group">
                <label>Despesas Variáveis (%)</label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="s-var" min="0" max="100" step="0.1" value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 5}">
                </div>
              </div>
              <div class="form-group">
                <label>Margem de Lucro Desejada (%)</label>
                <div class="input-icon-wrap">
                  <span class="icon">%</span>
                  <input type="number" class="form-control" id="s-margin" min="0" max="99" step="0.1" value="${item?.desiredMargin||20}">
                </div>
              </div>
            </div>

            <div class="results-panel">
              <h4><i class="fa-solid fa-calculator"></i> Resultado do Cálculo</h4>
              <div class="results-grid">
                <div class="result-item"><div class="result-label">Custo Total</div><div class="result-value" id="sr-cost">—</div></div>
                <div class="result-item"><div class="result-label">Preço Sugerido</div><div class="result-value highlight" id="sr-price">—</div></div>
                <div class="result-item"><div class="result-label">Markup</div><div class="result-value" id="sr-markup">—</div></div>
                <div class="result-item"><div class="result-label">Valor/Hora</div><div class="result-value" id="sr-hourly">—</div></div>
                <div class="result-item"><div class="result-label">Lucro Bruto</div><div class="result-value" id="sr-gross">—</div></div>
                <div class="result-item"><div class="result-label">Mg. Bruta</div><div class="result-value" id="sr-gross-pct">—</div></div>
                <div class="result-item"><div class="result-label">Impostos</div><div class="result-value" id="sr-taxes">—</div></div>
                <div class="result-item"><div class="result-label">Lucro Líquido</div><div class="result-value success" id="sr-net">—</div></div>
                <div class="result-item"><div class="result-label">Mg. Líquida</div><div class="result-value" id="sr-net-pct">—</div></div>
                <div class="result-item"><div class="result-label">Preço Mínimo</div><div class="result-value" id="sr-min">—</div></div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="svc-cancel">Cancelar</button>
            <button class="btn btn-ghost btn-sm" id="svc-pdf-item" style="margin-right:auto"><i class="fa-solid fa-file-pdf"></i> PDF</button>
            <button class="btn btn-primary" id="svc-save"><i class="fa-solid fa-check"></i> Salvar</button>
          </div>
        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', html);
    setTimeout(() => document.getElementById('svc-modal').classList.add('show'), 10);

    const close = () => {
      const m = document.getElementById('svc-modal');
      m.classList.remove('show');
      setTimeout(() => m.remove(), 200);
    };

    document.getElementById('svc-modal-close')?.addEventListener('click', close);
    document.getElementById('svc-cancel')?.addEventListener('click', close);
    document.getElementById('svc-modal')?.addEventListener('click', e => { if (e.target.id === 'svc-modal') close(); });

    ['s-labor','s-materials','s-hours','s-tax','s-fixed','s-var','s-margin'].forEach(id =>
      document.getElementById(id)?.addEventListener('input', calcLive));
    calcLive();

    document.getElementById('svc-save')?.addEventListener('click', save);
    document.getElementById('svc-pdf-item')?.addEventListener('click', () => {
      const r = getLiveResult();
      if (r?.suggestedPrice > 0) {
        const fakeItem = { name: document.getElementById('s-name')?.value || 'Serviço' };
        Exp().itemToPDF(fakeItem, r, 'services', _settings, _settings.businessName);
      }
    });
  }

  function getLiveResult() {
    const labor    = parseFloat(document.getElementById('s-labor')?.value)    || 0;
    const mats     = parseFloat(document.getElementById('s-materials')?.value)|| 0;
    const hours    = parseFloat(document.getElementById('s-hours')?.value)    || 1;
    const taxRate  = parseFloat(document.getElementById('s-tax')?.value)      || Calc().getTaxRate(_settings);
    const fixed    = parseFloat(document.getElementById('s-fixed')?.value)    || 0;
    const variable = parseFloat(document.getElementById('s-var')?.value)      || 0;
    const margin   = parseFloat(document.getElementById('s-margin')?.value)   || 0;
    const cost     = labor + mats;
    if (!cost) return null;
    const r = Calc().price(cost, taxRate, fixed, variable, margin);
    r.cost         = cost;
    r.laborCost    = labor;
    r.materialsCost= mats;
    r.taxRate      = taxRate;
    r.minPrice     = Calc().minimumPrice(cost, taxRate, fixed, variable);
    r.hourlyRate   = hours > 0 ? r.suggestedPrice / hours : r.suggestedPrice;
    return r;
  }

  function calcLive() {
    const r = getLiveResult();
    if (!r || !r.suggestedPrice) return;
    const F = Fmt();
    document.getElementById('sr-cost').textContent      = F.currency(r.cost);
    document.getElementById('sr-price').textContent     = F.currency(r.suggestedPrice);
    document.getElementById('sr-markup').textContent    = (r.markup||0).toFixed(2) + 'x';
    document.getElementById('sr-hourly').textContent    = F.currency(r.hourlyRate);
    document.getElementById('sr-gross').textContent     = F.currency(r.grossProfit);
    document.getElementById('sr-gross-pct').textContent = F.percent(r.grossMargin);
    document.getElementById('sr-taxes').textContent     = F.currency(r.taxes);
    document.getElementById('sr-net').textContent       = F.currency(r.netProfit);
    document.getElementById('sr-net-pct').textContent   = F.percent(r.netMargin);
    document.getElementById('sr-min').textContent       = F.currency(r.minPrice);
    const netEl = document.getElementById('sr-net');
    if (netEl) netEl.className = 'result-value ' + (r.netProfit >= 0 ? 'success' : 'danger');
    const pctEl = document.getElementById('sr-net-pct');
    if (pctEl) pctEl.className = 'result-value ' + F.marginClass(r.netMargin);
  }

  function save() {
    const name     = document.getElementById('s-name')?.value?.trim();
    const labor    = parseFloat(document.getElementById('s-labor')?.value)    || 0;
    const mats     = parseFloat(document.getElementById('s-materials')?.value)|| 0;
    const hours    = parseFloat(document.getElementById('s-hours')?.value)    || 1;
    const taxRate  = parseFloat(document.getElementById('s-tax')?.value);
    const fixed    = parseFloat(document.getElementById('s-fixed')?.value);
    const variable = parseFloat(document.getElementById('s-var')?.value);
    const margin   = parseFloat(document.getElementById('s-margin')?.value) || 0;
    const cat      = document.getElementById('s-cat')?.value;
    const unit     = document.getElementById('s-unit')?.value;
    const desc     = document.getElementById('s-desc')?.value?.trim();

    if (!name)              { UI().toast('Informe o nome do serviço.', 'error'); return; }
    if (!labor && !mats)    { UI().toast('Informe ao menos o custo de mão de obra ou materiais.', 'error'); return; }

    const item = {
      id:                  _editingId || S().generateId(),
      name, category: cat, unit, description: desc,
      laborCost:           labor,
      materialsCost:       mats,
      hours,
      taxRate:             isNaN(taxRate) ? Calc().getTaxRate(_settings) : taxRate,
      fixedExpensesRate:   isNaN(fixed)   ? (_settings.fixedExpensesRate||10) : fixed,
      variableExpensesRate:isNaN(variable)? (_settings.variableExpensesRate||5) : variable,
      desiredMargin:       margin
    };

    S().save(_userId, 'services', item);
    load();
    const modal = document.getElementById('svc-modal');
    modal.classList.remove('show');
    setTimeout(() => modal.remove(), 200);
    renderTable(
      document.getElementById('svc-search')?.value || '',
      document.getElementById('svc-cat-filter')?.value || ''
    );
    UI().toast(_editingId ? 'Serviço atualizado!' : 'Serviço cadastrado!', 'success');
    _editingId = null;
    PC.Dashboard.updateBadges?.();
  }

  function openEdit(id) { openModal(id); }
  function openDetail(id) {
    const item = S().getById(_userId, 'services', id);
    if (!item) return;
    const r = Calc().calcService(item, _settings);
    Exp().itemToPDF(item, r, 'services', _settings, _settings.businessName);
  }
  function remove(id) {
    if (!confirm('Excluir este serviço?')) return;
    S().remove(_userId, 'services', id);
    load();
    renderTable(
      document.getElementById('svc-search')?.value || '',
      document.getElementById('svc-cat-filter')?.value || ''
    );
    UI().toast('Serviço excluído.', 'success');
    PC.Dashboard.updateBadges?.();
  }

  function getItems()    { return _items; }
  function getSettings() { return _settings; }

  return { init, render, refresh, openEdit, openDetail, remove, getItems, getSettings };

})();
