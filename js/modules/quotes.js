/* =====================================================
   PREÇO CERTO — Quotes / Orçamentos Module
   Orçamentos de Reformas, Obras e Serviços com:
   - Cálculo exato de custos reais (materiais, ajudantes/diárias,
     combustível/caçamba, alimentação, ferramentas e contas fixas)
   - Quanto você deve cobrar para ter o lucro desejado
   - Proposta comercial limpa para passar ao cliente (PDF e WhatsApp)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Quotes = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;
  const Exp  = () => window.PC.Export;

  let _userId    = null;
  let _settings  = {};
  let _items     = [];
  let _editingId = null;
  let _quoteType = 'service'; // 'service' (reforma/serviço) | 'items' (lista de produtos)
  let _quoteItems= [];
  let _lastProfitTyped = 'nominal';
  let _currentQuoteBreakdownHtml = '';

  function init(userId, settings) {
    _userId   = userId;
    _settings = settings || {};
  }

  function load() {
    _items = S().getAll(_userId, 'quotes');
  }

  function refresh(settings) {
    _settings = settings || {};
  }

  /* ─── Render Page ─── */
  function render(container) {
    load();

    const pending   = _items.filter(q => (q.status || 'pending') === 'pending');
    const approved  = _items.filter(q => q.status === 'approved');
    const totalAppr = approved.reduce((sum, q) => sum + (parseFloat(q.total) || 0), 0);
    const totalPend = pending.reduce((sum, q) => sum + (parseFloat(q.total) || 0), 0);
    const convRate  = _items.length > 0 ? (approved.length / _items.length) * 100 : 0;

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-file-invoice-dollar" style="color:var(--accent-light)"></i> Orçamentos & Propostas</h2>
            <p>Faça orçamentos de reformas, obras e serviços. O sistema calcula seus custos, lucros e quanto cobrar, gerando a proposta pronta para o cliente.</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-primary" id="quote-add-btn">
              <i class="fa-solid fa-plus"></i> Novo Orçamento
            </button>
          </div>
        </div>

        <!-- Summary Stats -->
        <div class="stats-grid">
          <div class="stat-card info">
            <div class="stat-header">
              <span class="stat-label">Total de Orçamentos</span>
              <div class="stat-icon blue"><i class="fa-solid fa-file-lines"></i></div>
            </div>
            <div class="stat-value">${_items.length}</div>
            <div class="stat-sub">Emitidos pelo sistema</div>
          </div>

          <div class="stat-card warning">
            <div class="stat-header">
              <span class="stat-label">Em Aberto / Pendentes</span>
              <div class="stat-icon yellow"><i class="fa-solid fa-clock"></i></div>
            </div>
            <div class="stat-value">${pending.length}</div>
            <div class="stat-sub">Valor em propostas: ${Fmt().currency(totalPend)}</div>
          </div>

          <div class="stat-card success">
            <div class="stat-header">
              <span class="stat-label">Orçamentos Aprovados</span>
              <div class="stat-icon green"><i class="fa-solid fa-check"></i></div>
            </div>
            <div class="stat-value">${approved.length}</div>
            <div class="stat-sub">Faturamento fechado: ${Fmt().currency(totalAppr)}</div>
          </div>

          <div class="stat-card purple">
            <div class="stat-header">
              <span class="stat-label">Taxa de Conversão</span>
              <div class="stat-icon purple"><i class="fa-solid fa-chart-pie"></i></div>
            </div>
            <div class="stat-value">${convRate.toFixed(0)}%</div>
            <div class="stat-sub">Orçamentos que viraram negócio</div>
          </div>
        </div>

        <!-- Search & Filter Bar -->
        <div class="search-bar">
          <div class="search-input-wrap">
            <i class="fa-solid fa-search"></i>
            <input type="text" id="quote-search" placeholder="Buscar por cliente, tipo de reforma, telefone…">
          </div>
          <select class="filter-select" id="quote-status-filter">
            <option value="">Todos os status</option>
            <option value="pending">Aguardando (Pendente)</option>
            <option value="approved">Aprovado pelo Cliente</option>
            <option value="completed">Obra / Serviço Concluído</option>
            <option value="rejected">Recusado</option>
          </select>
        </div>

        <!-- Table -->
        <div class="card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nº / Data</th>
                  <th>Cliente</th>
                  <th>Serviço / Reforma</th>
                  <th>WhatsApp</th>
                  <th>Status</th>
                  <th style="text-align:right">Valor a Cobrar</th>
                  <th style="text-align:right">Seu Lucro Real</th>
                  <th style="text-align:center">Ações</th>
                </tr>
              </thead>
              <tbody id="quote-tbody"></tbody>
            </table>
          </div>
        </div>

        <div id="quote-empty" class="empty-state hidden">
          <div class="empty-icon"><i class="fa-solid fa-file-invoice"></i></div>
          <h3>Nenhum orçamento cadastrado</h3>
          <p>Crie um orçamento de reforma ou serviço para enviar ao seu cliente em minutos</p>
          <button class="btn btn-primary" id="quote-add-empty"><i class="fa-solid fa-plus"></i> Criar Primeiro Orçamento</button>
        </div>
      </div>
    `;

    renderTable('', '');
    bindEvents();
  }

  function getStatusBadge(status) {
    switch (status) {
      case 'approved':
        return '<span class="badge badge-green"><i class="fa-solid fa-check"></i> Aprovado</span>';
      case 'completed':
        return '<span class="badge badge-blue"><i class="fa-solid fa-flag-checkered"></i> Concluído</span>';
      case 'rejected':
        return '<span class="badge badge-red"><i class="fa-solid fa-xmark"></i> Recusado</span>';
      case 'pending':
      default:
        return '<span class="badge badge-yellow"><i class="fa-solid fa-clock"></i> Pendente</span>';
    }
  }

  function renderTable(filter, statusFilter) {
    const tbody = document.getElementById('quote-tbody');
    const empty = document.getElementById('quote-empty');
    const card  = document.querySelector('.card');
    if (!tbody) return;

    let items = _items;
    if (filter) {
      const q = filter.toLowerCase();
      items = items.filter(i => 
        (i.clientName || '').toLowerCase().includes(q) ||
        (i.title || '').toLowerCase().includes(q) ||
        (i.quoteNumber || '').toLowerCase().includes(q) ||
        (i.clientPhone || '').includes(q) ||
        (i.description || '').toLowerCase().includes(q)
      );
    }

    if (statusFilter) {
      items = items.filter(i => (i.status || 'pending') === statusFilter);
    }

    if (!items.length) {
      tbody.innerHTML = '';
      empty?.classList.remove('hidden');
      card?.classList.add('hidden');
      return;
    }
    empty?.classList.add('hidden');
    card?.classList.remove('hidden');

    tbody.innerHTML = items.map(quote => {
      const profit = parseFloat(quote.estimatedProfit) || 0;
      const profitPct = quote.total > 0 ? (profit / quote.total) * 100 : 0;
      const dateFormatted = quote.createdAt ? new Date(quote.createdAt).toLocaleDateString('pt-BR') : '—';
      const typeBadge = quote.quoteType === 'service' ? '<span class="badge badge-purple" style="font-size:0.65rem">Reforma/Serviço</span>' : '<span class="badge badge-gray" style="font-size:0.65rem">Itens</span>';

      return `
        <tr>
          <td>
            <strong style="color:var(--accent-light)">#${quote.quoteNumber || 'ORC'}</strong>
            <div style="font-size:0.75rem;color:var(--text-muted)">${dateFormatted}</div>
          </td>
          <td class="text-primary">
            <strong>${quote.clientName || 'Cliente sem nome'}</strong>
            ${quote.clientAddress ? `<div style="font-size:0.72rem;color:var(--text-muted)"><i class="fa-solid fa-location-dot"></i> ${quote.clientAddress}</div>` : ''}
          </td>
          <td>
            <div><strong>${quote.title || 'Serviço sob medida'}</strong></div>
            <div style="margin-top:2px">${typeBadge}</div>
          </td>
          <td>
            ${quote.clientPhone ? `
              <a href="https://wa.me/55${quote.clientPhone.replace(/\D/g,'')}" target="_blank" style="color:var(--success);font-weight:600;display:inline-flex;align-items:center;gap:4px">
                <i class="fa-brands fa-whatsapp"></i> ${quote.clientPhone}
              </a>
            ` : '<span style="color:var(--text-muted)">—</span>'}
          </td>
          <td>${getStatusBadge(quote.status)}</td>
          <td style="text-align:right;font-size:1.05rem;font-weight:800;color:var(--text-primary)">
            ${Fmt().currency(quote.total || 0)}
          </td>
          <td style="text-align:right">
            <strong style="color:var(--success)">${Fmt().currency(profit)}</strong>
            <div style="font-size:0.72rem;color:var(--text-muted)">${profitPct.toFixed(1)}% margem</div>
          </td>
          <td style="text-align:center">
            <div class="td-actions" style="justify-content:center">
              <button class="btn btn-ghost btn-sm" onclick="PC.Quotes.openWhatsApp('${quote.id}')" title="Enviar Proposta no WhatsApp" style="color:var(--success)"><i class="fa-brands fa-whatsapp"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Quotes.generatePDF('${quote.id}')" title="Baixar PDF da Proposta"><i class="fa-solid fa-file-pdf"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Quotes.sendToFinance('${quote.id}')" title="Lançar Recebimento no Financeiro / Caixa" style="color:var(--warning)"><i class="fa-solid fa-cash-register"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Quotes.openView('${quote.id}')" title="Visualizar Orçamento"><i class="fa-solid fa-eye"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="PC.Quotes.openEdit('${quote.id}')" title="Editar Orçamento"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="PC.Quotes.remove('${quote.id}')" title="Excluir"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function bindEvents() {
    document.getElementById('quote-add-btn')?.addEventListener('click', () => openModal());
    document.getElementById('quote-add-empty')?.addEventListener('click', () => openModal());
    document.getElementById('quote-search')?.addEventListener('input', e => {
      renderTable(e.target.value, document.getElementById('quote-status-filter')?.value);
    });
    document.getElementById('quote-status-filter')?.addEventListener('change', e => {
      renderTable(document.getElementById('quote-search')?.value, e.target.value);
    });
  }

  /* ─── Modal Novo / Editar Orçamento ─── */
  function openModal(id) {
    _editingId = id || null;
    const quote = id ? S().getById(_userId, 'quotes', id) : null;
    const taxRate = Calc().getTaxRate(_settings);
    const expRateio = window.PC.Expenses?.getRateio ? window.PC.Expenses.getRateio() : { rate: _settings.fixedExpensesRate || 10 };

    _quoteType = quote?.quoteType || 'service'; // padrão: reforma / serviço
    _lastProfitTyped = quote?.desiredProfitType || 'nominal';

    const prods = S().getAll(_userId, 'products');
    const svcs  = S().getAll(_userId, 'services');

    _quoteItems = quote?.items ? JSON.parse(JSON.stringify(quote.items)) : [];
    if (!_quoteItems.length) {
      _quoteItems.push({ name: '', qty: 1, unitPrice: 0, unitCost: 0, total: 0 });
    }

    const nextNumber = quote?.quoteNumber || ('ORC-' + String(_items.length + 1).padStart(3, '0'));

    const nomCosts = quote?.nominalCosts || {};
    const defaultProfitVal = quote?.desiredProfitNominal || 1500;

    const modalHtml = `
      <div class="modal-overlay" id="quote-modal">
        <div class="modal modal-xl">
          <div class="modal-header">
            <div class="modal-title">
              <i class="fa-solid fa-file-invoice-dollar"></i> ${id ? 'Editar' : 'Novo'} Orçamento #${nextNumber}
            </div>
            <button class="modal-close" id="quote-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">

            <!-- Seletor do Tipo de Orçamento -->
            <div class="pricing-mode-switch mb-20">
              <button type="button" class="mode-switch-btn ${_quoteType==='service'?'active':''}" id="btn-qtype-service">
                <i class="fa-solid fa-hammer"></i> 1. Reforma, Obra ou Serviço Personalizado
                <span class="mode-badge">Recomendado</span>
              </button>
              <button type="button" class="mode-switch-btn ${_quoteType==='items'?'active':''}" id="btn-qtype-items">
                <i class="fa-solid fa-boxes-stacked"></i> 2. Orçamento por Lista de Itens / Venda
              </button>
            </div>

            <!-- Dados do Cliente -->
            <div class="modal-section-card">
              <div class="modal-section-title">
                <i class="fa-solid fa-user"></i> Dados do Cliente & Local
              </div>
              <div class="form-grid">
                <div class="form-group">
                  <label>Nome do Cliente *</label>
                  <input type="text" class="form-control" id="q-client-name" placeholder="Ex: Roberto Almeida, Condomínio Solar..." value="${quote?.clientName||''}">
                </div>

                <div class="form-group">
                  <label>WhatsApp do Cliente (com DDD)</label>
                  <div class="input-icon-wrap">
                    <span class="icon"><i class="fa-brands fa-whatsapp"></i></span>
                    <input type="text" class="form-control" id="q-client-phone" placeholder="Ex: (11) 98765-4321" value="${quote?.clientPhone||''}">
                  </div>
                </div>

                <div class="form-group">
                  <label>E-mail do Cliente</label>
                  <div class="input-icon-wrap">
                    <span class="icon"><i class="fa-solid fa-envelope"></i></span>
                    <input type="email" class="form-control" id="q-client-email" placeholder="cliente@email.com" value="${quote?.clientEmail||''}">
                  </div>
                </div>

                <div class="form-group">
                  <label>Endereço / Local da Reforma ou Obra</label>
                  <div class="input-icon-wrap">
                    <span class="icon"><i class="fa-solid fa-location-dot"></i></span>
                    <input type="text" class="form-control" id="q-client-addr" placeholder="Rua, número, apto, bairro ou cidade" value="${quote?.clientAddress||''}">
                  </div>
                </div>
              </div>
            </div>

            <!-- ============================================== -->
            <!-- MODO A: REFORMA, OBRA OU SERVIÇO COMPLETO -->
            <!-- ============================================== -->
            <div id="panel-quote-service" class="${_quoteType==='service'?'':'hidden'}">

              <!-- Escopo do que o cliente vai receber -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-clipboard-check"></i> Escopo da Reforma / Serviço (O que vai aparecer para o cliente na proposta)
                </div>
                <div class="form-grid">
                  <div class="form-group col-span-2">
                    <label>Título do Serviço / Reforma *</label>
                    <input type="text" class="form-control" id="qs-title" placeholder="Ex: Reforma Completa do Banheiro e Troca de Tubulação Hidráulica" value="${quote?.title||''}">
                  </div>

                  <div class="form-group col-span-2">
                    <label>Descrição Detalhada dos Serviços a Executar</label>
                    <textarea class="form-control" id="qs-desc" rows="4" placeholder="Ex:&#10;1. Demolição do piso e azulejos antigos com descarte em caçamba;&#10;2. Refação de tubulação de água fria e esgoto;&#10;3. Aplicação de impermeabilização no box;&#10;4. Assentamento de porcelanato 60x60 no chão e paredes;&#10;5. Instalação de vaso sanitário, cuba, torneira e chuveiro.">${quote?.description||''}</textarea>
                    <small style="color:var(--text-muted);font-size:0.75rem">Texto que descreve com clareza todo o trabalho que você vai fazer</small>
                  </div>

                  <div class="form-group col-span-2">
                    <label>Materiais Inclusos vs. Por Conta do Cliente</label>
                    <input type="text" class="form-control" id="qs-materials-desc" placeholder="Ex: Inclusos argamassa, tubos e rejunte. Pisos, louças e metais comprados pelo cliente." value="${quote?.materialsDescription||''}">
                  </div>
                </div>
              </div>

              <!-- Calculadora dos Custos Reais do Prestador -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-calculator"></i> Seus Custos Reais na Obra (Valores Nominais em R$ — Privado)
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Materiais / Insumos que você vai comprar (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="qsc-materials" placeholder="0,00" min="0" step="10" value="${nomCosts.materials ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Cimento, tintas, tubos, fios, lixas, argamassa...</small>
                  </div>

                  <div class="form-group">
                    <label>Mão de Obra / Diárias de Ajudantes e Equipe (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-user-group"></i></span>
                      <input type="number" class="form-control" id="qsc-labor" placeholder="0,00" min="0" step="10" value="${nomCosts.labor ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Total a pagar para ajudantes, pedreiro, diarista...</small>
                  </div>

                  <div class="form-group">
                    <label>Deslocamento / Combustível / Caçamba (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-truck"></i></span>
                      <input type="number" class="form-control" id="qsc-disp" placeholder="0,00" min="0" step="5" value="${nomCosts.displacement ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Idas e vindas até a obra, fretes, caçamba de entulho</small>
                  </div>

                  <div class="form-group">
                    <label>Alimentação da Equipe durante a Obra (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-utensils"></i></span>
                      <input type="number" class="form-control" id="qsc-food" placeholder="0,00" min="0" step="5" value="${nomCosts.food ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Almoço e café da equipe nos dias de trabalho</small>
                  </div>

                  <div class="form-group">
                    <label>Aluguel de Equipamentos / Andaimes / Betoneira (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon"><i class="fa-solid fa-wrench"></i></span>
                      <input type="number" class="form-control" id="qsc-equipment" placeholder="0,00" min="0" step="10" value="${nomCosts.equipment ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Maquinário alugado para a execução do serviço</small>
                  </div>

                  <div class="form-group">
                    <label>Outros Gastos Diretos da Obra (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="qsc-other" placeholder="0,00" min="0" step="5" value="${nomCosts.other ?? ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Qualquer outro custo previsto para esta obra</small>
                  </div>
                </div>

                <div class="subtotal-bar mt-12">
                  <span>Subtotal de Custos Diretos Previstos da Reforma:</span>
                  <strong id="qsc-subtotal-direct">R$ 0,00</strong>
                </div>
              </div>

              <!-- Contas Fixas, Taxas e Lucro da Reforma -->
              <div class="modal-section-card">
                <div class="modal-section-title">
                  <i class="fa-solid fa-coins"></i> Estrutura, Taxas & Quanto Você Quer Lucrar Limpo no Bolso
                </div>
                
                <div class="form-grid mb-16">
                  <div class="form-group">
                    <label>Rateio das suas Contas Fixas (Luz, Gás, IPVA da van, MEI...)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="qsc-fixed-val" placeholder="0,00" min="0" step="10" value="${quote?.fixedExpenseNominal || ''}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Valor para cobrir os custos fixos da sua empresa nesta obra</small>
                  </div>

                  <div class="form-group">
                    <label>Taxa de Cartão / Parcelamento (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="qsc-card-rate" placeholder="3.5" min="0" max="30" step="0.5" value="${quote?.variableExpensesRate ?? _settings.variableExpensesRate ?? 3.5}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Se o cliente parcelar no cartão da sua maquininha</small>
                  </div>

                  <div class="form-group">
                    <label>Imposto do Regime (%) <small style="color:var(--text-muted)">(${taxRate.toFixed(1)}%)</small></label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="qsc-tax-rate" placeholder="${taxRate}" min="0" max="50" step="0.1" value="${quote?.taxRate ?? taxRate}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Simples Nacional ou MEI (0%)</small>
                  </div>

                  <div class="form-group">
                    <label>Desconto à Vista Opcional (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">%</span>
                      <input type="number" class="form-control" id="qsc-cash-discount" placeholder="5" min="0" max="50" step="0.5" value="${quote?.cashDiscountPct||5}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Desconto caso o cliente pague à vista no Pix</small>
                  </div>
                </div>

                <!-- Lucro Desejado Interligado -->
                <div class="linked-inputs-wrap">
                  <div class="form-group">
                    <label>Seu Lucro Líquido Limpo Desejado (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon" style="color:var(--success);font-weight:700">R$</span>
                      <input type="number" class="form-control" id="qsc-profit-val" placeholder="Ex: 2500" min="0" step="50" value="${defaultProfitVal}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">O valor limpo que vai sobrar livre para você</small>
                  </div>

                  <div class="linked-arrow" title="Campos interligados em tempo real">
                    <i class="fa-solid fa-arrows-left-right"></i>
                  </div>

                  <div class="form-group">
                    <label>Margem Líquida Equivalente (%)</label>
                    <div class="input-icon-wrap">
                      <span class="icon" style="color:var(--accent-light);font-weight:700">%</span>
                      <input type="number" class="form-control" id="qsc-profit-pct" placeholder="30" min="0" max="95" step="0.5" value="${quote?.desiredMargin||30}">
                    </div>
                    <small style="color:var(--text-muted);font-size:0.75rem">Porcentagem sobre o preço final cobrado</small>
                  </div>
                </div>
              </div>

            </div>

            <!-- ============================================== -->
            <!-- MODO B: ORÇAMENTO POR LISTA DE ITENS / VENDAS -->
            <!-- ============================================== -->
            <div id="panel-quote-items" class="${_quoteType==='items'?'':'hidden'}">
              <div class="modal-section-card">
                <div class="d-flex justify-between align-center mb-12">
                  <div class="modal-section-title" style="margin-bottom:0">
                    <i class="fa-solid fa-boxes-stacked"></i> Lista de Itens do Orçamento
                  </div>
                  <div class="d-flex gap-8">
                    <button type="button" class="btn btn-ghost btn-sm" id="qi-pick-prod">
                      <i class="fa-solid fa-box"></i> Puxar Produto Cadastrado
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" id="qi-pick-svc">
                      <i class="fa-solid fa-screwdriver-wrench"></i> Puxar Serviço Cadastrado
                    </button>
                  </div>
                </div>

                <div id="qi-items-list" class="item-list"></div>

                <button type="button" class="add-item-btn mt-12" id="qi-add-manual-btn">
                  <i class="fa-solid fa-plus"></i> Adicionar Item Manual
                </button>

                <div class="form-grid mt-16">
                  <div class="form-group">
                    <label>Frete / Deslocamento (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="qi-shipping" placeholder="0,00" min="0" step="5" value="${quote?.shippingCost||''}">
                    </div>
                  </div>
                  <div class="form-group">
                    <label>Desconto Concedido (R$)</label>
                    <div class="input-icon-wrap">
                      <span class="icon">R$</span>
                      <input type="number" class="form-control" id="qi-discount" placeholder="0,00" min="0" step="5" value="${quote?.discountVal||''}">
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Condições Comerciais para o Cliente -->
            <div class="modal-section-card">
              <div class="modal-section-title">
                <i class="fa-solid fa-handshake"></i> Condições Comerciais (Aparece na Proposta do Cliente)
              </div>
              <div class="form-grid">
                <div class="form-group">
                  <label>Forma de Pagamento Proposta</label>
                  <input type="text" class="form-control" id="q-payment-terms" placeholder="Ex: 40% entrada + saldo na entrega, ou até 6x no cartão" value="${quote?.paymentTerms||'50% de entrada + 50% na conclusão da obra (ou Pix / Cartão)'}">
                </div>

                <div class="form-group">
                  <label>Prazo de Execução / Entrega da Reforma</label>
                  <input type="text" class="form-control" id="q-delivery-time" placeholder="Ex: 10 a 15 dias úteis" value="${quote?.deliveryTime||'10 a 15 dias úteis'}">
                </div>

                <div class="form-group">
                  <label>Validade da Proposta</label>
                  <select class="form-control" id="q-validity">
                    ${[7, 10, 15, 30, 45, 60].map(d => `
                      <option value="${d}" ${(quote?.validityDays||15)===d?'selected':''}>Válido por ${d} dias</option>
                    `).join('')}
                  </select>
                </div>

                <div class="form-group">
                  <label>Status do Orçamento</label>
                  <select class="form-control" id="q-status">
                    <option value="pending"   ${(quote?.status||'pending')==='pending'?'selected':''}>🟡 Pendente (Aguardando cliente)</option>
                    <option value="approved"  ${quote?.status==='approved'?'selected':''}>🟢 Aprovado (Cliente fechou)</option>
                    <option value="completed" ${quote?.status==='completed'?'selected':''}>🔵 Concluído (Obra finalizada)</option>
                    <option value="rejected"  ${quote?.status==='rejected'?'selected':''}>🔴 Recusado</option>
                  </select>
                </div>

                <div class="form-group col-span-2">
                  <label>Garantia & Termos do Serviço</label>
                  <textarea class="form-control" id="q-notes" rows="2" placeholder="Ex: Garantia de 1 ano contra defeitos de execução. Limpeza pós-obra inclusa.">${quote?.notes||'Garantia de 90 dias nos serviços executados. Limpeza geral do local inclusa ao término da obra.'}</textarea>
                </div>
              </div>
            </div>

            <!-- ============================================== -->
            <!-- RAIO-X: QUANTO COBRAR & SEU LUCRO REAL -->
            <!-- ============================================== -->
            <div class="price-breakdown-card">
              <div class="price-hero-header">
                <div>
                  <div class="price-hero-tag">Preço Recomendado para Cobrar do Cliente</div>
                  <div class="price-hero-value" id="qres-price">R$ 0,00</div>
                  <div style="font-size:0.85rem;color:var(--text-muted)" id="qres-cash-price">À vista no Pix: R$ 0,00</div>
                </div>

                <!-- Visão Privada do Empreendedor -->
                <div style="text-align:right;background:rgba(16,185,129,0.08);padding:12px 18px;border-radius:var(--r-md);border:1px solid rgba(16,185,129,0.25)">
                  <div class="price-hero-tag" style="color:var(--success)"><i class="fa-solid fa-lock"></i> Seu Lucro Real no Bolso</div>
                  <div style="font-size:1.6rem;font-weight:900;color:var(--success)" id="qres-net-val">R$ 0,00</div>
                  <span class="badge badge-green" id="qres-net-pct">0,0% margem limpa</span>
                </div>
              </div>

              <!-- Barra visual proporcional -->
              <div class="breakdown-bar-wrap">
                <div class="breakdown-segment seg-direct" id="qbar-direct" style="width:50%" title="Custos da Reforma"></div>
                <div class="breakdown-segment seg-fixed"  id="qbar-fixed"  style="width:15%" title="Contas Fixas"></div>
                <div class="breakdown-segment seg-tax"    id="qbar-tax"    style="width:10%" title="Impostos & Cartão"></div>
                <div class="breakdown-segment seg-profit" id="qbar-profit" style="width:25%" title="Seu Lucro Limpo"></div>
              </div>

              <!-- Legenda com valores -->
              <div class="breakdown-legend">
                <div class="legend-item">
                  <div class="legend-dot seg-direct"></div>
                  <span>Custos da Obra: <strong id="qres-leg-direct">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-fixed"></div>
                  <span>Contas Fixas: <strong id="qres-leg-fixed">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-tax"></div>
                  <span>Taxas & Impostos: <strong id="qres-leg-tax">R$ 0,00</strong></span>
                </div>
                <div class="legend-item">
                  <div class="legend-dot seg-profit"></div>
                  <span>Seu Lucro Limpo: <strong id="qres-leg-profit">R$ 0,00</strong></span>
                </div>
              </div>

              <!-- Resumo e Pop-up didático -->
              <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                <span style="font-size:0.8rem;color:var(--text-muted)" id="qres-didactic-brief">Preencha os dados da reforma acima para calcular.</span>
                <button type="button" class="help-chip" id="qres-didactic-btn" onclick="PC.Quotes.showBreakdownHelp()" style="display:none">
                  <i class="fa-solid fa-lightbulb"></i> Explicação detalhada deste preço
                </button>
              </div>
            </div>

          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="quote-modal-cancel">Cancelar</button>
            <button class="btn btn-primary" id="quote-modal-save">
              <i class="fa-solid fa-check"></i> Salvar Orçamento
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    setTimeout(() => document.getElementById('quote-modal')?.classList.add('show'), 10);

    bindModalEvents(prods, svcs);
    renderItemsList();
    calcQuoteLive();
  }

  function bindModalEvents(prods, svcs) {
    const close = () => {
      const m = document.getElementById('quote-modal');
      if (m) {
        m.classList.remove('show');
        setTimeout(() => m.remove(), 200);
      }
    };

    document.getElementById('quote-modal-close')?.addEventListener('click', close);
    document.getElementById('quote-modal-cancel')?.addEventListener('click', close);

    // Mode Buttons
    const btnSvc = document.getElementById('btn-qtype-service');
    const btnItm = document.getElementById('btn-qtype-items');
    const panSvc = document.getElementById('panel-quote-service');
    const panItm = document.getElementById('panel-quote-items');

    btnSvc?.addEventListener('click', () => {
      _quoteType = 'service';
      btnSvc.classList.add('active');
      btnItm.classList.remove('active');
      panSvc.classList.remove('hidden');
      panItm.classList.add('hidden');
      calcQuoteLive();
    });

    btnItm?.addEventListener('click', () => {
      _quoteType = 'items';
      btnItm.classList.add('active');
      btnSvc.classList.remove('active');
      panItm.classList.remove('hidden');
      panSvc.classList.add('hidden');
      calcQuoteLive();
    });

    // Linked Profit inputs (Lucro R$ <-> Margem %)
    const inpProfitVal = document.getElementById('qsc-profit-val');
    const inpProfitPct = document.getElementById('qsc-profit-pct');

    inpProfitVal?.addEventListener('input', () => {
      _lastProfitTyped = 'nominal';
      calcQuoteLive();
    });

    inpProfitPct?.addEventListener('input', () => {
      _lastProfitTyped = 'percent';
      calcQuoteLive();
    });

    // Inputs in Service/Reforma mode
    const svcInputs = [
      'qsc-materials', 'qsc-labor', 'qsc-disp', 'qsc-food', 'qsc-equipment', 'qsc-other',
      'qsc-fixed-val', 'qsc-card-rate', 'qsc-tax-rate', 'qsc-cash-discount'
    ];
    svcInputs.forEach(id => document.getElementById(id)?.addEventListener('input', calcQuoteLive));

    // Inputs in Items mode
    ['qi-shipping', 'qi-discount'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', calcQuoteLive);
    });

    document.getElementById('qi-add-manual-btn')?.addEventListener('click', () => {
      _quoteItems.push({ name: '', qty: 1, unitPrice: 0, unitCost: 0, total: 0 });
      renderItemsList();
      calcQuoteLive();
    });

    document.getElementById('qi-pick-prod')?.addEventListener('click', () => {
      if (!prods.length) { UI().toast('Nenhum produto cadastrado.', 'info'); return; }
      showCatalogPicker('Produtos', prods, 'product');
    });

    document.getElementById('qi-pick-svc')?.addEventListener('click', () => {
      if (!svcs.length) { UI().toast('Nenhum serviço cadastrado.', 'info'); return; }
      showCatalogPicker('Serviços', svcs, 'service');
    });

    document.getElementById('quote-modal-save')?.addEventListener('click', saveQuote);
  }

  function showCatalogPicker(title, list, itemType) {
    const pickerHtml = `
      <div class="modal-overlay show" id="picker-modal" style="z-index:1100">
        <div class="modal">
          <div class="modal-header">
            <div class="modal-title"><i class="fa-solid fa-list"></i> Escolha um item de ${title}</div>
            <button class="modal-close" onclick="document.getElementById('picker-modal').remove()"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body" style="max-height:60vh;overflow-y:auto">
            <div class="item-list">
              ${list.map(it => {
                const calcResult = itemType === 'product' ? Calc().calcProduct(it, _settings) : Calc().calcService(it, _settings);
                return `
                  <div class="item-row" style="cursor:pointer;grid-template-columns:1fr auto;align-items:center;padding:12px 16px" onclick="PC.Quotes.pickItem('${it.id}', '${itemType}')">
                    <div>
                      <strong style="color:var(--text-primary)">${it.name}</strong>
                      <div style="font-size:0.75rem;color:var(--text-muted)">${it.category || 'Geral'}</div>
                    </div>
                    <div style="text-align:right">
                      <strong style="color:var(--accent-light)">${Fmt().currency(calcResult.suggestedPrice)}</strong>
                      <div style="font-size:0.72rem;color:var(--text-muted)">Custo: ${Fmt().currency(calcResult.cost)}</div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', pickerHtml);
  }

  function pickItem(id, itemType) {
    const it = S().getById(_userId, itemType === 'product' ? 'products' : 'services', id);
    if (it) {
      const calcResult = itemType === 'product' ? Calc().calcProduct(it, _settings) : Calc().calcService(it, _settings);
      _quoteItems.push({
        name: it.name,
        qty: 1,
        unitPrice: parseFloat(calcResult.suggestedPrice.toFixed(2)),
        unitCost: parseFloat((calcResult.cost || 0).toFixed(2)),
        total: parseFloat(calcResult.suggestedPrice.toFixed(2))
      });
      renderItemsList();
      calcQuoteLive();
    }
    document.getElementById('picker-modal')?.remove();
  }

  function renderItemsList() {
    const container = document.getElementById('qi-items-list');
    if (!container) return;
    container.innerHTML = '';

    _quoteItems.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.style.gridTemplateColumns = '2.5fr 1fr 1.2fr 1.2fr auto';
      row.dataset.idx = idx;
      row.innerHTML = `
        <div>
          <label>Item / Etapa</label>
          <input type="text" class="form-control qi-name" placeholder="Ex: Piso porcelanato, Troca de fiação..." value="${item.name||''}">
        </div>
        <div>
          <label>Qtd.</label>
          <input type="number" class="form-control qi-qty" placeholder="1" min="0.1" step="1" value="${item.qty||1}">
        </div>
        <div>
          <label>Preço Unit. (R$)</label>
          <input type="number" class="form-control qi-price" placeholder="0,00" min="0" step="1" value="${item.unitPrice||''}">
        </div>
        <div>
          <label>Subtotal (R$)</label>
          <input type="text" class="form-control qi-total" readonly value="${Fmt().currency((item.qty||1) * (item.unitPrice||0))}">
        </div>
        <button type="button" class="btn btn-danger btn-sm" style="align-self:flex-end" title="Remover Item">
          <i class="fa-solid fa-xmark"></i>
        </button>
      `;

      container.appendChild(row);

      row.querySelector('.qi-name')?.addEventListener('input', e => {
        _quoteItems[idx].name = e.target.value;
      });

      row.querySelector('.qi-qty')?.addEventListener('input', e => {
        const q = parseFloat(e.target.value) || 0;
        _quoteItems[idx].qty = q;
        const tot = q * (_quoteItems[idx].unitPrice || 0);
        row.querySelector('.qi-total').value = Fmt().currency(tot);
        calcQuoteLive();
      });

      row.querySelector('.qi-price')?.addEventListener('input', e => {
        const p = parseFloat(e.target.value) || 0;
        _quoteItems[idx].unitPrice = p;
        const tot = (_quoteItems[idx].qty || 1) * p;
        row.querySelector('.qi-total').value = Fmt().currency(tot);
        calcQuoteLive();
      });

      row.querySelector('button')?.addEventListener('click', () => {
        _quoteItems.splice(idx, 1);
        renderItemsList();
        calcQuoteLive();
      });
    });
  }

  function getLiveCalculation() {
    const taxRateDefault = Calc().getTaxRate(_settings);

    if (_quoteType === 'service') {
      // Modo Reforma / Serviço sob medida
      const mat   = parseFloat(document.getElementById('qsc-materials')?.value)  || 0;
      const labor = parseFloat(document.getElementById('qsc-labor')?.value)      || 0;
      const disp  = parseFloat(document.getElementById('qsc-disp')?.value)       || 0;
      const food  = parseFloat(document.getElementById('qsc-food')?.value)       || 0;
      const equip = parseFloat(document.getElementById('qsc-equipment')?.value)  || 0;
      const other = parseFloat(document.getElementById('qsc-other')?.value)      || 0;

      const directCost = mat + labor + disp + food + equip + other;

      // Subtotal label
      const subEl = document.getElementById('qsc-subtotal-direct');
      if (subEl) subEl.textContent = Fmt().currency(directCost);

      const fixedVal = parseFloat(document.getElementById('qsc-fixed-val')?.value) || 0;
      const cardRate = parseFloat(document.getElementById('qsc-card-rate')?.value) ?? 3.5;
      const taxRate  = parseFloat(document.getElementById('qsc-tax-rate')?.value)  ?? taxRateDefault;
      const cashDisc = parseFloat(document.getElementById('qsc-cash-discount')?.value) || 5;

      const profitVal = parseFloat(document.getElementById('qsc-profit-val')?.value) || 0;
      const profitPct = parseFloat(document.getElementById('qsc-profit-pct')?.value) || 0;

      const extra = {
        hasDetailedNominals: true,
        nominalCosts: { materials: mat, labor, displacement: disp, food, other: equip + other },
        fixedExpenseNominal: fixedVal,
        desiredProfitNominal: profitVal,
        desiredProfitType: _lastProfitTyped === 'percent' ? 'percent' : 'nominal'
      };

      const marginToUse = _lastProfitTyped === 'percent' ? profitPct : 0;
      const r = Calc().price(directCost, taxRate, 0, cardRate, marginToUse, extra);

      r.cost = directCost;
      r.directCost = directCost;
      r.materialsCost = mat;
      r.laborCost = labor;
      r.displacementCost = disp;
      r.foodCost = food;
      r.equipmentCost = equip;
      r.otherCost = other;
      r.fixedExpenseNominal = fixedVal;
      r.fixedExpenses = fixedVal;
      r.variableExpensesRate = cardRate;
      r.taxRate = taxRate;

      // Preço com desconto à vista (Pix)
      r.cashPrice = r.suggestedPrice * (1 - cashDisc / 100);

      // Keep linked inputs updated
      if (_lastProfitTyped === 'nominal' && r.suggestedPrice > 0) {
        const pctEl = document.getElementById('qsc-profit-pct');
        if (pctEl && document.activeElement !== pctEl) {
          pctEl.value = r.netMargin.toFixed(1);
        }
      } else if (_lastProfitTyped === 'percent' && r.suggestedPrice > 0) {
        const valEl = document.getElementById('qsc-profit-val');
        if (valEl && document.activeElement !== valEl) {
          valEl.value = r.netProfit.toFixed(2);
        }
      }

      return r;
    } else {
      // Modo Lista de Itens
      let subtotal = 0;
      let totalCost = 0;
      _quoteItems.forEach(it => {
        const q = parseFloat(it.qty) || 0;
        const p = parseFloat(it.unitPrice) || 0;
        const c = parseFloat(it.unitCost) || 0;
        subtotal += (q * p);
        totalCost += (q * c);
      });

      const shipping = parseFloat(document.getElementById('qi-shipping')?.value) || 0;
      const discount = parseFloat(document.getElementById('qi-discount')?.value) || 0;

      const total = Math.max(0, subtotal + shipping - discount);
      const profit = Math.max(0, total - totalCost);
      const margin = total > 0 ? (profit / total) * 100 : 0;

      return {
        suggestedPrice: total,
        cost: totalCost,
        fixedExpenses: 0,
        taxes: 0,
        variableExpenses: 0,
        netProfit: profit,
        netMargin: margin,
        cashPrice: total,
        subtotal,
        shipping,
        discount
      };
    }
  }

  function calcQuoteLive() {
    const r = getLiveCalculation();
    const F = Fmt();

    const price = r.suggestedPrice || 0;
    const profit = r.netProfit || 0;
    const margin = r.netMargin || 0;

    const elPrice = document.getElementById('qres-price');
    const elCash  = document.getElementById('qres-cash-price');
    const elNetV  = document.getElementById('qres-net-val');
    const elNetP  = document.getElementById('qres-net-pct');

    if (elPrice) elPrice.textContent = F.currency(price);
    if (elCash)  elCash.textContent  = `À vista no Pix: ${F.currency(r.cashPrice || price)}`;
    if (elNetV)  elNetV.textContent  = F.currency(profit);
    if (elNetP)  elNetP.textContent  = `${margin.toFixed(1)}% margem limpa`;

    // Legend
    const taxesAndFees = (r.taxes || 0) + (r.variableExpenses || 0);
    const legDir = document.getElementById('qres-leg-direct');
    const legFix = document.getElementById('qres-leg-fixed');
    const legTax = document.getElementById('qres-leg-tax');
    const legPrf = document.getElementById('qres-leg-profit');

    if (legDir) legDir.textContent = F.currency(r.cost);
    if (legFix) legFix.textContent = F.currency(r.fixedExpenses || 0);
    if (legTax) legTax.textContent = F.currency(taxesAndFees);
    if (legPrf) legPrf.textContent = F.currency(profit);

    // Visual proportional bar
    if (price > 0) {
      const pDirect = Math.max(0, (r.cost / price) * 100);
      const pFixed  = Math.max(0, ((r.fixedExpenses || 0) / price) * 100);
      const pTax    = Math.max(0, (taxesAndFees / price) * 100);
      const pProfit = Math.max(0, (profit / price) * 100);

      document.getElementById('qbar-direct').style.width = `${pDirect.toFixed(1)}%`;
      document.getElementById('qbar-fixed').style.width  = `${pFixed.toFixed(1)}%`;
      document.getElementById('qbar-tax').style.width    = `${pTax.toFixed(1)}%`;
      document.getElementById('qbar-profit').style.width = `${pProfit.toFixed(1)}%`;
    }

    const briefEl = document.getElementById('qres-didactic-brief');
    const btnEl   = document.getElementById('qres-didactic-btn');
    if (price <= 0) {
      if (briefEl) briefEl.textContent = 'Preencha os dados da reforma acima para calcular.';
      if (btnEl) btnEl.style.display = 'none';
      _currentQuoteBreakdownHtml = '';
    } else {
      if (briefEl) briefEl.innerHTML = `Ao cobrar <strong>${Fmt().currency(price)}</strong>, você tem <strong>${Fmt().currency(profit)}</strong> de lucro limpo.`;
      if (btnEl) btnEl.style.display = 'inline-flex';
      _currentQuoteBreakdownHtml = `
        <div style="line-height:1.75">
          <p style="margin-bottom:12px;font-size:0.95rem">Ao cobrar <strong>${Fmt().currency(price)}</strong> do cliente nesta reforma:</p>
          <ul style="padding-left:18px;margin-bottom:14px">
            <li><strong>${Fmt().currency(r.cost)}</strong> cobrem seus custos diretos (materiais, ajudantes, combustível, alimentação).</li>
            <li><strong>${Fmt().currency(r.fixedExpenses || 0)}</strong> cobrem as contas fixas da sua empresa.</li>
            <li><strong>${Fmt().currency(taxesAndFees)}</strong> pagam taxas de cartão e impostos.</li>
            <li><strong style="color:var(--success)">${Fmt().currency(profit)} é o seu LUCRO LIMPO livre no bolso! (${Fmt().percent(margin)})</strong></li>
          </ul>
        </div>
      `;
    }
  }

  function saveQuote() {
    const clientName = document.getElementById('q-client-name')?.value?.trim();
    if (!clientName) {
      UI().toast('Informe o nome do cliente.', 'error');
      return;
    }

    const r = getLiveCalculation();
    if (!r || !r.suggestedPrice) {
      UI().toast('Informe os valores para calcular o orçamento.', 'error');
      return;
    }

    const existing = _editingId ? S().getById(_userId, 'quotes', _editingId) : null;
    const nextNumber = existing?.quoteNumber || ('ORC-' + String(_items.length + 1).padStart(3, '0'));

    let quoteData = {
      id:              _editingId || S().generateId(),
      quoteNumber:     nextNumber,
      quoteType:       _quoteType,
      clientName,
      clientPhone:     document.getElementById('q-client-phone')?.value?.trim() || '',
      clientEmail:     document.getElementById('q-client-email')?.value?.trim() || '',
      clientAddress:   document.getElementById('q-client-addr')?.value?.trim() || '',
      total:           parseFloat(r.suggestedPrice.toFixed(2)),
      cashPrice:       parseFloat((r.cashPrice || r.suggestedPrice).toFixed(2)),
      estimatedCost:   parseFloat(r.cost.toFixed(2)),
      estimatedProfit: parseFloat(r.netProfit.toFixed(2)),
      desiredMargin:   parseFloat(r.netMargin.toFixed(1)),
      paymentTerms:    document.getElementById('q-payment-terms')?.value?.trim() || 'À combinar',
      validityDays:    parseInt(document.getElementById('q-validity')?.value) || 15,
      deliveryTime:    document.getElementById('q-delivery-time')?.value?.trim() || 'A combinar',
      status:          document.getElementById('q-status')?.value || 'pending',
      notes:           document.getElementById('q-notes')?.value?.trim() || '',
      createdAt:       existing?.createdAt || new Date().toISOString()
    };

    if (_quoteType === 'service') {
      const mat   = parseFloat(document.getElementById('qsc-materials')?.value)  || 0;
      const labor = parseFloat(document.getElementById('qsc-labor')?.value)      || 0;
      const disp  = parseFloat(document.getElementById('qsc-disp')?.value)       || 0;
      const food  = parseFloat(document.getElementById('qsc-food')?.value)       || 0;
      const equip = parseFloat(document.getElementById('qsc-equipment')?.value)  || 0;
      const other = parseFloat(document.getElementById('qsc-other')?.value)      || 0;

      quoteData = {
        ...quoteData,
        title:                document.getElementById('qs-title')?.value?.trim() || 'Reforma / Serviço sob Medida',
        description:          document.getElementById('qs-desc')?.value?.trim() || '',
        materialsDescription: document.getElementById('qs-materials-desc')?.value?.trim() || '',
        nominalCosts: {
          materials: mat,
          labor,
          displacement: disp,
          food,
          equipment: equip,
          other
        },
        fixedExpenseNominal:  parseFloat(document.getElementById('qsc-fixed-val')?.value) || 0,
        variableExpensesRate: parseFloat(document.getElementById('qsc-card-rate')?.value) || 0,
        taxRate:              parseFloat(document.getElementById('qsc-tax-rate')?.value)  || 0,
        cashDiscountPct:      parseFloat(document.getElementById('qsc-cash-discount')?.value) || 5,
        desiredProfitNominal: r.netProfit,
        desiredProfitType:    _lastProfitTyped
      };
    } else {
      const validItems = _quoteItems.filter(i => i.name && (parseFloat(i.unitPrice) || 0) > 0);
      quoteData = {
        ...quoteData,
        title:        'Orçamento de Produtos e Serviços',
        items:        validItems,
        subtotal:     r.subtotal,
        shippingCost: r.shipping,
        discountVal:  r.discount
      };
    }

    S().save(_userId, 'quotes', quoteData);
    load();

    const modal = document.getElementById('quote-modal');
    if (modal) {
      modal.classList.remove('show');
      setTimeout(() => modal.remove(), 200);
    }

    renderTable(
      document.getElementById('quote-search')?.value || '',
      document.getElementById('quote-status-filter')?.value || ''
    );

    UI().toast(_editingId ? 'Orçamento atualizado!' : 'Orçamento criado com sucesso!', 'success');
    _editingId = null;
    _quoteItems = [];
  }

  function openEdit(id) { openModal(id); }

  function remove(id) {
    if (!confirm('Excluir este orçamento?')) return;
    S().remove(_userId, 'quotes', id);
    load();
    renderTable(
      document.getElementById('quote-search')?.value || '',
      document.getElementById('quote-status-filter')?.value || ''
    );
    UI().toast('Orçamento excluído.', 'info');
  }

  /* ─── Enviar via WhatsApp ─── */
  function openWhatsApp(id) {
    const q = S().getById(_userId, 'quotes', id);
    if (!q) return;

    const bizName = _settings.businessName || 'Preço Certo';

    let msg = `Olá *${q.clientName}*!\n`;
    msg += `Aqui é da *${bizName}*. Segue a proposta do seu orçamento:\n\n`;
    msg += `📄 *Orçamento nº:* #${q.quoteNumber}\n`;

    if (q.quoteType === 'service') {
      msg += `🛠️ *Serviço / Reforma:* *${q.title || 'Reforma'}*\n\n`;
      if (q.description) {
        msg += `📋 *Escopo dos Serviços:*\n${q.description}\n\n`;
      }
      if (q.materialsDescription) {
        msg += `🧱 *Materiais:* ${q.materialsDescription}\n\n`;
      }
    } else {
      const itemsText = (q.items || []).map(i => `• ${i.qty}x ${i.name} - ${Fmt().currency(i.qty * i.unitPrice)}`).join('\n');
      msg += `📋 *Itens:*\n${itemsText}\n\n`;
      if (q.shippingCost > 0) msg += `🚗 *Frete/Deslocamento:* ${Fmt().currency(q.shippingCost)}\n`;
      if (q.discountVal > 0) msg += `🏷️ *Desconto:* -${Fmt().currency(q.discountVal)}\n`;
    }

    msg += `💰 *VALOR TOTAL:* *${Fmt().currency(q.total)}*\n`;
    if (q.cashPrice && q.cashPrice < q.total) {
      msg += `💵 *À vista no Pix com desconto:* *${Fmt().currency(q.cashPrice)}*\n`;
    }
    msg += `\n💳 *Condições de Pagamento:* ${q.paymentTerms || 'À combinar'}\n`;
    msg += `⏱️ *Prazo de Execução:* ${q.deliveryTime || 'A combinar'}\n`;
    msg += `📅 *Validade da Proposta:* ${q.validityDays || 15} dias\n`;

    if (q.notes) {
      msg += `\nℹ️ *Garantia & Termos:* ${q.notes}\n`;
    }

    msg += `\nFicamos à disposição para esclarecer qualquer dúvida e iniciar os trabalhos!`;

    const cleanPhone = (q.clientPhone || '').replace(/\D/g, '');
    const url = cleanPhone ? `https://wa.me/55${cleanPhone}?text=${encodeURIComponent(msg)}` : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;

    window.open(url, '_blank');
  }

  /* ─── Gerar PDF do Orçamento ─── */
  function generatePDF(id) {
    const q = S().getById(_userId, 'quotes', id);
    if (!q) return;
    Exp().quoteToPDF(q, _settings, _settings.businessName);
  }

  /* ─── Visualização da Proposta em Modal ─── */
  function openView(id) {
    const q = S().getById(_userId, 'quotes', id);
    if (!q) return;

    const biz = _settings.businessName || 'Preço Certo';

    const modalHtml = `
      <div class="modal-overlay show" id="view-quote-modal">
        <div class="modal modal-lg">
          <div class="modal-header">
            <div class="modal-title"><i class="fa-solid fa-file-invoice"></i> Orçamento #${q.quoteNumber} — Proposta Comercial</div>
            <button class="modal-close" onclick="document.getElementById('view-quote-modal').remove()"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body" style="padding:28px">
            
            <!-- Header Proposta -->
            <div style="display:flex;justify-content:space-between;border-bottom:2px solid var(--border);padding-bottom:18px;margin-bottom:20px;flex-wrap:wrap;gap:12px">
              <div>
                <h3 style="color:var(--accent-light);font-size:1.4rem;font-weight:800">${biz}</h3>
                <div style="color:var(--text-muted);font-size:0.85rem">Responsável Técnico: ${_settings.userName || '—'}</div>
              </div>
              <div style="text-align:right">
                <div style="font-size:1.1rem;font-weight:700">Proposta #${q.quoteNumber}</div>
                <div style="font-size:0.8rem;color:var(--text-muted)">Emitido em: ${new Date(q.createdAt).toLocaleDateString('pt-BR')}</div>
                <div style="margin-top:6px">${getStatusBadge(q.status)}</div>
              </div>
            </div>

            <!-- Dados Cliente & Obra -->
            <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:var(--r-md);padding:14px 18px;margin-bottom:20px">
              <strong style="color:var(--text-primary);display:block;margin-bottom:6px">Dados do Cliente & Local da Execução:</strong>
              <div style="font-size:0.95rem;color:var(--text-primary)"><strong>${q.clientName}</strong></div>
              ${q.clientPhone ? `<div style="font-size:0.82rem;color:var(--text-secondary)"><i class="fa-brands fa-whatsapp"></i> ${q.clientPhone}</div>` : ''}
              ${q.clientEmail ? `<div style="font-size:0.82rem;color:var(--text-secondary)"><i class="fa-solid fa-envelope"></i> ${q.clientEmail}</div>` : ''}
              ${q.clientAddress ? `<div style="font-size:0.82rem;color:var(--text-secondary)"><i class="fa-solid fa-location-dot"></i> Local: ${q.clientAddress}</div>` : ''}
            </div>

            <!-- Conteúdo Conforme o Tipo -->
            ${q.quoteType === 'service' ? `
              <div style="margin-bottom:24px">
                <div style="font-size:1.15rem;font-weight:700;color:var(--text-primary);margin-bottom:8px">
                  <i class="fa-solid fa-hammer" style="color:var(--accent-light);margin-right:6px"></i> ${q.title || 'Reforma / Serviço'}
                </div>
                ${q.description ? `
                  <div style="background:var(--bg-tertiary);border:1px solid var(--border);border-radius:var(--r-md);padding:14px 18px;margin-bottom:12px;font-size:0.875rem;color:var(--text-secondary);white-space:pre-line">
                    <strong style="color:var(--text-primary);display:block;margin-bottom:4px">Escopo dos Trabalhos Inclusos:</strong>
                    ${q.description}
                  </div>
                ` : ''}
                ${q.materialsDescription ? `
                  <div style="font-size:0.85rem;color:var(--text-muted);margin-bottom:14px">
                    🧱 <strong>Materiais:</strong> ${q.materialsDescription}
                  </div>
                ` : ''}
              </div>
            ` : `
              <div class="table-wrap mb-20">
                <table>
                  <thead>
                    <tr>
                      <th>Item / Descrição</th>
                      <th style="text-align:center">Qtd.</th>
                      <th style="text-align:right">Preço Unit.</th>
                      <th style="text-align:right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${(q.items || []).map(it => `
                      <tr>
                        <td class="text-primary"><strong>${it.name}</strong></td>
                        <td style="text-align:center">${it.qty}</td>
                        <td style="text-align:right">${Fmt().currency(it.unitPrice)}</td>
                        <td style="text-align:right;font-weight:700">${Fmt().currency(it.qty * it.unitPrice)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}

            <!-- Total Box -->
            <div style="background:linear-gradient(135deg, rgba(124,58,237,0.12) 0%, rgba(79,70,229,0.08) 100%);border:1px solid var(--border-accent);border-radius:var(--r-md);padding:16px 20px;display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;flex-wrap:wrap;gap:12px">
              <div>
                <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);text-transform:uppercase">Valor Total da Proposta</div>
                <div style="font-size:1.8rem;font-weight:900;color:var(--accent-light)">${Fmt().currency(q.total)}</div>
                ${q.cashPrice && q.cashPrice < q.total ? `
                  <div style="font-size:0.85rem;color:var(--success);font-weight:600">À vista no Pix: ${Fmt().currency(q.cashPrice)}</div>
                ` : ''}
              </div>

              <!-- Privado do Empreendedor -->
              <div style="text-align:right;background:rgba(0,0,0,0.25);padding:10px 14px;border-radius:var(--r-md);border:1px dashed rgba(16,185,129,0.3)">
                <div style="font-size:0.7rem;font-weight:700;color:var(--success);text-transform:uppercase"><i class="fa-solid fa-lock"></i> Seu Lucro Limpo Estimado</div>
                <div style="font-size:1.2rem;font-weight:800;color:var(--success)">${Fmt().currency(q.estimatedProfit || 0)}</div>
                <div style="font-size:0.7rem;color:var(--text-muted)">Margem: ${q.desiredMargin || 0}%</div>
              </div>
            </div>

            <!-- Condições -->
            <div style="font-size:0.85rem;color:var(--text-secondary);line-height:1.7">
              <div>💳 <strong>Condições de Pagamento:</strong> ${q.paymentTerms || 'A combinar'}</div>
              <div>⏱️ <strong>Prazo de Execução:</strong> ${q.deliveryTime || 'A combinar'}</div>
              <div>📅 <strong>Validade da Proposta:</strong> ${q.validityDays || 15} dias</div>
              ${q.notes ? `<div style="margin-top:6px">🛡️ <strong>Garantia & Termos:</strong> ${q.notes}</div>` : ''}
            </div>

          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" onclick="document.getElementById('view-quote-modal').remove()">Fechar</button>
            <button class="btn btn-ghost btn-sm" onclick="document.getElementById('view-quote-modal').remove(); PC.Quotes.sendToFinance('${q.id}')" style="color:var(--warning)"><i class="fa-solid fa-cash-register"></i> Lançar no Caixa</button>
            <button class="btn btn-success btn-sm" onclick="PC.Quotes.openWhatsApp('${q.id}')"><i class="fa-brands fa-whatsapp"></i> Enviar WhatsApp</button>
            <button class="btn btn-primary btn-sm" onclick="PC.Quotes.generatePDF('${q.id}')"><i class="fa-solid fa-file-pdf"></i> Baixar PDF</button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  function sendToFinance(id) {
    const q = S().getById(_userId, 'quotes', id);
    if (!q) return;
    if (window.PC && window.PC.Finance && window.PC.Finance.addFromQuote) {
      window.PC.Finance.addFromQuote(q);
    } else {
      UI().toast('Módulo Financeiro não disponível.', 'error');
    }
  }

  function showBreakdownHelp() {
    if (!_currentQuoteBreakdownHtml) return;
    UI().help('💡 Resumo Financeiro da Reforma', _currentQuoteBreakdownHtml);
  }

  return {
    init,
    refresh,
    render,
    openEdit,
    remove,
    pickItem,
    openWhatsApp,
    generatePDF,
    openView,
    sendToFinance,
    showBreakdownHelp
  };

})();
