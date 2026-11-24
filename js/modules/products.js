/* =====================================================
   PREÇO CERTO — Products Module (Ultra-Intuitive & Nominal Values)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Products = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;
  const Exp  = () => window.PC.Export;

  let _userId    = null;
  let _settings  = {};
  let _items     = [];
  let _editingId = null;
  let _activeMode= 'nominal'; // 'nominal' | 'percent'
  let _currentProdBreakdownHtml = '';

  function init(userId, settings) {
    _userId   = userId;
    _settings = settings || {};
  }

  /* ─── Load ─── */
  function load() {
    _items = S().getAll(_userId, 'products');
  }

  function refresh(settings) {
    _settings = settings || {};
  }

  /* ─── Render ─── */
  function render(container) {
    load();

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-box" style="color:var(--accent-light)"></i> Produtos</h2>
            <p>Precifique produtos para revenda ou fabricação própria com valores reais em R$ ou porcentagem</p>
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
                  <th>Custo Direto</th>
                  <th>Preço Sugerido</th>
                  <th>Markup</th>
                  <th>Mg. Bruta</th>
                  <th>Mg. Líquida</th>
                  <th>Lucro Líq. (R$)</th>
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
          <td class="text-primary">
            <strong>${item.name}</strong>
            ${item.pricingMode === 'nominal' ? '<span class="badge badge-purple" style="font-size:0.65rem;margin-left:6px">R$ Nominal</span>' : ''}
          </td>
          <td><span class="badge badge-purple">${item.category || '—'}</span></td>
          <td>${Fmt().currency(r.cost)}</td>
          <td><strong style="color:var(--accent-light);font-size:1.05rem">${Fmt().currency(r.suggestedPrice)}</strong></td>
          <td>${(r.markup||0).toFixed(2)}x</td>
          <td><span class="badge ${r.grossMargin>=20?'badge-green':r.grossMargin>=10?'badge-yellow':'badge-red'}">${Fmt().percent(r.grossMargin)}</span></td>
          <td class="${mCl}"><strong>${Fmt().percent(r.netMargin)}</strong></td>
          <td class="${mCl}"><strong>${Fmt().currency(r.netProfit)}</strong></td>
          <td>
            <div class="td-actions">
              <button class="btn btn-ghost btn-sm" onclick="PC.Products.openDetail('${item.id}')" title="Ver Raio-X e PDF"><i class="fa-solid fa-chart-bar"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Products.openEdit('${item.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="PC.Products.remove('${item.id}')" title="Excluir"><i class="fa-solid fa-trash"></i></button>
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
    const expRateio = window.PC.Expenses?.getRateio ? window.PC.Expenses.getRateio() : { perUnit: 0, rate: _settings.fixedExpensesRate || 10 };

    _activeMode = item?.pricingMode || 'nominal';

    const nom = item?.nominalCosts || {};
    const defaultProfitVal = item?.desiredProfitNominal || (item?.acquisitionCost ? (item.acquisitionCost * 0.3) : 20);

    const modalHtml = `
      <div class="modal-overlay" id="prod-modal">
        <div class="modal modal-lg">
          <div class="modal-header">
            <div class="modal-title"><i class="fa-solid fa-box"></i> ${id ? 'Editar' : 'Novo'} Produto</div>
            <button class="modal-close" id="prod-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">

            <!-- Mode Switcher -->
            <div class="pricing-mode-switch">
              <button type="button" class="mode-switch-btn ${_activeMode==='nominal'?'active':''}" id="btn-mode-nominal">
                <i class="fa-solid fa-hand-holding-dollar"></i> Preencher em Valores Reais (R$)
                <span class="mode-badge">Mais Fácil</span>
              </button>
              <button type="button" class="mode-switch-btn ${_activeMode==='percent'?'active':''}" id="btn-mode-percent">
                <i class="fa-solid fa-percent"></i> Modo Porcentagem (%)
              </button>
            </div>

            <!-- Dados Básicos -->
            <div class="form-grid mb-16">
              <div class="form-group col-span-2">
                <label>Nome do Produto *</label>
                <input type="text" class="form-control" id="p-name" placeholder="Ex: Camiseta Básica, Pão Artesanal, Caneca..." value="${item?.name||''}">
              </div>
              <div class="form-group">
                <label>Categoria</label>
                <select class="form-control" id="p-category">
                  <option value="">Selecione…</option>
                  ${cats.map(c => `<option value="${c}" ${item?.category===c?'selected':''}>${c}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>Unidade de Venda</label>
                <select class="form-control" id="p-unit">
                  ${['un','kg','g','L','mL','cx','pc','m','m²'].map(u => `<option value="${u}" ${item?.unit===u?'selected':''}>${u}</option>`).join('')}
                </select>
              </div>
            </div>

            <!-- ============================================== -->
            <!-- PAINEL MODO NOMINAL (VALORES REAIS EM R$) -->
            <!-- ============================================== -->
            <div id="panel-nominal" class="${_activeMode==='nominal'?'':'hidden'}">
              
              <!-- 1. Custos Diretos do Produto -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-dolly"></i> 1. Custos Diretos por Unidade (O que você gasta para fabricar ou revender)
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Preço de Compra / Insumos Principais (R$) *</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="pn-mat" placeholder="0,00" min="0" step="0.01" value="${nom.materials ?? item?.acquisitionCost ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Valor pago pelo produto ou matéria-prima</small>
                  </div>

                  <div class="form-group">
                    <label>Deslocamento / Frete por Unidade (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-truck"></i></span>
                      <input type="number" class="form-control" id="pn-disp" placeholder="0,00" min="0" step="0.01" value="${nom.displacement ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Combustível, frete de entrega ou busca</small>
                  </div>

                  <div class="form-group">
                    <label>Funcionário / Mão de Obra por Unidade (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-user-group"></i></span>
                      <input type="number" class="form-control" id="pn-labor" placeholder="0,00" min="0" step="0.01" value="${nom.labor ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Custo de pessoal ou ajudante nesta unidade</small>
                  </div>

                  <div class="form-group">
                    <label>Alimentação da Produção / Trabalho (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-utensils"></i></span>
                      <input type="number" class="form-control" id="pn-food" placeholder="0,00" min="0" step="0.01" value="${nom.food ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Refeição ou lanche envolvido no processo</small>
                  </div>

                  <div class="form-group">
                    <label>Embalagem / Sacola / Etiqueta (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-box-open"></i></span>
                      <input type="number" class="form-control" id="pn-pack" placeholder="0,00" min="0" step="0.01" value="${nom.packaging ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Caixa, plástico, laço ou sacola de entrega</small>
                  </div>

                  <div class="form-group">
                    <label>Outros Gastos Diretos (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="pn-other" placeholder="0,00" min="0" step="0.01" value="${nom.other ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Qualquer outro custo específico deste produto</small>
                  </div>
                </div>

                <div class="subtotal-bar">
                  <span>Total de Custos Diretos deste produto:</span>
                  <strong id="pn-subtotal-direct">R$ 0,00</strong>
                </div>
              </div>

              <!-- 2. Contas Fixas & Estrutura -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-building"></i> 2. Contas Fixas (Luz, Gás, IPVA, Aluguel, Internet...)
                </div>
                <div class="form-grid">
                  <div class="form-group col-span-2">
                    <label>Como ratear suas contas fixas neste produto?</label>
                    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:4px">
                      <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;text-transform:none;cursor:pointer">
                        <input type="radio" name="pn-fixed-choice" value="auto" checked>
                        <span>Usar rateio automático das Minhas Contas (<strong>${expRateio.perUnit > 0 ? Fmt().currency(expRateio.perUnit) + '/un' : expRateio.rate.toFixed(1) + '%'}</strong>)</span>
                      </label>
                      <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;text-transform:none;cursor:pointer">
                        <input type="radio" name="pn-fixed-choice" value="custom_val" ${item?.fixedExpenseNominal > 0 ? 'checked' : ''}>
                        <span>Digitar valor em R$ para este produto</span>
                      </label>
                      <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;text-transform:none;cursor:pointer">
                        <input type="radio" name="pn-fixed-choice" value="custom_pct">
                        <span>Digitar taxa em %</span>
                      </label>
                    </div>
                  </div>

                  <div class="form-group" id="pn-fixed-val-wrap" style="display:${item?.fixedExpenseNominal > 0 ? 'block' : 'none'}">
                    <label>Valor das Contas Fixas por Unidade (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="pn-fixed-val" placeholder="0,00" min="0" step="0.01" value="${item?.fixedExpenseNominal||''}">
                    </div>
                  </div>

                  <div class="form-group" id="pn-fixed-pct-wrap" style="display:none">
                    <label>Taxa de Despesas Fixas (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="pn-fixed-pct" placeholder="${_settings.fixedExpensesRate||10}" min="0" max="90" step="0.1" value="${item?.fixedExpensesRate ?? _settings.fixedExpensesRate ?? 10}">
                    </div>
                  </div>
                </div>
              </div>

              <!-- 3. Taxas de Venda & Impostos -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-credit-card"></i> 3. Taxas de Venda & Impostos
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Taxa de Cartão / Maquininha (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-percent"></i></span>
                      <input type="number" class="form-control" id="pn-var-rate" placeholder="3.5" min="0" max="50" step="0.1" value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 3.5}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Taxa média de cartão ou comissão de marketplace</small>
                  </div>

                  <div class="form-group">
                    <label>Imposto do seu Regime (%) <small style="color:var(--text-muted)">(${taxRate.toFixed(1)}%)</small></label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-percent"></i></span>
                      <input type="number" class="form-control" id="pn-tax-rate" placeholder="${taxRate}" min="0" max="50" step="0.1" value="${item?.taxRate ?? taxRate}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Simples, MEI (0%), etc.</small>
                  </div>
                </div>
              </div>

              <!-- 4. Lucro Desejado -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-coins"></i> 4. Quanto você quer lucrar limpo no bolso?
                </div>
                <div class="linked-inputs-wrap">
                  <div class="form-group">
                    <label>Lucro Líquido Limpo em R$ (por unidade)</label>
                    <div class="input-icon-wrap">
                      <span class="icon" style="color:var(--success);font-weight:700">R$</span>
                      <input type="number" class="form-control" id="pn-profit-val" placeholder="Ex: 30,00" min="0" step="0.5" value="${defaultProfitVal}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">O dinheiro que sobra no seu bolso por venda</small>
                  </div>

                  <div class="linked-arrow" title="Campos interligados em tempo real">
                    <i class="fa-solid fa-arrows-left-right"></i>
                  </div>

                  <div class="form-group">
                    <label>Margem Líquida Equivalente (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon" style="color:var(--accent-light);font-weight:700">%</span>
                      <input type="number" class="form-control" id="pn-profit-pct" placeholder="25" min="0" max="95" step="0.5" value="${item?.desiredMargin||25}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">A porcentagem de lucro sobre a venda</small>
                  </div>
                </div>

                <div class="form-grid mt-12">
                  <div class="form-group col-span-2">
                    <label>Desconto Máximo que você pode dar sem ter prejuízo (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="pn-discount" placeholder="0" min="0" max="100" step="0.5" value="${item?.maxDiscount||0}">
                    </div>
                  </div>
                </div>
              </div>

            </div>

            <!-- ============================================== -->
            <!-- PAINEL MODO PERCENTUAL (%) (AVANÇADO) -->
            <!-- ============================================== -->
            <div id="panel-percent" class="${_activeMode==='percent'?'':'hidden'}">
              <div class="form-grid">
                <div class="form-group col-span-2">
                  <label>Custo de Aquisição / Fabricação (R$) *</label>
                  <div class="input-icon-wrap">
                    <span class="icon">R$</span>
                    <input type="number" class="form-control" id="pp-cost" placeholder="0,00" min="0" step="0.01" value="${item?.acquisitionCost||''}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Impostos (%) <small style="color:var(--text-muted)">— Regime: ${taxRate.toFixed(1)}%</small></label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="pp-tax" placeholder="${taxRate}" min="0" max="100" step="0.1" value="${item?.taxRate ?? taxRate}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Despesas Fixas Rateadas (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="pp-fixed" placeholder="${_settings.fixedExpensesRate||10}" min="0" max="100" step="0.1" value="${item?.fixedExpensesRate ?? _settings.fixedExpensesRate ?? 10}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Despesas Variáveis (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="pp-var" placeholder="${_settings.variableExpensesRate||5}" min="0" max="100" step="0.1" value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 5}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Margem de Lucro Desejada (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="pp-margin" placeholder="20" min="0" max="99" step="0.1" value="${item?.desiredMargin||20}">
                  </div>
                </div>
                <div class="form-group col-span-2">
                  <label>Desconto Máximo (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="pp-discount" placeholder="0" min="0" max="100" step="0.1" value="${item?.maxDiscount||0}">
                  </div>
                </div>
              </div>
            </div>

            <!-- ============================================== -->
            <!-- RAIO-X DO PREÇO & RESULTADOS VISUAIS -->
            <!-- ============================================== -->
            <div class="price-breakdown-card" id="prod-breakdown-box">
              <div class="price-hero-header">
                <div>
                  <div class="price-hero-tag">Preço Sugerido de Venda</div>
                  <div class="price-hero-value" id="res-price">R$ 0,00</div>
                </div>
                <div style="text-align:right">
                  <div class="price-hero-tag">Seu Lucro Real no Bolso</div>
                  <div style="font-size:1.4rem;font-weight:800;color:var(--success)" id="res-net-val">R$ 0,00</div>
                  <span class="badge badge-green" id="res-net-pct">0,0% margem</span>
                </div>
              </div>

              <!-- Barra visual proporcional do preço -->
              <div class="breakdown-bar-wrap">
                <div class="breakdown-segment seg-direct" id="bar-direct" style="width:50%" title="Custos Diretos"></div>
                <div class="breakdown-segment seg-fixed"  id="bar-fixed"  style="width:20%" title="Contas Fixas"></div>
                <div class="breakdown-segment seg-tax"    id="bar-tax"    style="width:10%" title="Impostos & Taxas"></div>
                <div class="breakdown-segment seg-profit" id="bar-profit" style="width:20%" title="Seu Lucro"></div>
              </div>

              <!-- Legenda com valores -->
              <div class="breakdown-legend">
                <div class="legend-item">
                  <div class="legend-dot seg-direct"></div>
                  <span>Custos Diretos: <strong id="res-leg-direct">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-fixed"></div>
                  <span>Contas Fixas: <strong id="res-leg-fixed">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-tax"></div>
                  <span>Taxas & Impostos: <strong id="res-leg-tax">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-profit"></div>
                  <span>Lucro Limpo: <strong id="res-leg-profit">R$ 0,00</strong></span>
                </div>
              </div>

              <!-- Resumo e Pop-up didático -->
              <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                <span style="font-size:0.8rem;color:var(--text-muted)" id="res-didactic-brief">Preencha os custos acima para ver a composição.</span>
                <button type="button" class="help-chip" id="res-didactic-btn" onclick="PC.Products.showBreakdownHelp()" style="display:none">
                  <i class="fa-solid fa-lightbulb"></i> Explicação detalhada deste preço
                </button>
              </div>

              <div class="divider" style="margin:14px 0"></div>

              <div class="d-flex justify-between" style="font-size:0.8rem;color:var(--text-secondary);flex-wrap:wrap;gap:8px">
                <span>Markup Multiplicador: <strong style="color:var(--text-primary)" id="res-markup">0.00x</strong></span>
                <span>Preço Mínimo (Zero Prejuízo): <strong style="color:var(--warning)" id="res-min">R$ 0,00</strong></span>
                <span>Preço com Desconto Máximo: <strong style="color:var(--text-primary)" id="res-disc">R$ 0,00</strong></span>
              </div>
            </div>

          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="prod-modal-cancel">Cancelar</button>
            <button class="btn btn-ghost btn-sm" id="prod-pdf-item" style="margin-right:auto"><i class="fa-solid fa-file-pdf"></i> Gerar Ficha PDF</button>
            <button class="btn btn-primary" id="prod-save"><i class="fa-solid fa-check"></i> Salvar Produto</button>
          </div>
        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    setTimeout(() => document.getElementById('prod-modal')?.classList.add('show'), 10);

    bindModalEvents();
    calcLive();
  }

  function bindModalEvents() {
    const close = () => {
      const m = document.getElementById('prod-modal');
      if (m) {
        m.classList.remove('show');
        setTimeout(() => m.remove(), 200);
      }
    };

    document.getElementById('prod-modal-close')?.addEventListener('click', close);
    document.getElementById('prod-modal-cancel')?.addEventListener('click', close);

    // Mode buttons
    const btnNom = document.getElementById('btn-mode-nominal');
    const btnPct = document.getElementById('btn-mode-percent');
    const panNom = document.getElementById('panel-nominal');
    const panPct = document.getElementById('panel-percent');

    btnNom?.addEventListener('click', () => {
      _activeMode = 'nominal';
      btnNom.classList.add('active');
      btnPct.classList.remove('active');
      panNom.classList.remove('hidden');
      panPct.classList.add('hidden');
      calcLive();
    });

    btnPct?.addEventListener('click', () => {
      _activeMode = 'percent';
      btnPct.classList.add('active');
      btnNom.classList.remove('active');
      panPct.classList.remove('hidden');
      panNom.classList.add('hidden');
      calcLive();
    });

    // Fixed expense radio choice
    document.querySelectorAll('input[name="pn-fixed-choice"]').forEach(radio => {
      radio.addEventListener('change', e => {
        const valWrap = document.getElementById('pn-fixed-val-wrap');
        const pctWrap = document.getElementById('pn-fixed-pct-wrap');
        if (valWrap) valWrap.style.display = e.target.value === 'custom_val' ? 'block' : 'none';
        if (pctWrap) pctWrap.style.display = e.target.value === 'custom_pct' ? 'block' : 'none';
        calcLive();
      });
    });

    // Linked Profit inputs (Lucro R$ <-> Margem %)
    const inpProfitVal = document.getElementById('pn-profit-val');
    const inpProfitPct = document.getElementById('pn-profit-pct');

    inpProfitVal?.addEventListener('input', () => {
      _lastProfitTyped = 'nominal';
      calcLive();
    });

    inpProfitPct?.addEventListener('input', () => {
      _lastProfitTyped = 'percent';
      calcLive();
    });

    // Live inputs in Nominal mode
    const nomInputs = ['pn-mat','pn-disp','pn-labor','pn-food','pn-pack','pn-other','pn-fixed-val','pn-fixed-pct','pn-var-rate','pn-tax-rate','pn-discount'];
    nomInputs.forEach(id => document.getElementById(id)?.addEventListener('input', calcLive));

    // Live inputs in Percent mode
    const pctInputs = ['pp-cost','pp-tax','pp-fixed','pp-var','pp-margin','pp-discount'];
    pctInputs.forEach(id => document.getElementById(id)?.addEventListener('input', calcLive));

    // Save & PDF
    document.getElementById('prod-save')?.addEventListener('click', save);
    document.getElementById('prod-pdf-item')?.addEventListener('click', () => {
      const r = getLiveResult();
      if (r && r.suggestedPrice > 0) {
        const fakeItem = { name: document.getElementById('p-name')?.value || 'Produto' };
        Exp().itemToPDF(fakeItem, r, 'products', _settings, _settings.businessName);
      }
    });
  }

  let _lastProfitTyped = 'nominal';

  function getLiveResult() {
    const taxRateDefault = Calc().getTaxRate(_settings);
    const expRateio = window.PC.Expenses?.getRateio ? window.PC.Expenses.getRateio() : { perUnit: 0, rate: _settings.fixedExpensesRate || 10 };

    if (_activeMode === 'nominal') {
      const mat   = parseFloat(document.getElementById('pn-mat')?.value)   || 0;
      const disp  = parseFloat(document.getElementById('pn-disp')?.value)  || 0;
      const labor = parseFloat(document.getElementById('pn-labor')?.value) || 0;
      const food  = parseFloat(document.getElementById('pn-food')?.value)  || 0;
      const pack  = parseFloat(document.getElementById('pn-pack')?.value)  || 0;
      const other = parseFloat(document.getElementById('pn-other')?.value) || 0;

      const directCost = mat + disp + labor + food + pack + other;

      // Subtotal direct label
      const subEl = document.getElementById('pn-subtotal-direct');
      if (subEl) subEl.textContent = Fmt().currency(directCost);

      // Fixed expenses option
      const fixedChoice = document.querySelector('input[name="pn-fixed-choice"]:checked')?.value || 'auto';
      let fixedNominal = 0;
      let fixedRate    = 0;

      if (fixedChoice === 'auto') {
        if (expRateio.perUnit > 0) {
          fixedNominal = expRateio.perUnit;
        } else {
          fixedRate = expRateio.rate || 10;
        }
      } else if (fixedChoice === 'custom_val') {
        fixedNominal = parseFloat(document.getElementById('pn-fixed-val')?.value) || 0;
      } else if (fixedChoice === 'custom_pct') {
        fixedRate = parseFloat(document.getElementById('pn-fixed-pct')?.value) || 0;
      }

      const varRate = parseFloat(document.getElementById('pn-var-rate')?.value) ?? 3.5;
      const taxRate = parseFloat(document.getElementById('pn-tax-rate')?.value) ?? taxRateDefault;
      const disc    = parseFloat(document.getElementById('pn-discount')?.value) || 0;

      const profitVal = parseFloat(document.getElementById('pn-profit-val')?.value) || 0;
      const profitPct = parseFloat(document.getElementById('pn-profit-pct')?.value) || 0;

      const extra = {
        hasDetailedNominals: true,
        nominalCosts: { materials: mat, displacement: disp, labor, food, packaging: pack, other },
        fixedExpenseNominal: fixedNominal,
        desiredProfitNominal: profitVal,
        desiredProfitType: _lastProfitTyped === 'percent' ? 'percent' : 'nominal'
      };

      const marginToUse = _lastProfitTyped === 'percent' ? profitPct : 0;
      const r = Calc().price(directCost, taxRate, fixedRate, varRate, marginToUse, extra);

      r.cost = directCost;
      r.taxRate = taxRate;
      r.fixedExpRate = fixedRate;
      r.variableExpRate = varRate;
      r.minPrice = Calc().minimumPrice(directCost, taxRate, fixedRate, varRate, extra);
      r.discountedPrice = Calc().priceWithDiscount(r.suggestedPrice, disc);

      // Keep linked input updated without feedback loops
      if (_lastProfitTyped === 'nominal' && r.suggestedPrice > 0) {
        const pctEl = document.getElementById('pn-profit-pct');
        if (pctEl && document.activeElement !== pctEl) {
          pctEl.value = r.netMargin.toFixed(1);
        }
      } else if (_lastProfitTyped === 'percent' && r.suggestedPrice > 0) {
        const valEl = document.getElementById('pn-profit-val');
        if (valEl && document.activeElement !== valEl) {
          valEl.value = r.netProfit.toFixed(2);
        }
      }

      return r;
    } else {
      // Modo Percentual clássico
      const cost     = parseFloat(document.getElementById('pp-cost')?.value)    || 0;
      const taxRate  = parseFloat(document.getElementById('pp-tax')?.value)     ?? taxRateDefault;
      const fixed    = parseFloat(document.getElementById('pp-fixed')?.value)   ?? (_settings.fixedExpensesRate||10);
      const variable = parseFloat(document.getElementById('pp-var')?.value)     ?? (_settings.variableExpensesRate||5);
      const margin   = parseFloat(document.getElementById('pp-margin')?.value)  || 0;
      const discount = parseFloat(document.getElementById('pp-discount')?.value)|| 0;

      const r = Calc().price(cost, taxRate, fixed, variable, margin);
      r.cost            = cost;
      r.taxRate         = taxRate;
      r.fixedExpRate    = fixed;
      r.variableExpRate = variable;
      r.desiredMargin   = margin;
      r.minPrice        = Calc().minimumPrice(cost, taxRate, fixed, variable);
      r.discountedPrice = Calc().priceWithDiscount(r.suggestedPrice, discount);
      return r;
    }
  }

  function calcLive() {
    const r = getLiveResult();
    const F = Fmt();
    if (!r || !r.suggestedPrice) {
      document.getElementById('res-price').textContent    = 'R$ 0,00';
      document.getElementById('res-net-val').textContent  = 'R$ 0,00';
      document.getElementById('res-net-pct').textContent  = '0,0%';
      const briefEl = document.getElementById('res-didactic-brief');
      if (briefEl) briefEl.textContent = 'Preencha os custos acima para calcular o preço sugerido.';
      const btn = document.getElementById('res-didactic-btn');
      if (btn) btn.style.display = 'none';
      _currentProdBreakdownHtml = '';
      return;
    }

    const price = r.suggestedPrice;
    document.getElementById('res-price').textContent    = F.currency(price);
    document.getElementById('res-net-val').textContent  = F.currency(r.netProfit);
    document.getElementById('res-net-pct').textContent  = F.percent(r.netMargin);
    document.getElementById('res-markup').textContent   = (r.markup||0).toFixed(2) + 'x';
    document.getElementById('res-min').textContent      = F.currency(r.minPrice);
    document.getElementById('res-disc').textContent     = F.currency(r.discountedPrice);

    // Legend amounts
    const taxesAndFees = (r.taxes || 0) + (r.variableExpenses || 0);
    document.getElementById('res-leg-direct').textContent = F.currency(r.cost);
    document.getElementById('res-leg-fixed').textContent  = F.currency(r.fixedExpenses);
    document.getElementById('res-leg-tax').textContent    = F.currency(taxesAndFees);
    document.getElementById('res-leg-profit').textContent = F.currency(r.netProfit);

    // Visual proportional bar
    if (price > 0) {
      const pDirect = Math.max(0, (r.cost / price) * 100);
      const pFixed  = Math.max(0, (r.fixedExpenses / price) * 100);
      const pTax    = Math.max(0, (taxesAndFees / price) * 100);
      const pProfit = Math.max(0, (r.netProfit / price) * 100);

      document.getElementById('bar-direct').style.width = `${pDirect.toFixed(1)}%`;
      document.getElementById('bar-fixed').style.width  = `${pFixed.toFixed(1)}%`;
      document.getElementById('bar-tax').style.width    = `${pTax.toFixed(1)}%`;
      document.getElementById('bar-profit').style.width = `${pProfit.toFixed(1)}%`;
    }

    // Didactic Portuguese Explanation
    const didText = `
      <div style="line-height:1.75">
        <p style="margin-bottom:12px;font-size:0.95rem">A cada <strong>${Fmt().currency(price)}</strong> que você receber nesta venda:</p>
        <ul style="padding-left:18px;margin-bottom:14px">
          <li><strong>${Fmt().currency(r.cost)}</strong> cobrem seus custos diretos (insumo, deslocamento, embalagem).</li>
          <li><strong>${Fmt().currency(r.fixedExpenses)}</strong> pagam a parte das suas contas fixas (luz, aluguel, internet).</li>
          <li><strong>${Fmt().currency(taxesAndFees)}</strong> pagam impostos e a taxa da maquininha de cartão.</li>
          <li><strong style="color:var(--success)">${Fmt().currency(r.netProfit)} é o seu LUCRO REAL LIMPO no seu bolso! (${Fmt().percent(r.netMargin)})</strong></li>
        </ul>
        <div style="background:var(--bg-tertiary);padding:10px 14px;border-radius:var(--r-md);font-size:0.82rem;border:1px solid var(--border)">
          ⚠️ <strong>Preço mínimo de segurança:</strong> ${Fmt().currency(r.minPrice)} (abaixo disso você tem prejuízo).
        </div>
      </div>
    `;
    _currentProdBreakdownHtml = didText;
    const briefEl = document.getElementById('res-didactic-brief');
    if (briefEl) briefEl.innerHTML = `Vendendo por <strong>${Fmt().currency(price)}</strong> você tem <strong>${Fmt().currency(r.netProfit)}</strong> de lucro livre.`;
    const btn = document.getElementById('res-didactic-btn');
    if (btn) btn.style.display = 'inline-flex';
  }

  function save() {
    const name = document.getElementById('p-name')?.value?.trim();
    if (!name) { UI().toast('Informe o nome do produto.', 'error'); return; }

    const r = getLiveResult();
    if (!r || !r.suggestedPrice) {
      UI().toast('Informe os custos para calcular o preço do produto.', 'error');
      return;
    }

    const category = document.getElementById('p-category')?.value || '';
    const unit     = document.getElementById('p-unit')?.value || 'un';

    let itemData = {};

    if (_activeMode === 'nominal') {
      const mat   = parseFloat(document.getElementById('pn-mat')?.value)   || 0;
      const disp  = parseFloat(document.getElementById('pn-disp')?.value)  || 0;
      const labor = parseFloat(document.getElementById('pn-labor')?.value) || 0;
      const food  = parseFloat(document.getElementById('pn-food')?.value)  || 0;
      const pack  = parseFloat(document.getElementById('pn-pack')?.value)  || 0;
      const other = parseFloat(document.getElementById('pn-other')?.value) || 0;

      const fixedChoice = document.querySelector('input[name="pn-fixed-choice"]:checked')?.value || 'auto';
      const fixedNominal = fixedChoice === 'custom_val' ? (parseFloat(document.getElementById('pn-fixed-val')?.value) || 0) : (fixedChoice === 'auto' ? (r.fixedExpenses || 0) : 0);

      itemData = {
        id:                  _editingId || S().generateId(),
        name, category, unit,
        pricingMode:         'nominal',
        acquisitionCost:     r.cost,
        nominalCosts: {
          materials: mat,
          displacement: disp,
          labor,
          food,
          packaging: pack,
          other
        },
        fixedExpenseNominal: fixedNominal,
        fixedExpensesRate:   r.fixedExpRate,
        variableExpensesRate:r.variableExpRate,
        desiredProfitNominal:r.netProfit,
        desiredProfitType:   _lastProfitTyped,
        desiredMargin:       r.netMargin,
        maxDiscount:         parseFloat(document.getElementById('pn-discount')?.value) || 0,
        taxRate:             r.taxRate
      };
    } else {
      itemData = {
        id:                  _editingId || S().generateId(),
        name, category, unit,
        pricingMode:         'percent',
        acquisitionCost:     r.cost,
        nominalCosts:        null,
        taxRate:             r.taxRate,
        fixedExpensesRate:   r.fixedExpRate,
        variableExpensesRate:r.variableExpRate,
        desiredMargin:       r.desiredMargin,
        desiredProfitNominal:r.netProfit,
        maxDiscount:         parseFloat(document.getElementById('pp-discount')?.value) || 0
      };
    }

    S().save(_userId, 'products', itemData);
    load();

    const modal = document.getElementById('prod-modal');
    if (modal) {
      modal.classList.remove('show');
      setTimeout(() => modal.remove(), 200);
    }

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

  function showBreakdownHelp() {
    if (!_currentProdBreakdownHtml) return;
    UI().help('💡 Raio-X do Preço do Produto', _currentProdBreakdownHtml);
  }

  function getItems()    { return _items; }
  function getSettings() { return _settings; }

  return { init, render, refresh, openEdit, openDetail, remove, getItems, getSettings, showBreakdownHelp };

})();
