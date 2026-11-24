/* =====================================================
   PREÇO CERTO — Módulo Financeiro & Livro Caixa
   Controle de Receitas, Despesas, Ferramentas e Retiradas
   Inspirado no fluxo ágil do EletricPro
   ===================================================== */
window.PC = window.PC || {};

window.PC.Finance = (function () {

  const S    = () => window.PC.Storage;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;
  const Exp  = () => window.PC.Export;

  let _userId    = null;
  let _settings  = {};
  let _entries   = [];
  let _editingId = null;

  function init(userId, settings) {
    _userId   = userId;
    _settings = settings || {};
  }

  function load() {
    _entries = S().getAll(_userId, 'finance') || [];
    // Ordenar por data decrescente
    _entries.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
  }

  function refresh(settings) {
    _settings = settings || {};
  }

  /* ════════════════════════════════════════════════
     RENDERIZAÇÃO PRINCIPAL
  ════════════════════════════════════════════════ */
  function render(container) {
    load();

    const hourlyCfg = _settings.hourlyRateConfig || {};
    const metaRenda = hourlyCfg.incomeGoal || _settings.monthlyRevenue || 3000;

    const totalReceitas = _entries.filter(e => e.type === 'receita').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalDespesas = _entries.filter(e => e.type === 'despesa').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalMateriais = _entries.filter(e => e.type === 'material').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalFerramentas = _entries.filter(e => e.type === 'ferramenta').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalRetiradas = _entries.filter(e => e.type === 'retirada').reduce((s, e) => s + (Number(e.amount) || 0), 0);

    const saidasTotais = totalDespesas + totalMateriais + totalFerramentas + totalRetiradas;
    const saldoCaixa   = totalReceitas - saidasTotais;

    const pctMeta = metaRenda > 0 ? Math.min(100, (totalReceitas / metaRenda) * 100) : 0;

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-wallet" style="color:var(--accent-light)"></i> Financeiro & Livro Caixa</h2>
            <p>Monitore suas entradas de serviços elétricos, compras de materiais, ferramentas e suas retiradas</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-ghost btn-sm" id="fin-print"><i class="fa-solid fa-print"></i> Imprimir Extrato</button>
            <button class="btn btn-primary" id="fin-add-btn"><i class="fa-solid fa-plus"></i> Novo Lançamento</button>
          </div>
        </div>

        <!-- Painel de KPIs / Métricas -->
        <div class="stats-grid mb-20">
          <div class="stat-card info">
            <div class="stat-header">
              <span class="stat-label">Meta de Faturamento</span>
              <div class="stat-icon blue"><i class="fa-solid fa-bullseye"></i></div>
            </div>
            <div class="stat-value">${Fmt().currency(metaRenda)}</div>
            <div class="stat-sub">Progresso: <strong>${pctMeta.toFixed(1)}% atingido</strong></div>
            <div class="progress mt-8">
              <div class="progress-bar ${pctMeta >= 100 ? 'success' : ''}" style="width:${pctMeta}%"></div>
            </div>
          </div>

          <div class="stat-card success">
            <div class="stat-header">
              <span class="stat-label">Receitas Recebidas</span>
              <div class="stat-icon green"><i class="fa-solid fa-arrow-trend-up"></i></div>
            </div>
            <div class="stat-value" style="color:var(--success)">${Fmt().currency(totalReceitas)}</div>
            <div class="stat-sub">${_entries.filter(e => e.type === 'receita').length} entrada(s) de serviços</div>
          </div>

          <div class="stat-card danger">
            <div class="stat-header">
              <span class="stat-label">Saídas & Despesas</span>
              <div class="stat-icon red"><i class="fa-solid fa-arrow-trend-down"></i></div>
            </div>
            <div class="stat-value" style="color:var(--danger)">${Fmt().currency(saidasTotais)}</div>
            <div class="stat-sub">Despesas, ferramentas e retiradas</div>
          </div>

          <div class="stat-card ${saldoCaixa >= 0 ? 'success' : 'warning'}">
            <div class="stat-header">
              <span class="stat-label">Saldo em Caixa</span>
              <div class="stat-icon ${saldoCaixa >= 0 ? 'green' : 'yellow'}"><i class="fa-solid fa-scale-balanced"></i></div>
            </div>
            <div class="stat-value ${saldoCaixa >= 0 ? 'text-success' : 'text-danger'}">${Fmt().currency(saldoCaixa)}</div>
            <div class="stat-sub">${saldoCaixa >= 0 ? 'Caixa positivo no período' : 'Atenção: saldo negativo'}</div>
          </div>
        </div>

        <!-- Subcards de detalhamento rápido -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:20px">
          <div class="card" style="padding:14px;display:flex;align-items:center;gap:12px">
            <div class="stat-icon purple" style="width:36px;height:36px"><i class="fa-solid fa-screwdriver-wrench"></i></div>
            <div>
              <small class="muted">Ferramentas & EPIs</small>
              <strong style="display:block;font-size:1.05rem;color:var(--text-primary)">${Fmt().currency(totalFerramentas)}</strong>
            </div>
          </div>
          <div class="card" style="padding:14px;display:flex;align-items:center;gap:12px">
            <div class="stat-icon yellow" style="width:36px;height:36px"><i class="fa-solid fa-user-check"></i></div>
            <div>
              <small class="muted">Minhas Retiradas (Salário)</small>
              <strong style="display:block;font-size:1.05rem;color:var(--text-primary)">${Fmt().currency(totalRetiradas)}</strong>
            </div>
          </div>
          <div class="card" style="padding:14px;display:flex;align-items:center;gap:12px">
            <div class="stat-icon blue" style="width:36px;height:36px"><i class="fa-solid fa-box-open"></i></div>
            <div>
              <small class="muted">Materiais Reembolsados</small>
              <strong style="display:block;font-size:1.05rem;color:var(--text-primary)">${Fmt().currency(totalMateriais)}</strong>
            </div>
          </div>
        </div>

        <!-- Barra de busca e filtros -->
        <div class="search-bar">
          <div class="search-input-wrap">
            <i class="fa-solid fa-search"></i>
            <input type="text" id="fin-search" placeholder="Buscar lançamento por descrição ou cliente…">
          </div>
          <select class="filter-select" id="fin-type-filter">
            <option value="">Todos os tipos</option>
            <option value="receita">💰 Receitas de Serviço</option>
            <option value="despesa">🔻 Despesas Operacionais</option>
            <option value="material">📦 Materiais Comprados</option>
            <option value="ferramenta">⚡ Compra de Ferramentas/EPI</option>
            <option value="retirada">👤 Retirada Pessoal (Pró-labore)</option>
          </select>
        </div>

        <!-- Tabela de Lançamentos -->
        <div class="card" id="fin-table-card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Descrição / Serviço</th>
                  <th>Forma / Categoria</th>
                  <th>Valor (R$)</th>
                  <th style="text-align:right">Ações</th>
                </tr>
              </thead>
              <tbody id="fin-tbody"></tbody>
            </table>
          </div>
        </div>

        <div id="fin-empty" class="empty-state hidden">
          <div class="empty-icon"><i class="fa-solid fa-cash-register"></i></div>
          <h3>Nenhum lançamento no caixa</h3>
          <p>Registre os pagamentos recebidos dos seus serviços, compras de materiais e despesas.</p>
          <button class="btn btn-primary" id="fin-add-empty"><i class="fa-solid fa-plus"></i> Fazer Primeiro Lançamento</button>
        </div>
      </div>
    `;

    renderTable('', '');
    bindEvents();
  }

  /* ════════════════════════════════════════════════
     TABELA DE LANÇAMENTOS
  ════════════════════════════════════════════════ */
  function getBadgeType(type) {
    switch (type) {
      case 'receita':
        return '<span class="badge badge-green"><i class="fa-solid fa-arrow-up"></i> Receita</span>';
      case 'despesa':
        return '<span class="badge badge-red"><i class="fa-solid fa-arrow-down"></i> Despesa</span>';
      case 'material':
        return '<span class="badge badge-blue"><i class="fa-solid fa-box"></i> Material</span>';
      case 'ferramenta':
        return '<span class="badge badge-purple"><i class="fa-solid fa-screwdriver-wrench"></i> Ferramenta</span>';
      case 'retirada':
        return '<span class="badge badge-yellow"><i class="fa-solid fa-hand-holding-dollar"></i> Retirada</span>';
      default:
        return `<span class="badge badge-gray">${type}</span>`;
    }
  }

  function renderTable(filter, typeFilter) {
    const tbody = document.getElementById('fin-tbody');
    const empty = document.getElementById('fin-empty');
    const card  = document.getElementById('fin-table-card');
    if (!tbody) return;

    let items = _entries;
    if (filter) {
      const q = filter.toLowerCase();
      items = items.filter(e =>
        (e.description || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q) ||
        (e.paymentMethod || '').toLowerCase().includes(q)
      );
    }
    if (typeFilter) {
      items = items.filter(e => e.type === typeFilter);
    }

    if (!items.length) {
      tbody.innerHTML = '';
      empty?.classList.remove('hidden');
      card?.classList.add('hidden');
      return;
    }
    empty?.classList.add('hidden');
    card?.classList.remove('hidden');

    tbody.innerHTML = items.map(e => {
      const isPositive = e.type === 'receita';
      const dateFmt = e.date ? e.date.split('-').reverse().join('/') : '—';
      const amountVal = Number(e.amount) || 0;

      return `
        <tr>
          <td><span style="font-size:0.85rem;color:var(--text-secondary)">${dateFmt}</span></td>
          <td>${getBadgeType(e.type)}</td>
          <td class="text-primary">
            <strong>${_escHtml(e.description || 'Lançamento')}</strong>
            ${e.quoteId ? '<span class="badge badge-blue" style="font-size:0.65rem;margin-left:6px" title="Importado de Orçamento">#Orçamento</span>' : ''}
          </td>
          <td>
            <span style="font-size:0.85rem;color:var(--text-secondary)">
              ${e.category ? `<i class="fa-solid fa-tag" style="font-size:0.7rem;margin-right:4px"></i>${_escHtml(e.category)}` : ''}
              ${e.paymentMethod ? ` • ${_escHtml(e.paymentMethod)}` : ''}
            </span>
          </td>
          <td>
            <strong style="font-size:0.95rem;color:${isPositive ? 'var(--success)' : 'var(--danger)'}">
              ${isPositive ? '+' : '-'} ${Fmt().currency(amountVal)}
            </strong>
          </td>
          <td style="text-align:right">
            <div class="td-actions" style="justify-content:flex-end">
              <button class="btn btn-ghost btn-sm" onclick="PC.Finance.openEdit('${e.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="PC.Finance.remove('${e.id}')" title="Excluir"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function _escHtml(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ════════════════════════════════════════════════
     MODAL DE LANÇAMENTO
  ════════════════════════════════════════════════ */
  function openModal(id, initialData = null) {
    _editingId = id || null;
    const entry = id ? _entries.find(e => e.id === id) : (initialData || null);

    const today = new Date().toISOString().slice(0, 10);
    const dateVal = entry?.date || today;

    const modalHtml = `
      <div class="modal-overlay" id="fin-modal">
        <div class="modal">
          <div class="modal-header">
            <div class="modal-title">
              <i class="fa-solid fa-cash-register"></i>
              ${id ? 'Editar Lançamento' : 'Novo Lançamento no Caixa'}
            </div>
            <button class="modal-close" id="fin-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group">
                <label>Data *</label>
                <input type="date" class="form-control" id="fe-date" value="${dateVal}">
              </div>

              <div class="form-group">
                <label>Tipo de Lançamento *</label>
                <select class="form-control" id="fe-type">
                  <option value="receita"    ${(entry?.type||'receita')==='receita'?'selected':''}>💰 Receita de Serviço (Entrada)</option>
                  <option value="despesa"    ${entry?.type==='despesa'?'selected':''}>🔻 Despesa Operacional (Saída)</option>
                  <option value="material"   ${entry?.type==='material'?'selected':''}>📦 Material Comprado (Reembolso)</option>
                  <option value="ferramenta" ${entry?.type==='ferramenta'?'selected':''}>⚡ Compra de Ferramenta / EPI</option>
                  <option value="retirada"   ${entry?.type==='retirada'?'selected':''}>👤 Retirada Pessoal / Pró-labore</option>
                </select>
              </div>

              <div class="form-group col-span-2">
                <label>Valor (R$) *</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control" id="fe-amount" placeholder="0,00" min="0.01" step="0.01" value="${entry?.amount || ''}">
                </div>
              </div>

              <div class="form-group col-span-2">
                <label>Descrição do Lançamento *</label>
                <input type="text" class="form-control" id="fe-desc"
                  placeholder="Ex: Troca de tomada e disjuntor — Casa Sr. Carlos"
                  value="${entry?.description || ''}">
              </div>

              <div class="form-group">
                <label>Categoria</label>
                <input type="text" class="form-control" id="fe-cat"
                  placeholder="Ex: Instalação, Combustível, EPI, Peças"
                  value="${entry?.category || ''}">
              </div>

              <div class="form-group">
                <label>Forma de Pagamento</label>
                <select class="form-control" id="fe-payment">
                  <option value="Pix"       ${(entry?.paymentMethod||'Pix')==='Pix'?'selected':''}>⚡ Pix</option>
                  <option value="Dinheiro"  ${entry?.paymentMethod==='Dinheiro'?'selected':''}>💵 Dinheiro em Espécie</option>
                  <option value="Cartão Débito"  ${entry?.paymentMethod==='Cartão Débito'?'selected':''}>💳 Cartão de Débito</option>
                  <option value="Cartão Crédito" ${entry?.paymentMethod==='Cartão Crédito'?'selected':''}>💳 Cartão de Crédito</option>
                  <option value="Transferência"  ${entry?.paymentMethod==='Transferência'?'selected':''}>🏦 Transferência Bancária</option>
                  <option value="Outro"     ${entry?.paymentMethod==='Outro'?'selected':''}>Outro</option>
                </select>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="fin-modal-cancel">Cancelar</button>
            <button class="btn btn-primary" id="fin-modal-save"><i class="fa-solid fa-check"></i> Salvar Lançamento</button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    setTimeout(() => document.getElementById('fin-modal')?.classList.add('show'), 10);

    const closeModal = () => {
      const m = document.getElementById('fin-modal');
      if (m) {
        m.classList.remove('show');
        setTimeout(() => m.remove(), 200);
      }
    };

    document.getElementById('fin-modal-close')?.addEventListener('click', closeModal);
    document.getElementById('fin-modal-cancel')?.addEventListener('click', closeModal);
    document.getElementById('fin-modal-save')?.addEventListener('click', saveEntry);
  }

  function saveEntry() {
    const date   = document.getElementById('fe-date')?.value;
    const type   = document.getElementById('fe-type')?.value;
    const amount = parseFloat(document.getElementById('fe-amount')?.value) || 0;
    const desc   = document.getElementById('fe-desc')?.value?.trim();
    const cat    = document.getElementById('fe-cat')?.value?.trim();
    const paymentMethod = document.getElementById('fe-payment')?.value;

    if (!desc) {
      UI().toast('Informe a descrição do lançamento.', 'error');
      return;
    }
    if (amount <= 0) {
      UI().toast('Informe um valor válido maior que zero.', 'error');
      return;
    }

    const item = {
      id:            _editingId || S().generateId(),
      date:          date || new Date().toISOString().slice(0, 10),
      type:          type || 'receita',
      amount,
      description:   desc,
      category:      cat || 'Geral',
      paymentMethod: paymentMethod || 'Pix',
      updatedAt:     Date.now(),
      createdAt:     _editingId ? (_entries.find(e => e.id === _editingId)?.createdAt || Date.now()) : Date.now()
    };

    S().save(_userId, 'finance', item);
    load();

    const m = document.getElementById('fin-modal');
    if (m) {
      m.classList.remove('show');
      setTimeout(() => m.remove(), 200);
    }

    const content = document.getElementById('main-content');
    if (content) render(content);

    UI().toast(_editingId ? 'Lançamento atualizado!' : 'Lançamento registrado com sucesso!', 'success');
    _editingId = null;
  }

  /* ════════════════════════════════════════════════
     INTEGRAÇÃO COM ORÇAMENTOS
  ════════════════════════════════════════════════ */
  function addFromQuote(quote) {
    if (!quote) return;
    const amount = Number(quote.suggestedPrice || quote.totalPrice || quote.price || 0);
    const client = quote.clientName ? ` (${quote.clientName})` : '';
    const desc = `Serviço Orçamento #${quote.quoteNumber || 'ORC'}${client}: ${quote.title || quote.serviceScope || 'Execução de serviço'}`;

    openModal(null, {
      date:          new Date().toISOString().slice(0, 10),
      type:          'receita',
      amount,
      description:   desc,
      category:      'Serviço Elétrico',
      paymentMethod: 'Pix',
      quoteId:       quote.id
    });
  }

  /* ════════════════════════════════════════════════
     OPERAÇÕES CRUD
  ════════════════════════════════════════════════ */
  function openEdit(id) {
    openModal(id);
  }

  function remove(id) {
    if (!confirm('Deseja excluir este lançamento financeiro?')) return;
    S().remove(_userId, 'finance', id);
    load();
    const content = document.getElementById('main-content');
    if (content) render(content);
    UI().toast('Lançamento excluído com sucesso.', 'success');
  }

  function bindEvents() {
    document.getElementById('fin-add-btn')?.addEventListener('click', () => openModal());
    document.getElementById('fin-add-empty')?.addEventListener('click', () => openModal());

    document.getElementById('fin-search')?.addEventListener('input', e => {
      renderTable(e.target.value, document.getElementById('fin-type-filter')?.value);
    });

    document.getElementById('fin-type-filter')?.addEventListener('change', e => {
      renderTable(document.getElementById('fin-search')?.value, e.target.value);
    });

    document.getElementById('fin-print')?.addEventListener('click', () => {
      window.print();
    });
  }

  return {
    init,
    render,
    refresh,
    openEdit,
    remove,
    addFromQuote
  };

})();
