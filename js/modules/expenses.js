/* =====================================================
   PREÇO CERTO — Expenses & Fixed Costs Module
   Gerenciador Inteligente de Contas & Despesas Fixas
   (Luz, Água, Gás, IPVA, Funcionário, Aluguel, etc.)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Expenses = (function () {

  const S    = () => window.PC.Storage;
  const Calc = () => window.PC.Calc;
  const Fmt  = () => window.PC.Fmt;
  const UI   = () => window.PC.UI;

  let _userId   = null;
  let _settings = {};

  const QUICK_EXPENSES = [
    { name: 'Conta de Luz',        icon: 'fa-bolt',               cat: 'Energia' },
    { name: 'Água e Esgoto',       icon: 'fa-droplet',            cat: 'Utilidades' },
    { name: 'Internet / Telefone', icon: 'fa-wifi',               cat: 'Comunicação' },
    { name: 'Gás de Cozinha',      icon: 'fa-fire-burner',        cat: 'Utilidades' },
    { name: 'IPVA / Veículo',      icon: 'fa-car',                cat: 'Transporte' },
    { name: 'Combustível Mensal',  icon: 'fa-gas-pump',           cat: 'Transporte' },
    { name: 'Aluguel do Espaço',   icon: 'fa-building',           cat: 'Ocupação' },
    { name: 'Funcionário / Ajudante', icon: 'fa-user-group',      cat: 'Pessoal' },
    { name: 'Alimentação / Refeições', icon: 'fa-utensils',       cat: 'Alimentação' },
    { name: 'MEI (DAS) / Contador', icon: 'fa-file-invoice-dollar', cat: 'Tributos/Admin' },
    { name: 'Sistemas / Aplicativos', icon: 'fa-laptop',          cat: 'Tecnologia' },
    { name: 'Manutenção / Equipamentos', icon: 'fa-wrench',       cat: 'Manutenção' }
  ];

  function init(userId, settings) {
    _userId   = userId;
    _settings = settings || {};
  }

  function refresh(settings) {
    _settings = settings || {};
  }

  function getRateio() {
    _settings = S().getSettings(_userId);
    const expenses = _settings.fixedExpenses || [];
    const total    = Calc().calcTotalFixedExpenses(expenses);
    const rev      = parseFloat(_settings.monthlyRevenue) || 0;
    const hours    = parseFloat(_settings.monthlyHours)   || 160;
    const units    = parseFloat(_settings.monthlyUnits)   || 100;

    const rate    = rev > 0 ? (total / rev) * 100 : (_settings.fixedExpensesRate || 10);
    const perHour = hours > 0 ? total / hours : 0;
    const perUnit = units > 0 ? total / units : 0;

    return { total, rate, perHour, perUnit, rev, hours, units };
  }

  /* ─── Render Page ─── */
  function render(container) {
    _settings = S().getSettings(_userId);
    const rateio = getRateio();
    const expenses = _settings.fixedExpenses || [];

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-receipt" style="color:var(--accent-light)"></i> Minhas Contas & Despesas Fixas</h2>
            <p>Cadastre seus gastos mensais reais para calcular automaticamente o rateio em seus preços sem complicação</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-primary" id="exp-add-btn">
              <i class="fa-solid fa-plus"></i> Adicionar Despesa
            </button>
          </div>
        </div>

        <!-- Intelligent Breakdown Cards -->
        <div class="stats-grid">
          <div class="stat-card purple">
            <div class="stat-header">
              <span class="stat-label">Total de Contas Fixas</span>
              <div class="stat-icon purple"><i class="fa-solid fa-calculator"></i></div>
            </div>
            <div class="stat-value" id="exp-stat-total">${Fmt().currency(rateio.total)}</div>
            <div class="stat-sub">${expenses.length} despesa(s) cadastrada(s)</div>
          </div>

          <div class="stat-card info">
            <div class="stat-header">
              <span class="stat-label">% do seu Faturamento</span>
              <div class="stat-icon blue"><i class="fa-solid fa-percent"></i></div>
            </div>
            <div class="stat-value" id="exp-stat-rate">${rateio.rate.toFixed(1)}%</div>
            <div class="stat-sub">${rateio.rev > 0 ? `Base: ${Fmt().currency(rateio.rev)}/mês` : 'Defina o faturamento abaixo'}</div>
          </div>

          <div class="stat-card success">
            <div class="stat-header">
              <span class="stat-label">Custo Fixo por Hora</span>
              <div class="stat-icon green"><i class="fa-solid fa-clock"></i></div>
            </div>
            <div class="stat-value" id="exp-stat-hour">${Fmt().currency(rateio.perHour)}</div>
            <div class="stat-sub">Considerando ${rateio.hours}h de trabalho/mês</div>
          </div>

          <div class="stat-card warning">
            <div class="stat-header">
              <span class="stat-label">Custo Fixo por Unidade</span>
              <div class="stat-icon yellow"><i class="fa-solid fa-box"></i></div>
            </div>
            <div class="stat-value" id="exp-stat-unit">${Fmt().currency(rateio.perUnit)}</div>
            <div class="stat-sub">Considerando ${rateio.units} vendas/mês</div>
          </div>
        </div>

        <!-- Didactic Banner & Sync -->
        <div class="didactic-card mb-20">
          <div class="d-flex align-center justify-between" style="flex-wrap:wrap;gap:12px">
            <div>
              <h4 style="color:var(--text-primary);font-size:0.95rem;margin-bottom:4px">
                <i class="fa-solid fa-wand-magic-sparkles" style="color:var(--accent-light)"></i> Como o Preço Certo usa essas contas?
              </h4>
              <p style="color:var(--text-secondary);font-size:0.85rem">
                Suas contas somam <strong>${Fmt().currency(rateio.total)}/mês</strong>. 
                Ao precificar um produto ou serviço, você pode carregar automaticamente 
                <strong>${Fmt().currency(rateio.perUnit)} por venda</strong> (ou <strong>${rateio.rate.toFixed(1)}%</strong>) 
                sem precisar quebrar a cabeça calculando na mão!
              </p>
            </div>
            <button class="btn btn-primary btn-sm" id="exp-apply-default-btn">
              <i class="fa-solid fa-check-double"></i> Aplicar ${rateio.rate.toFixed(1)}% como padrão do sistema
            </button>
          </div>
        </div>

        <!-- Parâmetros de Referência -->
        <div class="card mb-20">
          <div class="card-header">
            <div class="card-title"><i class="fa-solid fa-sliders"></i> Estimativas do seu Negócio (para o rateio automático)</div>
          </div>
          <div class="card-body">
            <div class="form-grid cols-3">
              <div class="form-group">
                <label>Faturamento Mensal Estimado (R$)</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control" id="exp-input-rev" placeholder="Ex: 8000" min="0" step="100" value="${_settings.monthlyRevenue||''}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">Quanto você espera vender no mês</small>
              </div>

              <div class="form-group">
                <label>Horas Trabalhadas no Mês</label>
                <div class="input-icon-wrap">
                  <span class="icon"><i class="fa-solid fa-clock"></i></span>
                  <input type="number" class="form-control" id="exp-input-hours" placeholder="160" min="1" step="1" value="${_settings.monthlyHours||160}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">Padrão: 160h (8h/dia por 20 dias)</small>
              </div>

              <div class="form-group">
                <label>Vendas / Atendimentos no Mês</label>
                <div class="input-icon-wrap">
                  <span class="icon"><i class="fa-solid fa-bag-shopping"></i></span>
                  <input type="number" class="form-control" id="exp-input-units" placeholder="100" min="1" step="1" value="${_settings.monthlyUnits||100}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">Quantidade média de itens ou serviços vendidos</small>
              </div>
            </div>
            <div style="text-align:right;margin-top:14px">
              <button class="btn btn-secondary btn-sm" id="exp-save-params-btn">
                <i class="fa-solid fa-floppy-disk"></i> Salvar Estimativas
              </button>
            </div>
          </div>
        </div>

        <!-- Atalhos Rápidos (Adicionar contas comuns com 1 clique) -->
        <div class="card mb-20">
          <div class="card-header">
            <div class="card-title"><i class="fa-solid fa-bolt"></i> Adicionar Contas Comuns com 1 Clique</div>
          </div>
          <div class="card-body">
            <p style="color:var(--text-muted);font-size:0.85rem;margin-bottom:12px">
              Clique em qualquer botão abaixo para adicionar a sua conta nominal em segundos:
            </p>
            <div class="expense-chips">
              ${QUICK_EXPENSES.map(q => `
                <button type="button" class="expense-chip" data-name="${q.name}" data-cat="${q.cat}">
                  <i class="fa-solid ${q.icon}"></i> ${q.name}
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Tabela / Lista de Despesas -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">
              <i class="fa-solid fa-list-check"></i> Contas Cadastradas 
              <span class="badge badge-purple" style="margin-left:8px" id="exp-badge-count">${expenses.length}</span>
            </div>
          </div>
          <div class="card-body" style="padding:16px 20px">
            <div id="expenses-table-container">
              ${renderExpensesList(expenses)}
            </div>
          </div>
        </div>

      </div>
    `;

    bindEvents();
  }

  function renderExpensesList(expenses) {
    if (!expenses || !expenses.length) {
      return `
        <div class="empty-state" style="padding:36px 20px">
          <div class="empty-icon"><i class="fa-solid fa-receipt"></i></div>
          <h3>Nenhuma despesa fixa cadastrada ainda</h3>
          <p>Adicione contas como luz, gás, IPVA, aluguel, salários e internet usando os botões acima.</p>
        </div>
      `;
    }

    return `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nome da Conta / Despesa</th>
              <th>Categoria</th>
              <th style="text-align:right">Valor Mensal (R$)</th>
              <th style="text-align:right">% do Total</th>
              <th style="width:100px;text-align:center">Ações</th>
            </tr>
          </thead>
          <tbody>
            ${expenses.map((exp, idx) => {
              const total = Calc().calcTotalFixedExpenses(expenses);
              const val   = parseFloat(exp.value) || 0;
              const share = total > 0 ? (val / total) * 100 : 0;
              return `
                <tr>
                  <td class="text-primary">
                    <i class="fa-solid fa-file-invoice" style="color:var(--accent-light);margin-right:8px"></i>
                    <strong>${exp.name || 'Despesa sem nome'}</strong>
                  </td>
                  <td><span class="badge badge-gray">${exp.category || 'Geral'}</span></td>
                  <td style="text-align:right;font-weight:700;color:var(--text-primary)">${Fmt().currency(val)}</td>
                  <td style="text-align:right;color:var(--text-muted)">${share.toFixed(1)}%</td>
                  <td style="text-align:center">
                    <div class="td-actions" style="justify-content:center">
                      <button class="btn btn-ghost btn-sm" onclick="PC.Expenses.openEdit(${idx})" title="Editar"><i class="fa-solid fa-pen"></i></button>
                      <button class="btn btn-danger btn-sm" onclick="PC.Expenses.removeExpense(${idx})" title="Excluir"><i class="fa-solid fa-trash"></i></button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight:800;border-top:2px solid var(--border);background:var(--bg-card)">
              <td colspan="2" style="color:var(--text-primary);padding:14px 16px">TOTAL DE DESPESAS FIXAS:</td>
              <td style="text-align:right;color:var(--accent-light);font-size:1.05rem;padding:14px 16px">${Fmt().currency(Calc().calcTotalFixedExpenses(expenses))}</td>
              <td style="text-align:right;padding:14px 16px">100%</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  }

  function bindEvents() {
    // Quick chips
    document.querySelectorAll('.expense-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        openModal({ name: btn.dataset.name, category: btn.dataset.cat, value: '' });
      });
    });

    // Add button
    document.getElementById('exp-add-btn')?.addEventListener('click', () => {
      openModal();
    });

    // Save parameters
    document.getElementById('exp-save-params-btn')?.addEventListener('click', saveParameters);

    // Apply default %
    document.getElementById('exp-apply-default-btn')?.addEventListener('click', applyDefaultRate);
  }

  function saveParameters() {
    const rev   = parseFloat(document.getElementById('exp-input-rev')?.value)   || 0;
    const hours = parseFloat(document.getElementById('exp-input-hours')?.value) || 160;
    const units = parseFloat(document.getElementById('exp-input-units')?.value) || 100;

    _settings.monthlyRevenue = rev;
    _settings.monthlyHours   = hours;
    _settings.monthlyUnits   = units;

    // Recalcular % se houver faturamento
    const total = Calc().calcTotalFixedExpenses(_settings.fixedExpenses || []);
    if (rev > 0) {
      _settings.fixedExpensesRate = parseFloat(((total / rev) * 100).toFixed(1));
    }

    S().saveSettings(_userId, _settings);
    UI().toast('Estimativas do negócio salvas com sucesso!', 'success');
    updateStatsUI();
  }

  function applyDefaultRate() {
    const rateio = getRateio();
    _settings.fixedExpensesRate = parseFloat(rateio.rate.toFixed(1));
    S().saveSettings(_userId, _settings);
    UI().toast(`Taxa de ${rateio.rate.toFixed(1)}% definida como padrão do sistema!`, 'success');
  }

  function updateStatsUI() {
    const rateio = getRateio();
    const elTot  = document.getElementById('exp-stat-total');
    const elRate = document.getElementById('exp-stat-rate');
    const elHour = document.getElementById('exp-stat-hour');
    const elUnit = document.getElementById('exp-stat-unit');
    if (elTot)  elTot.textContent  = Fmt().currency(rateio.total);
    if (elRate) elRate.textContent = `${rateio.rate.toFixed(1)}%`;
    if (elHour) elHour.textContent = Fmt().currency(rateio.perHour);
    if (elUnit) elUnit.textContent = Fmt().currency(rateio.perUnit);

    const listCont = document.getElementById('expenses-table-container');
    if (listCont) {
      listCont.innerHTML = renderExpensesList(_settings.fixedExpenses || []);
    }
  }

  /* ─── Modal Adicionar / Editar Despesa ─── */
  function openModal(item = null, editIdx = null) {
    const isEdit = editIdx !== null;
    const exp = isEdit ? (_settings.fixedExpenses || [])[editIdx] : (item || {});

    const modalHtml = `
      <div class="modal-overlay" id="exp-modal">
        <div class="modal">
          <div class="modal-header">
            <div class="modal-title">
              <i class="fa-solid fa-receipt"></i> ${isEdit ? 'Editar' : 'Nova'} Despesa Fixa
            </div>
            <button class="modal-close" id="exp-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">
            <div class="form-group mb-16">
              <label>Nome da Conta / Despesa *</label>
              <input type="text" class="form-control" id="m-exp-name" placeholder="Ex: Conta de Luz, IPVA, Funcionário..." value="${exp?.name||''}">
            </div>

            <div class="form-grid mb-16">
              <div class="form-group">
                <label>Valor Mensal (R$) *</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control" id="m-exp-val" placeholder="0,00" min="0" step="0.01" value="${exp?.value||''}">
                </div>
              </div>

              <div class="form-group">
                <label>Categoria</label>
                <select class="form-control" id="m-exp-cat">
                  ${['Energia', 'Utilidades', 'Comunicação', 'Transporte', 'Ocupação', 'Pessoal', 'Alimentação', 'Tributos/Admin', 'Tecnologia', 'Manutenção', 'Outros'].map(c => `
                    <option value="${c}" ${exp?.category===c ? 'selected' : ''}>${c}</option>
                  `).join('')}
                </select>
              </div>
            </div>

            <div class="alert alert-info" style="margin-bottom:0">
              <i class="fa-solid fa-circle-info"></i>
              <div>
                Valores mensais são somados para calcular automaticamente o peso de cada conta em seus produtos e serviços.
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="exp-modal-cancel">Cancelar</button>
            <button class="btn btn-primary" id="exp-modal-save"><i class="fa-solid fa-check"></i> Salvar Despesa</button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    setTimeout(() => document.getElementById('exp-modal')?.classList.add('show'), 10);

    const close = () => {
      const m = document.getElementById('exp-modal');
      if (m) {
        m.classList.remove('show');
        setTimeout(() => m.remove(), 200);
      }
    };

    document.getElementById('exp-modal-close')?.addEventListener('click', close);
    document.getElementById('exp-modal-cancel')?.addEventListener('click', close);

    document.getElementById('exp-modal-save')?.addEventListener('click', () => {
      const name = document.getElementById('m-exp-name')?.value.trim();
      const val  = parseFloat(document.getElementById('m-exp-val')?.value) || 0;
      const cat  = document.getElementById('m-exp-cat')?.value || 'Geral';

      if (!name) {
        UI().toast('Informe o nome da despesa', 'warning');
        return;
      }
      if (val <= 0) {
        UI().toast('Informe um valor maior que zero', 'warning');
        return;
      }

      if (!_settings.fixedExpenses) _settings.fixedExpenses = [];

      if (isEdit) {
        _settings.fixedExpenses[editIdx] = { name, value: val, category: cat };
      } else {
        _settings.fixedExpenses.push({ name, value: val, category: cat });
      }

      // Recalcular % se houver faturamento
      const total = Calc().calcTotalFixedExpenses(_settings.fixedExpenses);
      const rev   = parseFloat(_settings.monthlyRevenue) || 0;
      if (rev > 0) {
        _settings.fixedExpensesRate = parseFloat(((total / rev) * 100).toFixed(1));
      }

      S().saveSettings(_userId, _settings);
      UI().toast(`Despesa "${name}" salva com sucesso!`, 'success');
      close();
      render(document.getElementById('main-content'));
    });
  }

  function openEdit(idx) {
    openModal(null, idx);
  }

  function removeExpense(idx) {
    if (!confirm('Deseja realmente remover esta despesa?')) return;
    if (_settings.fixedExpenses && _settings.fixedExpenses[idx]) {
      const name = _settings.fixedExpenses[idx].name;
      _settings.fixedExpenses.splice(idx, 1);

      // Recalcular taxa
      const total = Calc().calcTotalFixedExpenses(_settings.fixedExpenses);
      const rev   = parseFloat(_settings.monthlyRevenue) || 0;
      if (rev > 0) {
        _settings.fixedExpensesRate = parseFloat(((total / rev) * 100).toFixed(1));
      }

      S().saveSettings(_userId, _settings);
      UI().toast(`Despesa "${name}" removida.`, 'info');
      render(document.getElementById('main-content'));
    }
  }

  return {
    init,
    refresh,
    render,
    getRateio,
    openEdit,
    removeExpense
  };

})();
