/* =====================================================
   PREÇO CERTO — Services Module (Ultra-Intuitive & Nominal Values)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Services = (function () {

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
  let _lastProfitTyped = 'nominal';

  function init(userId, settings) {
    _userId   = userId;
    _settings = settings || {};
  }

  /* ─── Load ─── */
  function load() {
    _items = S().getAll(_userId, 'services');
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
            <h2><i class="fa-solid fa-screwdriver-wrench" style="color:var(--accent-light)"></i> Serviços</h2>
            <p>Precifique seus serviços calculando mão de obra, deslocamento, materiais, alimentação e contas fixas</p>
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
                  <th>Cobrança</th>
                  <th>Custo Direto</th>
                  <th>Preço Sugerido</th>
                  <th>Valor/Hora</th>
                  <th>Mg. Bruta</th>
                  <th>Mg. Líquida</th>
                  <th>Lucro Líq. (R$)</th>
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

    renderTable('');
    bindEvents();
  }

  function renderTable(filter, catFilter) {
    const tbody = document.getElementById('svc-tbody');
    const empty = document.getElementById('svc-empty');
    const card  = document.querySelector('.card');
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
      const r   = Calc().calcService(item, _settings);
      const mCl = Fmt().marginClass(r.netMargin);
      return `
        <tr>
          <td class="text-primary">
            <strong>${item.name}</strong>
            ${item.pricingMode === 'nominal' ? '<span class="badge badge-purple" style="font-size:0.65rem;margin-left:6px">R$ Nominal</span>' : ''}
          </td>
          <td><span class="badge badge-blue">${item.category || '—'}</span></td>
          <td><span class="badge badge-gray">${item.unit || 'hora'}</span></td>
          <td>${Fmt().currency(r.cost)}</td>
          <td><strong style="color:var(--accent-light);font-size:1.05rem">${Fmt().currency(r.suggestedPrice)}</strong></td>
          <td>${Fmt().currency(r.hourlyRate)}/h</td>
          <td><span class="badge ${r.grossMargin>=20?'badge-green':r.grossMargin>=10?'badge-yellow':'badge-red'}">${Fmt().percent(r.grossMargin)}</span></td>
          <td class="${mCl}"><strong>${Fmt().percent(r.netMargin)}</strong></td>
          <td class="${mCl}"><strong>${Fmt().currency(r.netProfit)}</strong></td>
          <td>
            <div class="td-actions">
              <button class="btn btn-ghost btn-sm" onclick="PC.Services.openDetail('${item.id}')" title="Ver Raio-X e PDF"><i class="fa-solid fa-chart-bar"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Services.openEdit('${item.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="PC.Services.remove('${item.id}')" title="Excluir"><i class="fa-solid fa-trash"></i></button>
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
    const item    = id ? S().getById(_userId, 'services', id) : null;
    const cats    = _settings.categories?.services || [];
    const taxRate = Calc().getTaxRate(_settings);
    const expRateio = window.PC.Expenses?.getRateio ? window.PC.Expenses.getRateio() : { perUnit: 0, perHour: 0, rate: _settings.fixedExpensesRate || 10 };

    _activeMode = item?.pricingMode || 'nominal';
    const nom = item?.nominalCosts || {};
    const defaultProfitVal = item?.desiredProfitNominal || 80;

    const modalHtml = `
      <div class="modal-overlay" id="svc-modal">
        <div class="modal modal-lg">
          <div class="modal-header">
            <div class="modal-title"><i class="fa-solid fa-screwdriver-wrench"></i> ${id ? 'Editar' : 'Novo'} Serviço</div>
            <button class="modal-close" id="svc-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">

            <!-- Mode Switcher -->
            <div class="pricing-mode-switch">
              <button type="button" class="mode-switch-btn ${_activeMode==='nominal'?'active':''}" id="btn-svc-nominal">
                <i class="fa-solid fa-hand-holding-dollar"></i> Preencher em Valores Reais (R$)
                <span class="mode-badge">Mais Fácil</span>
              </button>
              <button type="button" class="mode-switch-btn ${_activeMode==='percent'?'active':''}" id="btn-svc-percent">
                <i class="fa-solid fa-percent"></i> Modo Porcentagem (%)
              </button>
            </div>

            <!-- Dados Básicos -->
            <div class="form-grid mb-16">
              <div class="form-group col-span-2">
                <label>Nome do Serviço *</label>
                <input type="text" class="form-control" id="s-name" placeholder="Ex: Manutenção Elétrica, Limpeza de Estofado, Consultoria..." value="${item?.name||''}">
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
                  ${['hora','serviço','projeto','diária','visita','m²','km','mensal'].map(u => `<option value="${u}" ${item?.unit===u?'selected':''}>${u}</option>`).join('')}
                </select>
              </div>
            </div>

            <!-- ============================================== -->
            <!-- PAINEL MODO NOMINAL (VALORES REAIS EM R$) -->
            <!-- ============================================== -->
            <div id="panel-svc-nominal" class="${_activeMode==='nominal'?'':'hidden'}">

              <!-- 1. Custos Diretos do Serviço -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-toolbox"></i> 1. Custos Diretos do Serviço (Gastos específicos para atender este cliente)
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Mão de Obra / Funcionário / Ajudante (R$) *</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-user-group"></i></span>
                      <input type="number" class="form-control" id="sn-labor" placeholder="0,00" min="0" step="0.01" value="${nom.labor ?? item?.laborCost ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Valor pago a ajudantes ou remuneração base</small>
                  </div>

                  <div class="form-group">
                    <label>Materiais & Insumos Utilizados (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-hammer"></i></span>
                      <input type="number" class="form-control" id="sn-mat" placeholder="0,00" min="0" step="0.01" value="${nom.materials ?? item?.materialsCost ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Peças, produtos de limpeza, cabos, tintas...</small>
                  </div>

                  <div class="form-group">
                    <label>Deslocamento / Combustível / Transporte (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-car"></i></span>
                      <input type="number" class="form-control" id="sn-disp" placeholder="0,00" min="0" step="0.01" value="${nom.displacement ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Gasolina, pedágio, Uber ou transporte até o local</small>
                  </div>

                  <div class="form-group">
                    <label>Alimentação da Equipe no Serviço (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-utensils"></i></span>
                      <input type="number" class="form-control" id="sn-food" placeholder="0,00" min="0" step="0.01" value="${nom.food ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Almoço ou lanche durante o atendimento</small>
                  </div>

                  <div class="form-group">
                    <label>Outros Gastos Diretos (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="sn-other" placeholder="0,00" min="0" step="0.01" value="${nom.other ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Equipamentos alugados, descarte, etc.</small>
                  </div>

                  <div class="form-group">
                    <label>Tempo Estimado de Execução (Horas)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-clock"></i></span>
                      <input type="number" class="form-control" id="sn-hours" placeholder="1" min="0.1" step="0.5" value="${item?.hours||1}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Horas para calcular o valor por hora</small>
                  </div>
                </div>

                <div class="subtotal-bar">
                  <span>Total de Custos Diretos do serviço:</span>
                  <strong id="sn-subtotal-direct">R$ 0,00</strong>
                </div>
              </div>

              <!-- 2. Contas Fixas & Estrutura -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-building"></i> 2. Rateio das suas Contas Fixas (Luz, Gás, IPVA da Van/Moto, Aluguel...)
                </div>
                <div class="form-grid">
                  <div class="form-group col-span-2">
                    <label>Como ratear suas contas fixas neste serviço?</label>
                    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:4px">
                      <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;text-transform:none;cursor:pointer">
                        <input type="radio" name="sn-fixed-choice" value="auto" checked>
                        <span>Usar rateio automático das Minhas Contas (<strong>${expRateio.perHour > 0 ? Fmt().currency(expRateio.perHour) + '/hora' : expRateio.rate.toFixed(1) + '%'}</strong>)</span>
                      </label>
                      <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;text-transform:none;cursor:pointer">
                        <input type="radio" name="sn-fixed-choice" value="custom_val" ${item?.fixedExpenseNominal > 0 ? 'checked' : ''}>
                        <span>Digitar valor em R$ para este serviço</span>
                      </label>
                      <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;text-transform:none;cursor:pointer">
                        <input type="radio" name="sn-fixed-choice" value="custom_pct">
                        <span>Digitar taxa em %</span>
                      </label>
                    </div>
                  </div>

                  <div class="form-group" id="sn-fixed-val-wrap" style="display:${item?.fixedExpenseNominal > 0 ? 'block' : 'none'}">
                    <label>Valor das Contas Fixas por Serviço (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="sn-fixed-val" placeholder="0,00" min="0" step="0.01" value="${item?.fixedExpenseNominal||''}">
                    </div>
                  </div>

                  <div class="form-group" id="sn-fixed-pct-wrap" style="display:none">
                    <label>Taxa de Despesas Fixas (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="sn-fixed-pct" placeholder="${_settings.fixedExpensesRate||10}" min="0" max="90" step="0.1" value="${item?.fixedExpensesRate ?? _settings.fixedExpensesRate ?? 10}">
                    </div>
                  </div>
                </div>
              </div>

              <!-- 3. Taxas & Impostos -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-credit-card"></i> 3. Taxas de Cobrança & Impostos
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Taxa de Cartão / Maquininha (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-percent"></i></span>
                      <input type="number" class="form-control" id="sn-var-rate" placeholder="3.5" min="0" max="50" step="0.1" value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 3.5}">
                    </div>
                  </div>

                  <div class="form-group">
                    <label>Imposto do seu Regime (%) <small style="color:var(--text-muted)">(${taxRate.toFixed(1)}%)</small></label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-percent"></i></span>
                      <input type="number" class="form-control" id="sn-tax-rate" placeholder="${taxRate}" min="0" max="50" step="0.1" value="${item?.taxRate ?? taxRate}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Simples, MEI (0%), etc.</small>
                  </div>
                </div>
              </div>

              <!-- 4. Lucro Desejado -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-coins"></i> 4. Quanto você quer lucrar limpo no bolso neste serviço?
                </div>
                <div class="linked-inputs-wrap">
                  <div class="form-group">
                    <label>Lucro Líquido Limpo em R$ (por serviço)</label>
                    <div class="input-icon-wrap">
                      <span class="icon" style="color:var(--success);font-weight:700">R$</span>
                      <input type="number" class="form-control" id="sn-profit-val" placeholder="Ex: 80,00" min="0" step="1" value="${defaultProfitVal}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">O dinheiro que sobra livre para você</small>
                  </div>

                  <div class="linked-arrow" title="Campos interligados em tempo real">
                    <i class="fa-solid fa-arrows-left-right"></i>
                  </div>

                  <div class="form-group">
                    <label>Margem Líquida Equivalente (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon" style="color:var(--accent-light);font-weight:700">%</span>
                      <input type="number" class="form-control" id="sn-profit-pct" placeholder="30" min="0" max="95" step="0.5" value="${item?.desiredMargin||30}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Porcentagem sobre o preço cobrado</small>
                  </div>
                </div>
              </div>

            </div>

            <!-- ============================================== -->
            <!-- PAINEL MODO PERCENTUAL (%) (AVANÇADO) -->
            <!-- ============================================== -->
            <div id="panel-svc-percent" class="${_activeMode==='percent'?'':'hidden'}">
              <div class="form-grid">
                <div class="form-group">
                  <label>Custo de Mão de Obra (R$) *</label>
                  <div class="input-icon-wrap">
                    <span class="icon">R$</span>
                    <input type="number" class="form-control" id="sp-labor" placeholder="0,00" min="0" step="0.01" value="${item?.laborCost||''}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Custo de Materiais (R$)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">R$</span>
                    <input type="number" class="form-control" id="sp-mat" placeholder="0,00" min="0" step="0.01" value="${item?.materialsCost||''}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Horas Estimadas</label>
                  <input type="number" class="form-control" id="sp-hours" placeholder="1" min="0.1" step="0.1" value="${item?.hours||1}">
                </div>
                <div class="form-group">
                  <label>Impostos (%) <small style="color:var(--text-muted)">— ${taxRate.toFixed(1)}%</small></label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="sp-tax" placeholder="${taxRate}" min="0" max="100" step="0.1" value="${item?.taxRate ?? taxRate}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Despesas Fixas (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="sp-fixed" min="0" max="100" step="0.1" value="${item?.fixedExpensesRate ?? _settings.fixedExpensesRate ?? 10}">
                  </div>
                </div>
                <div class="form-group">
                  <label>Despesas Variáveis (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="sp-var" min="0" max="100" step="0.1" value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 5}">
                  </div>
                </div>
                <div class="form-group col-span-2">
                  <label>Margem de Lucro Desejada (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="sp-margin" min="0" max="99" step="0.1" value="${item?.desiredMargin||25}">
                  </div>
                </div>
              </div>
            </div>

            <!-- ============================================== -->
            <!-- RAIO-X DO PREÇO & RESULTADOS VISUAIS -->
            <!-- ============================================== -->
            <div class="price-breakdown-card" id="svc-breakdown-box">
              <div class="price-hero-header">
                <div>
                  <div class="price-hero-tag">Preço Sugerido do Serviço</div>
                  <div class="price-hero-value" id="sres-price">R$ 0,00</div>
                  <div style="font-size:0.85rem;color:var(--accent-light);font-weight:600;margin-top:2px" id="sres-hourly">Cobrança: R$ 0,00/hora</div>
                </div>
                <div style="text-align:right">
                  <div class="price-hero-tag">Seu Lucro Real no Bolso</div>
                  <div style="font-size:1.4rem;font-weight:800;color:var(--success)" id="sres-net-val">R$ 0,00</div>
                  <span class="badge badge-green" id="sres-net-pct">0,0% margem</span>
                </div>
              </div>

              <!-- Barra visual proporcional do preço -->
              <div class="breakdown-bar-wrap">
                <div class="breakdown-segment seg-direct" id="sbar-direct" style="width:50%" title="Custos Diretos"></div>
                <div class="breakdown-segment seg-fixed"  id="sbar-fixed"  style="width:20%" title="Contas Fixas"></div>
                <div class="breakdown-segment seg-tax"    id="sbar-tax"    style="width:10%" title="Impostos & Taxas"></div>
                <div class="breakdown-segment seg-profit" id="sbar-profit" style="width:20%" title="Seu Lucro"></div>
              </div>

              <!-- Legenda com valores -->
              <div class="breakdown-legend">
                <div class="legend-item">
                  <div class="legend-dot seg-direct"></div>
                  <span>Custos Diretos: <strong id="sres-leg-direct">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-fixed"></div>
                  <span>Contas Fixas: <strong id="sres-leg-fixed">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-tax"></div>
                  <span>Taxas & Impostos: <strong id="sres-leg-tax">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-profit"></div>
                  <span>Lucro Limpo: <strong id="sres-leg-profit">R$ 0,00</strong></span>
                </div>
              </div>

              <!-- Mensagem explicativa didática -->
              <div class="didactic-message" id="sres-didactic-text">
                Preencha os custos acima para ver como o preço do serviço é estruturado.
              </div>

              <div class="divider" style="margin:14px 0"></div>

              <div class="d-flex justify-between" style="font-size:0.8rem;color:var(--text-secondary);flex-wrap:wrap;gap:8px">
                <span>Markup Multiplicador: <strong style="color:var(--text-primary)" id="sres-markup">0.00x</strong></span>
                <span>Preço Mínimo (Zero Prejuízo): <strong style="color:var(--warning)" id="sres-min">R$ 0,00</strong></span>
              </div>
            </div>

          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="svc-modal-cancel">Cancelar</button>
            <button class="btn btn-ghost btn-sm" id="svc-pdf-item" style="margin-right:auto"><i class="fa-solid fa-file-pdf"></i> Gerar Orçamento PDF</button>
            <button class="btn btn-primary" id="svc-save"><i class="fa-solid fa-check"></i> Salvar Serviço</button>
          </div>
        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    setTimeout(() => document.getElementById('svc-modal')?.classList.add('show'), 10);

    bindModalEvents();
    calcLive();
  }

  function bindModalEvents() {
    const close = () => {
      const m = document.getElementById('svc-modal');
      if (m) {
        m.classList.remove('show');
        setTimeout(() => m.remove(), 200);
      }
    };

    document.getElementById('svc-modal-close')?.addEventListener('click', close);
    document.getElementById('svc-modal-cancel')?.addEventListener('click', close);

    // Mode buttons
    const btnNom = document.getElementById('btn-svc-nominal');
    const btnPct = document.getElementById('btn-svc-percent');
    const panNom = document.getElementById('panel-svc-nominal');
    const panPct = document.getElementById('panel-svc-percent');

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
    document.querySelectorAll('input[name="sn-fixed-choice"]').forEach(radio => {
      radio.addEventListener('change', e => {
        const valWrap = document.getElementById('sn-fixed-val-wrap');
        const pctWrap = document.getElementById('sn-fixed-pct-wrap');
        if (valWrap) valWrap.style.display = e.target.value === 'custom_val' ? 'block' : 'none';
        if (pctWrap) pctWrap.style.display = e.target.value === 'custom_pct' ? 'block' : 'none';
        calcLive();
      });
    });

    // Linked Profit inputs (Lucro R$ <-> Margem %)
    const inpProfitVal = document.getElementById('sn-profit-val');
    const inpProfitPct = document.getElementById('sn-profit-pct');

    inpProfitVal?.addEventListener('input', () => {
      _lastProfitTyped = 'nominal';
      calcLive();
    });

    inpProfitPct?.addEventListener('input', () => {
      _lastProfitTyped = 'percent';
      calcLive();
    });

    // Inputs in Nominal mode
    const nomInputs = ['sn-labor','sn-mat','sn-disp','sn-food','sn-other','sn-hours','sn-fixed-val','sn-fixed-pct','sn-var-rate','sn-tax-rate'];
    nomInputs.forEach(id => document.getElementById(id)?.addEventListener('input', calcLive));

    // Inputs in Percent mode
    const pctInputs = ['sp-labor','sp-mat','sp-hours','sp-tax','sp-fixed','sp-var','sp-margin'];
    pctInputs.forEach(id => document.getElementById(id)?.addEventListener('input', calcLive));

    // Save & PDF
    document.getElementById('svc-save')?.addEventListener('click', save);
    document.getElementById('svc-pdf-item')?.addEventListener('click', () => {
      const r = getLiveResult();
      if (r && r.suggestedPrice > 0) {
        const fakeItem = { name: document.getElementById('s-name')?.value || 'Serviço' };
        Exp().itemToPDF(fakeItem, r, 'services', _settings, _settings.businessName);
      }
    });
  }

  function getLiveResult() {
    const taxRateDefault = Calc().getTaxRate(_settings);
    const expRateio = window.PC.Expenses?.getRateio ? window.PC.Expenses.getRateio() : { perHour: 0, rate: _settings.fixedExpensesRate || 10 };

    if (_activeMode === 'nominal') {
      const labor = parseFloat(document.getElementById('sn-labor')?.value) || 0;
      const mat   = parseFloat(document.getElementById('sn-mat')?.value)   || 0;
      const disp  = parseFloat(document.getElementById('sn-disp')?.value)  || 0;
      const food  = parseFloat(document.getElementById('sn-food')?.value)  || 0;
      const other = parseFloat(document.getElementById('sn-other')?.value) || 0;
      const hours = parseFloat(document.getElementById('sn-hours')?.value) || 1;

      const directCost = labor + mat + disp + food + other;

      // Subtotal direct label
      const subEl = document.getElementById('sn-subtotal-direct');
      if (subEl) subEl.textContent = Fmt().currency(directCost);

      // Fixed expenses choice
      const fixedChoice = document.querySelector('input[name="sn-fixed-choice"]:checked')?.value || 'auto';
      let fixedNominal = 0;
      let fixedRate    = 0;

      if (fixedChoice === 'auto') {
        if (expRateio.perHour > 0) {
          fixedNominal = expRateio.perHour * hours;
        } else {
          fixedRate = expRateio.rate || 10;
        }
      } else if (fixedChoice === 'custom_val') {
        fixedNominal = parseFloat(document.getElementById('sn-fixed-val')?.value) || 0;
      } else if (fixedChoice === 'custom_pct') {
        fixedRate = parseFloat(document.getElementById('sn-fixed-pct')?.value) || 0;
      }

      const varRate = parseFloat(document.getElementById('sn-var-rate')?.value) ?? 3.5;
      const taxRate = parseFloat(document.getElementById('sn-tax-rate')?.value) ?? taxRateDefault;

      const profitVal = parseFloat(document.getElementById('sn-profit-val')?.value) || 0;
      const profitPct = parseFloat(document.getElementById('sn-profit-pct')?.value) || 0;

      const extra = {
        hasDetailedNominals: true,
        nominalCosts: { labor, materials: mat, displacement: disp, food, other },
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
      r.hourlyRate = hours > 0 ? r.suggestedPrice / hours : r.suggestedPrice;
      r.minPrice = Calc().minimumPrice(directCost, taxRate, fixedRate, varRate, extra);

      // Keep linked input updated
      if (_lastProfitTyped === 'nominal' && r.suggestedPrice > 0) {
        const pctEl = document.getElementById('sn-profit-pct');
        if (pctEl && document.activeElement !== pctEl) {
          pctEl.value = r.netMargin.toFixed(1);
        }
      } else if (_lastProfitTyped === 'percent' && r.suggestedPrice > 0) {
        const valEl = document.getElementById('sn-profit-val');
        if (valEl && document.activeElement !== valEl) {
          valEl.value = r.netProfit.toFixed(2);
        }
      }

      return r;
    } else {
      // Modo Percentual clássico
      const laborCost     = parseFloat(document.getElementById('sp-labor')?.value) || 0;
      const materialsCost = parseFloat(document.getElementById('sp-mat')?.value)   || 0;
      const cost          = laborCost + materialsCost;
      const hours         = parseFloat(document.getElementById('sp-hours')?.value) || 1;
      const taxRate       = parseFloat(document.getElementById('sp-tax')?.value)   ?? taxRateDefault;
      const fixed         = parseFloat(document.getElementById('sp-fixed')?.value) ?? (_settings.fixedExpensesRate||10);
      const variable      = parseFloat(document.getElementById('sp-var')?.value)   ?? (_settings.variableExpensesRate||5);
      const margin        = parseFloat(document.getElementById('sp-margin')?.value)|| 0;

      const r = Calc().price(cost, taxRate, fixed, variable, margin);
      r.cost            = cost;
      r.laborCost       = laborCost;
      r.materialsCost   = materialsCost;
      r.taxRate         = taxRate;
      r.fixedExpRate    = fixed;
      r.variableExpRate = variable;
      r.desiredMargin   = margin;
      r.hourlyRate      = hours > 0 ? r.suggestedPrice / hours : r.suggestedPrice;
      r.minPrice        = Calc().minimumPrice(cost, taxRate, fixed, variable);
      return r;
    }
  }

  function calcLive() {
    const r = getLiveResult();
    const F = Fmt();
    if (!r || !r.suggestedPrice) {
      document.getElementById('sres-price').textContent    = 'R$ 0,00';
      document.getElementById('sres-net-val').textContent  = 'R$ 0,00';
      document.getElementById('sres-net-pct').textContent  = '0,0%';
      document.getElementById('sres-hourly').textContent   = 'Cobrança: R$ 0,00/hora';
      document.getElementById('sres-didactic-text').innerHTML = 'Preencha os custos acima para calcular o preço sugerido do serviço.';
      return;
    }

    const price = r.suggestedPrice;
    document.getElementById('sres-price').textContent    = F.currency(price);
    document.getElementById('sres-net-val').textContent  = F.currency(r.netProfit);
    document.getElementById('sres-net-pct').textContent  = F.percent(r.netMargin);
    document.getElementById('sres-hourly').textContent   = `Cobrança: ${F.currency(r.hourlyRate)}/hora`;
    document.getElementById('sres-markup').textContent   = (r.markup||0).toFixed(2) + 'x';
    document.getElementById('sres-min').textContent      = F.currency(r.minPrice);

    // Legend amounts
    const taxesAndFees = (r.taxes || 0) + (r.variableExpenses || 0);
    document.getElementById('sres-leg-direct').textContent = F.currency(r.cost);
    document.getElementById('sres-leg-fixed').textContent  = F.currency(r.fixedExpenses);
    document.getElementById('sres-leg-tax').textContent    = F.currency(taxesAndFees);
    document.getElementById('sres-leg-profit').textContent = F.currency(r.netProfit);

    // Visual proportional bar
    if (price > 0) {
      const pDirect = Math.max(0, (r.cost / price) * 100);
      const pFixed  = Math.max(0, (r.fixedExpenses / price) * 100);
      const pTax    = Math.max(0, (taxesAndFees / price) * 100);
      const pProfit = Math.max(0, (r.netProfit / price) * 100);

      document.getElementById('sbar-direct').style.width = `${pDirect.toFixed(1)}%`;
      document.getElementById('sbar-fixed').style.width  = `${pFixed.toFixed(1)}%`;
      document.getElementById('sbar-tax').style.width    = `${pTax.toFixed(1)}%`;
      document.getElementById('sbar-profit').style.width = `${pProfit.toFixed(1)}%`;
    }

    // Didactic Portuguese Explanation
    const didText = `
      💡 <strong>Resumo Simples da Cobrança deste Serviço:</strong><br>
      Ao cobrar <strong>${Fmt().currency(price)}</strong> pelo atendimento (${Fmt().currency(r.hourlyRate)}/h):<br>
      • <strong>${Fmt().currency(r.cost)}</strong> cobrem seus custos diretos (mão de obra base, deslocamento, materiais, alimentação);<br>
      • <strong>${Fmt().currency(r.fixedExpenses)}</strong> ajudam a pagar contas da sua estrutura (luz, gás, IPVA da van/carro, aluguel);<br>
      • <strong>${Fmt().currency(taxesAndFees)}</strong> pagam impostos e a maquininha de cartão;<br>
      • <strong style="color:var(--success)">${Fmt().currency(r.netProfit)} é o seu LUCRO LIMPO livre no seu bolso!</strong> (${Fmt().percent(r.netMargin)})
    `;
    document.getElementById('sres-didactic-text').innerHTML = didText;
  }

  function save() {
    const name = document.getElementById('s-name')?.value?.trim();
    if (!name) { UI().toast('Informe o nome do serviço.', 'error'); return; }

    const r = getLiveResult();
    if (!r || !r.suggestedPrice) {
      UI().toast('Informe os custos para calcular o serviço.', 'error');
      return;
    }

    const category = document.getElementById('s-cat')?.value || '';
    const unit     = document.getElementById('s-unit')?.value || 'serviço';

    let itemData = {};

    if (_activeMode === 'nominal') {
      const labor = parseFloat(document.getElementById('sn-labor')?.value) || 0;
      const mat   = parseFloat(document.getElementById('sn-mat')?.value)   || 0;
      const disp  = parseFloat(document.getElementById('sn-disp')?.value)  || 0;
      const food  = parseFloat(document.getElementById('sn-food')?.value)  || 0;
      const other = parseFloat(document.getElementById('sn-other')?.value) || 0;
      const hours = parseFloat(document.getElementById('sn-hours')?.value) || 1;

      const fixedChoice = document.querySelector('input[name="sn-fixed-choice"]:checked')?.value || 'auto';
      const fixedNominal = fixedChoice === 'custom_val' ? (parseFloat(document.getElementById('sn-fixed-val')?.value) || 0) : (fixedChoice === 'auto' ? (r.fixedExpenses || 0) : 0);

      itemData = {
        id:                  _editingId || S().generateId(),
        name, category, unit,
        pricingMode:         'nominal',
        laborCost:           labor,
        materialsCost:       mat,
        hours,
        nominalCosts: {
          labor,
          materials: mat,
          displacement: disp,
          food,
          other
        },
        fixedExpenseNominal: fixedNominal,
        fixedExpensesRate:   r.fixedExpRate,
        variableExpensesRate:r.variableExpRate,
        desiredProfitNominal:r.netProfit,
        desiredProfitType:   _lastProfitTyped,
        desiredMargin:       r.netMargin,
        taxRate:             r.taxRate
      };
    } else {
      const hours = parseFloat(document.getElementById('sp-hours')?.value) || 1;
      itemData = {
        id:                  _editingId || S().generateId(),
        name, category, unit,
        pricingMode:         'percent',
        laborCost:           r.laborCost,
        materialsCost:       r.materialsCost,
        hours,
        nominalCosts:        null,
        taxRate:             r.taxRate,
        fixedExpensesRate:   r.fixedExpRate,
        variableExpensesRate:r.variableExpRate,
        desiredMargin:       r.desiredMargin,
        desiredProfitNominal:r.netProfit
      };
    }

    S().save(_userId, 'services', itemData);
    load();

    const modal = document.getElementById('svc-modal');
    if (modal) {
      modal.classList.remove('show');
      setTimeout(() => modal.remove(), 200);
    }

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
