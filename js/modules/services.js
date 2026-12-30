/* =====================================================
   PREÇO CERTO — Módulo de Serviços
   Formulário adaptativo por unidade de cobrança
   Lista dinâmica de gastos • Lucro vs Mão de obra claro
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
  let _expenses  = [];   // [ { id, name, value } ]
  let _expNextId = 1;
  let _lastProfitTyped = 'nominal';
  let _currentBreakdownHtml = '';

  /* ─────────────────────────────────────────────────
     CONFIG POR UNIDADE DE COBRANÇA
     Cada entrada define:
       icon        — ícone FontAwesome da seção
       title       — título da seção de mão de obra
       tip         — dica explicativa
       fields      — array de campos a renderizar
       chips       — atalhos de gasto rápido sugeridos
       laborCalc   — função que calcula o custo de mão de obra
                     a partir dos valores dos campos
  ───────────────────────────────────────────────── */
  const UNIT_CONFIG = {
    hora: {
      icon:  'fa-clock',
      title: 'Cobrança por Hora — Informe sua hora de trabalho',
      tip:   'Você cobra pelo tempo trabalhado. Informe quanto vale cada hora do seu trabalho e quantas horas costuma prestar neste serviço.',
      fields: [
        { id: 's-hour-rate', label: 'Quanto você cobra por 1 hora de trabalho (R$/h)', placeholder: 'Ex: 80,00', icon: 'fa-clock', hint: 'Sua hora de trabalho — quanto um profissional como você cobra por hora?' },
        { id: 's-hours',     label: 'Horas médias neste serviço',                      placeholder: 'Ex: 2',    icon: 'fa-hourglass-half', hint: 'Quantas horas em média você leva para concluir este serviço?', step: 0.25, min: 0.25 },
      ],
      chips: ['Combustível / Deslocamento','Alimentação','Estacionamento / Pedágio','Material de apoio','Ajudante / Terceiro','EPI / Proteção','Outros gastos'],
      laborCalc: (v) => (v['s-hour-rate'] || 0) * (v['s-hours'] || 1),
      resultLabel: (v, price) => `${(v['s-hours']||1)}h × R$ ${(v['s-hour-rate']||0).toFixed(2)}/h`,
    },

    serviço: {
      icon:  'fa-screwdriver-wrench',
      title: 'Cobrança por Serviço — Quanto vale seu trabalho neste atendimento?',
      tip:   'Você cobra um valor fixo por atendimento (ex: instalação, conserto, visita técnica). Informe o valor do seu trabalho e o tempo médio de execução.',
      fields: [
        { id: 's-hours',     label: 'Horas de execução deste serviço', placeholder: 'Ex: 3',     icon: 'fa-hourglass-half', hint: 'Quantas horas você leva para concluir este serviço?', step: 0.5, min: 0.5 },
        { id: 's-hour-rate', label: 'Sua hora de trabalho vale (R$/h)', placeholder: 'Ex: 60,00', icon: 'fa-user-gear', hint: 'Quanto vale cada hora do seu trabalho? (sua mão de obra por hora)' },
      ],
      chips: ['Peças / Materiais','Combustível / Deslocamento','Alimentação da equipe','Ajudante / Terceiro','Ferramenta / Equipamento','EPI / Proteção','Descarte / Limpeza','Outros gastos'],
      laborCalc: (v) => (v['s-hour-rate'] || 0) * (v['s-hours'] || 1),
      resultLabel: (v, price) => `${(v['s-hours']||1)}h × R$ ${(v['s-hour-rate']||0).toFixed(2)}/h de trabalho`,
    },

    projeto: {
      icon:  'fa-diagram-project',
      title: 'Cobrança por Projeto — Valor total do trabalho',
      tip:   'Você cobra um valor fechado pelo projeto completo. Informe a duração em dias, a equipe envolvida e o valor do seu trabalho diário.',
      fields: [
        { id: 's-days',      label: 'Duração do projeto (dias)',           placeholder: 'Ex: 5',      icon: 'fa-calendar-days', hint: 'Quantos dias de trabalho o projeto vai exigir?' },
        { id: 's-team-size', label: 'Tamanho da equipe (pessoas)',         placeholder: 'Ex: 2',      icon: 'fa-people-group',  hint: 'Quantas pessoas trabalham neste projeto (incluindo você)?', step: 1, min: 1 },
        { id: 's-day-rate',  label: 'Diária por pessoa (R$/dia/pessoa)',   placeholder: 'Ex: 200,00', icon: 'fa-user-tie',       hint: 'Quanto custa 1 dia de trabalho de cada pessoa?' },
      ],
      chips: ['Materiais / Insumos','Combustível','Alimentação da equipe','Hospedagem','Aluguel de Equipamento','Descarte / Caçamba','EPI / Proteção','Comunicação / Internet','Outros gastos'],
      laborCalc: (v) => (v['s-day-rate'] || 0) * (v['s-days'] || 1) * (v['s-team-size'] || 1),
      resultLabel: (v) => `${v['s-days']||1} dias × ${v['s-team-size']||1} pessoa(s) × R$ ${(v['s-day-rate']||0).toFixed(2)}/dia`,
    },

    diária: {
      icon:  'fa-calendar-day',
      title: 'Cobrança por Diária — Quanto você cobra por dia de trabalho?',
      tip:   'Você cobra por dia trabalhado. Informe o valor da sua diária e quantas horas ela representa.',
      fields: [
        { id: 's-day-rate',  label: 'Valor da sua diária (R$/dia)',        placeholder: 'Ex: 250,00', icon: 'fa-sack-dollar', hint: 'Quanto você cobra por um dia completo de trabalho?' },
        { id: 's-hours',     label: 'Horas que representa uma diária',     placeholder: 'Ex: 8',      icon: 'fa-clock',       hint: 'Quantas horas de trabalho tem uma diária? (usado para calcular o valor/hora)', step: 0.5, min: 1 },
        { id: 's-team-size', label: 'Número de pessoas (opcional)',         placeholder: 'Ex: 1',      icon: 'fa-people-group', hint: 'Se tiver ajudantes, inclua o custo deles nos Gastos abaixo', step: 1, min: 1 },
      ],
      chips: ['Combustível / Deslocamento','Alimentação','Materiais do dia','Ajudante / Diarista extra','Ferramentas / EPI','Estacionamento','Outros gastos'],
      laborCalc: (v) => (v['s-day-rate'] || 0) * (v['s-team-size'] || 1),
      resultLabel: (v) => `Diária de R$ ${(v['s-day-rate']||0).toFixed(2)} × ${v['s-team-size']||1} pessoa(s)`,
    },

    visita: {
      icon:  'fa-route',
      title: 'Cobrança por Visita — Quanto você cobra por cada visita ao cliente?',
      tip:   'Você cobra por cada visita técnica ou atendimento presencial. O deslocamento é um custo importante aqui!',
      fields: [
        { id: 's-hours',      label: 'Tempo médio por visita (horas)',           placeholder: 'Ex: 1.5', icon: 'fa-clock',         hint: 'Quanto tempo você fica no local do cliente em média?', step: 0.5, min: 0.5 },
        { id: 's-hour-rate',  label: 'Sua hora de trabalho (R$/h)',              placeholder: 'Ex: 70',  icon: 'fa-user-gear',     hint: 'Quanto vale 1 hora do seu trabalho técnico?' },
        { id: 's-km',         label: 'Distância ida+volta ao cliente (km)',      placeholder: 'Ex: 20',  icon: 'fa-route',         hint: 'Quilômetros percorridos em média por visita (ida e volta)' },
        { id: 's-km-cost',    label: 'Custo por km rodado (R$/km)',              placeholder: 'Ex: 0,70',icon: 'fa-gas-pump',      hint: 'Custo médio por km (gasolina ÷ consumo do veículo). Ex: gasolina R$6/L e carro faz 10km/L = R$ 0,60/km', step: 0.01 },
      ],
      chips: ['Pedágio','Estacionamento','Alimentação','Material de apoio','EPI / Uniforme','Outros gastos'],
      laborCalc: (v) => {
        const workCost = (v['s-hour-rate'] || 0) * (v['s-hours'] || 1);
        const travelCost = (v['s-km'] || 0) * (v['s-km-cost'] || 0);
        return workCost + travelCost;
      },
      resultLabel: (v) => {
        const work   = `${v['s-hours']||1}h × R$ ${(v['s-hour-rate']||0).toFixed(2)}/h`;
        const travel = v['s-km'] > 0 ? ` + ${v['s-km']}km × R$ ${(v['s-km-cost']||0).toFixed(2)}/km` : '';
        return work + travel;
      },
    },

    'm²': {
      icon:  'fa-ruler-combined',
      title: 'Cobrança por m² — Quanto você cobra por metro quadrado?',
      tip:   'Usado em serviços de pintura, piso, limpeza, impermeabilização, etc. Informe o custo por m² de trabalho e os materiais gastos por m².',
      fields: [
        { id: 's-area',      label: 'Área média dos trabalhos (m²)',         placeholder: 'Ex: 50',   icon: 'fa-ruler-combined', hint: 'Qual a área média em m² que você costuma atender neste serviço?' },
        { id: 's-hour-rate', label: 'Mão de obra por m² (R$/m²)',            placeholder: 'Ex: 15',   icon: 'fa-user-gear',      hint: 'Quanto você cobra pela mão de obra para cada metro quadrado trabalhado?' },
        { id: 's-hours',     label: 'Horas totais estimadas para a área',    placeholder: 'Ex: 8',    icon: 'fa-clock',          hint: 'Quantas horas no total para executar o serviço nessa área?', step: 0.5, min: 0.5 },
      ],
      chips: ['Tinta / Massa corrida','Rolo / Pincel / Material','Fita / Proteção','Combustível','Alimentação','Ajudante','EPI / Proteção','Locação de Andaime','Outros materiais'],
      laborCalc: (v) => (v['s-hour-rate'] || 0) * (v['s-area'] || 1),
      resultLabel: (v) => `${v['s-area']||1} m² × R$ ${(v['s-hour-rate']||0).toFixed(2)}/m² de mão de obra`,
    },

    km: {
      icon:  'fa-truck',
      title: 'Cobrança por Km — Transporte, frete ou entrega',
      tip:   'Serviços cobrados pela distância percorrida (mototáxi, frete, transporte, entrega). Calcule o custo por km do seu veículo.',
      fields: [
        { id: 's-km',       label: 'Distância média por serviço/viagem (km)', placeholder: 'Ex: 30',   icon: 'fa-road',    hint: 'Quantos km em média você percorre em cada atendimento?' },
        { id: 's-fuel',     label: 'Preço do combustível (R$/L)',              placeholder: 'Ex: 6,50', icon: 'fa-gas-pump', hint: 'Quanto está custando o litro da gasolina, diesel ou etanol?' },
        { id: 's-consume',  label: 'Consumo do seu veículo (km/L)',            placeholder: 'Ex: 10',   icon: 'fa-truck',   hint: 'Quantos km seu veículo faz com 1 litro? (encontre na revisão ou teste)' },
        { id: 's-hours',    label: 'Tempo médio da viagem (horas)',            placeholder: 'Ex: 1',    icon: 'fa-clock',   hint: 'Quanto tempo leva o percurso em média?', step: 0.5, min: 0.25 },
        { id: 's-hour-rate',label: 'Quanto você valoriza sua hora de trabalho (R$/h)', placeholder: 'Ex: 30', icon: 'fa-user', hint: 'Seu tempo tem valor! Quanto vale 1 hora do seu trabalho como motorista/entregador?' },
      ],
      chips: ['Pedágio','Estacionamento','Alimentação / Lanche','Ajudante de carga','Embalagem / Proteção carga','Manutenção / Pneu','Outros custos'],
      laborCalc: (v) => {
        const fuelCost  = ((v['s-km'] || 0) / Math.max(v['s-consume'] || 10, 1)) * (v['s-fuel'] || 0);
        const timeCost  = (v['s-hours'] || 0) * (v['s-hour-rate'] || 0);
        return fuelCost + timeCost;
      },
      resultLabel: (v) => {
        const fuelCostPerKm = (v['s-fuel'] || 0) / Math.max(v['s-consume'] || 10, 1);
        const fuel = v['s-km'] > 0 ? `${v['s-km']}km × R$ ${fuelCostPerKm.toFixed(2)}/km (combustível)` : '';
        const time = v['s-hours'] > 0 && v['s-hour-rate'] > 0 ? `${v['s-hours']}h × R$ ${(v['s-hour-rate']||0).toFixed(2)}/h` : '';
        return [fuel, time].filter(Boolean).join(' + ');
      },
    },

    mensal: {
      icon:  'fa-calendar-check',
      title: 'Cobrança Mensal — Contrato ou mensalidade',
      tip:   'Serviços de contrato mensal (manutenção, limpeza periódica, jardinagem, etc.). Informe a dedicação mensal e o valor do seu trabalho.',
      fields: [
        { id: 's-visits',    label: 'Visitas ou atendimentos por mês',    placeholder: 'Ex: 4',    icon: 'fa-calendar-check', hint: 'Quantas vezes por mês você vai ao cliente (ou presta o serviço)?', step: 1, min: 1 },
        { id: 's-hours',     label: 'Horas trabalhadas por mês no total', placeholder: 'Ex: 8',    icon: 'fa-clock',          hint: 'Total de horas que você dedica a este cliente por mês', step: 0.5, min: 0.5 },
        { id: 's-hour-rate', label: 'Sua hora de trabalho (R$/h)',        placeholder: 'Ex: 50',   icon: 'fa-user-gear',      hint: 'Quanto vale 1 hora do seu trabalho?' },
      ],
      chips: ['Combustível (mensal)','Materiais de consumo mensal','Produtos / Insumos mensais','Ajudante mensal','EPI / Uniforme','Comunicação / Celular','Outros gastos mensais'],
      laborCalc: (v) => (v['s-hour-rate'] || 0) * (v['s-hours'] || 0),
      resultLabel: (v) => `${v['s-hours']||0}h/mês × R$ ${(v['s-hour-rate']||0).toFixed(2)}/h`,
    },
  };

  /* ════════════════════════════════════════════════
     TABELA DE LISTAGEM
  ════════════════════════════════════════════════ */
  function init(userId, settings) { _userId = userId; _settings = settings || {}; }
  function load()                 { _items  = S().getAll(_userId, 'services'); }
  function refresh(settings)      { _settings = settings || {}; }

  function render(container) {
    load();
    const hourlyRate = _settings.hourlyRate || (_settings.hourlyRateConfig?.hourlyRate) || 0;

    container.innerHTML = `
      <div class="animate-fade">
        <div class="page-header">
          <div>
            <h2><i class="fa-solid fa-screwdriver-wrench" style="color:var(--accent-light)"></i> Meus Serviços</h2>
            <p>Cadastre seus serviços para saber quanto cobrar e ter sua tabela de preços</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-ghost btn-sm" id="svc-hourly-btn" style="color:var(--accent-light);border:1px solid var(--border-accent)" title="Calcular o valor real da sua hora de trabalho">
              <i class="fa-solid fa-calculator"></i> Minha Hora Técnica ${hourlyRate > 0 ? `(${Fmt().currency(hourlyRate)}/h)` : ''}
            </button>
            <button class="btn btn-ghost btn-sm" id="svc-electric-btn" style="color:#facc15;border:1px solid rgba(250,204,21,0.4)" title="Carregar 9 serviços padrão de elétrica">
              <i class="fa-solid fa-bolt"></i> Catálogo Elétrica
            </button>
            <div class="export-bar">
              <button class="btn btn-ghost btn-sm" id="svc-print"><i class="fa-solid fa-print"></i> Imprimir</button>
              <button class="btn btn-ghost btn-sm" id="svc-excel"><i class="fa-solid fa-file-excel"></i> Excel</button>
              <button class="btn btn-ghost btn-sm" id="svc-pdf"><i class="fa-solid fa-file-pdf"></i> PDF</button>
            </div>
            <button class="btn btn-primary" id="svc-add-btn"><i class="fa-solid fa-plus"></i> Novo Serviço</button>
          </div>
        </div>

        <div style="margin-bottom:14px">
          <button type="button" class="help-chip" onclick="PC.Services.showHelp('services_vs_quotes')">
            <i class="fa-solid fa-circle-question"></i> Dúvida: Qual a diferença entre Serviços e Orçamentos?
          </button>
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

        <div class="card" id="svc-card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nome do Serviço</th>
                  <th>Categoria</th>
                  <th>Tipo de Cobrança</th>
                  <th>Total de Gastos</th>
                  <th>Preço Sugerido</th>
                  <th>Lucro Limpo</th>
                  <th>Margem</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="svc-tbody"></tbody>
            </table>
          </div>
        </div>

        <div id="svc-empty" class="empty-state hidden">
          <div class="empty-icon"><i class="fa-solid fa-screwdriver-wrench"></i></div>
          <h3>Nenhum serviço cadastrado ainda</h3>
          <p>Clique em "Novo Serviço" ou carregue o catálogo pronto de elétrica com 1 clique:</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:10px">
            <button class="btn btn-primary" id="svc-add-empty"><i class="fa-solid fa-plus"></i> Cadastrar Serviço Manual</button>
            <button class="btn btn-ghost" id="svc-import-empty" style="color:#facc15;border:1px solid rgba(250,204,21,0.5)"><i class="fa-solid fa-bolt"></i> Carregar Catálogo de Elétrica (9 serviços)</button>
          </div>
        </div>
      </div>`;

    renderTable('');
    bindEvents();
  }

  function renderTable(filter, catFilter) {
    const tbody = document.getElementById('svc-tbody');
    const empty = document.getElementById('svc-empty');
    const card  = document.getElementById('svc-card');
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

    const UNIT_LABELS = {
      hora:'⏱ por hora', serviço:'🔧 por serviço', projeto:'📋 por projeto',
      'diária':'📅 por diária', visita:'🚗 por visita', 'm²':'📐 por m²',
      km:'🛣️ por km', mensal:'📆 mensal'
    };

    tbody.innerHTML = items.map(item => {
      const r   = Calc().calcService(item, _settings);
      const mCl = Fmt().marginClass(r.netMargin);
      const unitLabel = UNIT_LABELS[item.unit] || item.unit || '—';
      return `
        <tr>
          <td class="text-primary"><strong>${item.name}</strong></td>
          <td><span class="badge badge-blue">${item.category || '—'}</span></td>
          <td><span class="badge badge-purple" style="font-size:0.72rem">${unitLabel}</span></td>
          <td>${Fmt().currency(r.cost)}</td>
          <td><strong style="color:var(--accent-light);font-size:1.05rem">${Fmt().currency(r.suggestedPrice)}</strong></td>
          <td class="${mCl}"><strong>${Fmt().currency(r.netProfit)}</strong></td>
          <td><span class="badge ${r.netMargin>=20?'badge-green':r.netMargin>=10?'badge-yellow':'badge-red'}">${Fmt().percent(r.netMargin)}</span></td>
          <td>
            <div class="td-actions">
              <button class="btn btn-ghost btn-sm" onclick="PC.Services.openEdit('${item.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm"  onclick="PC.Services.remove('${item.id}')" title="Excluir"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  function bindEvents() {
    document.getElementById('svc-add-btn')?.addEventListener('click',      () => openModal());
    document.getElementById('svc-add-empty')?.addEventListener('click',    () => openModal());
    document.getElementById('svc-hourly-btn')?.addEventListener('click',   () => openHourlyCalculator());
    document.getElementById('svc-electric-btn')?.addEventListener('click', () => importElectricCatalog());
    document.getElementById('svc-import-empty')?.addEventListener('click', () => importElectricCatalog());
    document.getElementById('svc-search')?.addEventListener('input', e =>
      renderTable(e.target.value, document.getElementById('svc-cat-filter')?.value));
    document.getElementById('svc-cat-filter')?.addEventListener('change', e =>
      renderTable(document.getElementById('svc-search')?.value, e.target.value));
    document.getElementById('svc-print')?.addEventListener('click', () => Exp().printTable(_items,'services',Calc(),_settings,_settings.businessName));
    document.getElementById('svc-excel')?.addEventListener('click', () => Exp().toExcel(_items,'services',Calc(),_settings,_settings.businessName));
    document.getElementById('svc-pdf')?.addEventListener('click',   () => Exp().toPDF(_items,'services',Calc(),_settings,_settings.businessName));
  }

  /* ════════════════════════════════════════════════
     HELPER — renderiza campos dinâmicos por unidade
  ════════════════════════════════════════════════ */
  function _renderLaborFields(unit, savedValues) {
    const cfg = UNIT_CONFIG[unit] || UNIT_CONFIG['serviço'];
    const calcHour = _settings.hourlyRate || (_settings.hourlyRateConfig?.hourlyRate) || 0;

    return cfg.fields.map(f => {
      let val = savedValues?.[f.id] ?? '';
      if ((val === '' || val === undefined) && f.id === 's-hour-rate' && calcHour > 0) {
        val = calcHour.toFixed(2);
      }
      const step  = f.step  ?? 0.01;
      const min   = f.min   ?? 0;
      const isHourField = f.id === 's-hour-rate';

      return `
        <div class="form-group">
          <label>${f.label}</label>
          <div class="input-icon-wrap">
            <span class="icon"><i class="fa-solid ${f.icon}"></i></span>
            <input type="number" class="form-control svc-labor-field" id="${f.id}"
              placeholder="${f.placeholder}" min="${min}" step="${step}"
              value="${val}">
          </div>
          <small style="color:var(--text-muted);font-size:0.75rem">${f.hint}</small>
          ${(isHourField && calcHour > 0) ? `
            <button type="button" class="btn btn-ghost btn-sm" style="font-size:0.72rem;padding:3px 8px;margin-top:4px;color:var(--accent-light);align-self:flex-start" onclick="document.getElementById('${f.id}').value = '${calcHour.toFixed(2)}'; document.getElementById('${f.id}').dispatchEvent(new Event('input'))">
              <i class="fa-solid fa-bolt"></i> Usar minha Hora Técnica (${Fmt().currency(calcHour)}/h)
            </button>
          ` : ''}
        </div>`;
    }).join('');
  }

  function _renderChips(unit) {
    const cfg = UNIT_CONFIG[unit] || UNIT_CONFIG['serviço'];
    return cfg.chips.map(name =>
      `<button type="button" class="expense-chip svc-quick-chip" data-name="${name}">
         <i class="fa-solid fa-tag"></i> ${name}
       </button>`
    ).join('');
  }

  /* ════════════════════════════════════════════════
     MODAL PRINCIPAL
  ════════════════════════════════════════════════ */
  function openModal(id) {
    _editingId = id || null;
    const item = id ? S().getById(_userId, 'services', id) : null;

    _expenses  = (item?.expenseList || []).map((e, i) => ({ id: i + 1, name: e.name, value: e.value }));
    _expNextId = _expenses.length + 1;
    _lastProfitTyped = item?.desiredProfitType || 'nominal';

    const cats    = _settings.categories?.services || [];
    const taxRate = Calc().getTaxRate(_settings);
    const expRateio = window.PC.Expenses?.getRateio
      ? window.PC.Expenses.getRateio()
      : { perHour: 0, rate: _settings.fixedExpensesRate || 10 };

    const savedUnit   = item?.unit || 'serviço';
    const savedValues = item?.unitFields || {};
    const profitVal   = item?.desiredProfitNominal || 100;
    const cfg         = UNIT_CONFIG[savedUnit] || UNIT_CONFIG['serviço'];

    const html = `
      <div class="modal-overlay" id="svc-modal">
        <div class="modal modal-lg">
          <div class="modal-header">
            <div class="modal-title">
              <i class="fa-solid fa-screwdriver-wrench"></i>
              ${id ? 'Editar' : 'Cadastrar'} Serviço
            </div>
            <button class="modal-close" id="svc-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <div class="modal-body">

            <!-- ━━━ PASSO 1: DADOS BÁSICOS ━━━ -->
            <div class="modal-section-card">
              <div class="modal-section-title">
                <i class="fa-solid fa-tag"></i> 1. Qual é o serviço e como você cobra?
              </div>
              <div class="form-grid">
                <div class="form-group col-span-2">
                  <label>Nome do Serviço *</label>
                  <input type="text" class="form-control" id="s-name"
                    placeholder="Ex: Instalação Elétrica, Frete, Pintura de Parede, Limpeza Residencial…"
                    value="${item?.name || ''}">
                </div>
                <div class="form-group">
                  <label>Categoria</label>
                  <select class="form-control" id="s-cat">
                    <option value="">Sem categoria</option>
                    ${cats.map(c => `<option value="${c}" ${item?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                  </select>
                </div>

                <!-- SELETOR DE UNIDADE — muda tudo abaixo -->
                <div class="form-group">
                  <label>Como você cobra? *</label>
                  <select class="form-control" id="s-unit">
                    <option value="serviço"  ${savedUnit==='serviço' ?'selected':''}>🔧 Por Serviço / Atendimento</option>
                    <option value="hora"     ${savedUnit==='hora'    ?'selected':''}>⏱ Por Hora de Trabalho</option>
                    <option value="projeto"  ${savedUnit==='projeto' ?'selected':''}>📋 Por Projeto (valor fechado)</option>
                    <option value="diária"   ${savedUnit==='diária'  ?'selected':''}>📅 Por Diária</option>
                    <option value="visita"   ${savedUnit==='visita'  ?'selected':''}>🚗 Por Visita / Deslocamento</option>
                    <option value="m²"       ${savedUnit==='m²'      ?'selected':''}>📐 Por Metro Quadrado (m²)</option>
                    <option value="km"       ${savedUnit==='km'      ?'selected':''}>🛣️ Por Km (Transporte / Frete)</option>
                    <option value="mensal"   ${savedUnit==='mensal'  ?'selected':''}>📆 Contrato Mensal</option>
                  </select>
                  <small style="color:var(--accent-light);font-size:0.75rem;margin-top:4px;display:block">
                    <i class="fa-solid fa-wand-magic-sparkles"></i> As perguntas abaixo mudam conforme o tipo de cobrança!
                  </small>
                </div>
              </div>
            </div>

            <!-- ━━━ PASSO 2: MÃO DE OBRA (DINÂMICO) ━━━ -->
            <div class="modal-section-card" id="svc-labor-card">
              <div class="modal-section-title" id="svc-labor-title">
                <i class="fa-solid ${cfg.icon}"></i> 2. ${cfg.title}
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
                <span id="svc-labor-tip" style="font-size:0.78rem;color:var(--text-muted)">${cfg.tip.slice(0, 65)}...</span>
                <button type="button" class="help-chip" onclick="PC.Services.showHelp('labor')">
                  <i class="fa-solid fa-circle-question"></i> Entenda o cálculo de mão de obra
                </button>
              </div>

              <div class="form-grid" id="svc-labor-fields">
                ${_renderLaborFields(savedUnit, savedValues)}
              </div>

              <div class="subtotal-bar" style="margin-top:12px">
                <span id="svc-labor-label">Total de Mão de Obra:</span>
                <strong id="s-labor-total" style="color:var(--accent-light)">R$ 0,00</strong>
              </div>
            </div>

            <!-- ━━━ PASSO 3: GASTOS (LISTA DINÂMICA) ━━━ -->
            <div class="modal-section-card">
              <div class="modal-section-title">
                <i class="fa-solid fa-receipt"></i> 3. Gastos e Despesas do Serviço
              </div>
              <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:14px">
                Adicione aqui <strong>tudo que você gasta para realizar este serviço</strong> além da sua mão de obra:
                materiais, combustível, alimentação, etc. Vá adicionando um a um — o app soma tudo!
              </p>

              <!-- Chips de atalho (mudam conforme a unidade) -->
              <div class="expense-chips" id="svc-quick-chips">
                ${_renderChips(savedUnit)}
              </div>

              <!-- Lista de gastos adicionados -->
              <div id="svc-expense-list" class="item-list" style="margin-bottom:12px"></div>

              <!-- Adicionar novo gasto -->
              <div class="service-add-expense-row">
                <div class="form-group" style="margin:0">
                  <label>Descrição do Gasto</label>
                  <input type="text" class="form-control" id="svc-new-expense-name"
                    placeholder="Ex: Tinta, Gasolina, Lanche, Peça trocada…">
                </div>
                <div class="form-group" style="margin:0">
                  <label>Valor (R$)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">R$</span>
                    <input type="number" class="form-control" id="svc-new-expense-val"
                      placeholder="0,00" min="0" step="0.01">
                  </div>
                </div>
                <button type="button" class="btn btn-primary" id="svc-add-expense">
                  <i class="fa-solid fa-plus"></i> Adicionar
                </button>
              </div>

              <div class="subtotal-bar">
                <span>🧾 Total de Gastos e Despesas:</span>
                <strong id="s-expenses-total">R$ 0,00</strong>
              </div>
            </div>

            <!-- ━━━ PASSO 4: CONTAS FIXAS ━━━ -->
            <div class="modal-section-card">
              <div class="modal-section-title">
                <i class="fa-solid fa-file-invoice"></i> 4. Contas Fixas (Luz, IPVA, Aluguel, Internet…)
              </div>
              <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:12px">
                Uma parte das suas contas mensais fixas precisa ser "dividida" entre cada serviço que você faz.
                Cadastre suas contas em <strong>Minhas Contas</strong> para o app calcular isso automaticamente.
              </p>
              <div class="form-grid">
                <div class="form-group col-span-2">
                  <div style="display:flex;gap:12px;flex-wrap:wrap">
                    <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;text-transform:none;cursor:pointer;font-weight:500">
                      <input type="radio" name="s-fixed-choice" value="auto" ${!item?.fixedExpenseNominal ? 'checked' : ''}>
                      <span>Usar rateio automático das <strong>Minhas Contas</strong>
                        <small style="color:var(--accent-light);font-weight:600">
                          (${expRateio.perHour > 0 ? Fmt().currency(expRateio.perHour) + '/hora' : (expRateio.rate || 10).toFixed(1) + '% do preço'})
                        </small>
                      </span>
                    </label>
                    <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;text-transform:none;cursor:pointer;font-weight:500">
                      <input type="radio" name="s-fixed-choice" value="manual" ${item?.fixedExpenseNominal > 0 ? 'checked' : ''}>
                      <span>Digitar valor manualmente (R$)</span>
                    </label>
                  </div>
                </div>
                <div class="form-group col-span-2" id="s-fixed-manual-wrap" style="display:${item?.fixedExpenseNominal > 0 ? 'block' : 'none'}">
                  <label>Valor das Contas Fixas para este Serviço (R$)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">R$</span>
                    <input type="number" class="form-control" id="s-fixed-val"
                      placeholder="Ex: 30,00" min="0" step="0.01"
                      value="${item?.fixedExpenseNominal || ''}">
                  </div>
                  <small style="color:var(--text-muted);font-size:0.75rem">Uma estimativa do quanto de suas contas fixas mensais "pertence" a este serviço</small>
                </div>
              </div>
            </div>

            <!-- ━━━ PASSO 5: TAXAS E IMPOSTOS ━━━ -->
            <div class="modal-section-card">
              <div class="modal-section-title">
                <i class="fa-solid fa-landmark"></i> 5. Taxas e Impostos
              </div>
              <div class="form-grid">
                <div class="form-group">
                  <label>Taxa da Maquininha de Cartão (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="s-var-rate"
                      placeholder="3.5" min="0" max="20" step="0.1"
                      value="${item?.variableExpensesRate ?? _settings.variableExpensesRate ?? 3.5}">
                  </div>
                  <small style="color:var(--text-muted);font-size:0.75rem">Recebe só no pix/dinheiro? Pode colocar 0%</small>
                </div>
                <div class="form-group">
                  <label>Imposto do seu Regime (%) <small style="color:var(--accent-light)">${taxRate.toFixed(1)}% atual</small></label>
                  <div class="input-icon-wrap">
                    <span class="icon">%</span>
                    <input type="number" class="form-control" id="s-tax-rate"
                      placeholder="${taxRate}" min="0" max="50" step="0.1"
                      value="${item?.taxRate ?? taxRate}">
                  </div>
                  <small style="color:var(--text-muted);font-size:0.75rem">MEI = 0% nesta conta. Ajuste em Configurações.</small>
                </div>
              </div>
            </div>

            <!-- ━━━ PASSO 6: LUCRO ━━━ -->
            <div class="modal-section-card">
              <div class="modal-section-title" style="color:var(--success)">
                <i class="fa-solid fa-sack-dollar"></i> 6. Quanto você quer lucrar neste serviço?
              </div>
              <div style="margin-bottom:14px">
                <button type="button" class="help-chip help-success" onclick="PC.Services.showHelp('profit_vs_labor')">
                  <i class="fa-solid fa-circle-question"></i> Mão de obra é lucro? Entenda a diferença
                </button>
              </div>
              <div class="linked-inputs-wrap">
                <div class="form-group">
                  <label>Lucro Limpo que quero receber (R$)</label>
                  <div class="input-icon-wrap">
                    <span class="icon" style="color:var(--success);font-weight:700">R$</span>
                    <input type="number" class="form-control" id="s-profit-val"
                      placeholder="Ex: 100,00" min="0" step="1" value="${profitVal}">
                  </div>
                  <small style="color:var(--text-muted);font-size:0.75rem">O dinheiro que sobra livre para você depois de pagar tudo</small>
                </div>
                <div class="linked-arrow"><i class="fa-solid fa-arrows-left-right"></i></div>
                <div class="form-group">
                  <label>Ou pela Margem de Lucro (%)</label>
                  <div class="input-icon-wrap">
                    <span class="icon" style="color:var(--accent-light);font-weight:700">%</span>
                    <input type="number" class="form-control" id="s-profit-pct"
                      placeholder="Ex: 25" min="0" max="95" step="0.5"
                      value="${item?.desiredMargin || 25}">
                  </div>
                  <small style="color:var(--text-muted);font-size:0.75rem">% do preço final que fica para você</small>
                </div>
              </div>
              <small style="color:var(--text-muted);font-size:0.75rem;display:block;margin-top:8px">
                <i class="fa-solid fa-rotate"></i> Os dois campos são sincronizados automaticamente.
              </small>
            </div>

            <!-- ━━━ RESULTADO / RAIO-X ━━━ -->
            <div class="price-breakdown-card" id="svc-breakdown-box">
              <div class="price-hero-header">
                <div>
                  <div class="price-hero-tag" id="sres-price-label">✅ Preço Sugerido para Cobrar</div>
                  <div class="price-hero-value" id="sres-price">R$ 0,00</div>
                  <div style="font-size:0.82rem;color:var(--accent-light);font-weight:600;margin-top:2px" id="sres-unit-info"></div>
                </div>
                <div style="text-align:right">
                  <div class="price-hero-tag">💰 Seu Lucro Limpo no Bolso</div>
                  <div style="font-size:1.4rem;font-weight:800;color:var(--success)" id="sres-net-val">R$ 0,00</div>
                  <span class="badge badge-green" id="sres-net-pct">0% margem</span>
                </div>
              </div>

              <div class="breakdown-bar-wrap">
                <div class="breakdown-segment seg-direct" id="sbar-direct" style="width:40%"></div>
                <div class="breakdown-segment seg-fixed"  id="sbar-fixed"  style="width:20%"></div>
                <div class="breakdown-segment seg-tax"    id="sbar-tax"    style="width:10%"></div>
                <div class="breakdown-segment seg-profit" id="sbar-profit" style="width:30%"></div>
              </div>

              <div class="breakdown-legend">
                <div class="legend-item"><div class="legend-dot seg-direct"></div><span>Mão de Obra + Gastos: <strong id="sres-leg-direct">R$ 0,00</strong></span></div>
                <div class="legend-item"><div class="legend-dot seg-fixed"></div><span>Contas Fixas: <strong id="sres-leg-fixed">R$ 0,00</strong></span></div>
                <div class="legend-item"><div class="legend-dot seg-tax"></div><span>Impostos e Taxas: <strong id="sres-leg-tax">R$ 0,00</strong></span></div>
                <div class="legend-item"><div class="legend-dot seg-profit"></div><span>Lucro Limpo: <strong id="sres-leg-profit">R$ 0,00</strong></span></div>
              </div>

              <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px" id="sres-didactic-wrap">
                <span style="font-size:0.8rem;color:var(--text-muted)" id="sres-didactic-brief">Preencha os campos para ver a composição.</span>
                <button type="button" class="help-chip" id="sres-didactic-btn" onclick="PC.Services.showBreakdownHelp()" style="display:none">
                  <i class="fa-solid fa-lightbulb"></i> Ver explicação detalhada deste preço
                </button>
              </div>

              <div class="divider" style="margin:14px 0"></div>
              <div style="font-size:0.8rem;color:var(--text-secondary)">
                Preço mínimo (sem lucro, só pagar as contas): <strong style="color:var(--warning)" id="sres-min">R$ 0,00</strong>
              </div>
            </div>

          </div><!-- /modal-body -->

          <div class="modal-footer">
            <button class="btn btn-ghost" id="svc-modal-cancel">Cancelar</button>
            <button class="btn btn-primary" id="svc-save">
              <i class="fa-solid fa-check"></i> Salvar Serviço
            </button>
          </div>
        </div>
      </div>`;

    document.body.insertAdjacentHTML('beforeend', html);
    setTimeout(() => document.getElementById('svc-modal')?.classList.add('show'), 10);
    renderExpenseList();
    bindModalEvents();
    calcLive();
  }

  /* ════════════════════════════════════════════════
     ATUALIZAÇÃO DINÂMICA DE CAMPOS POR UNIDADE
  ════════════════════════════════════════════════ */
  function updateUnitFields(unit) {
    const cfg = UNIT_CONFIG[unit] || UNIT_CONFIG['serviço'];

    // Atualiza título e dica
    const titleEl = document.getElementById('svc-labor-title');
    if (titleEl) titleEl.innerHTML = `<i class="fa-solid ${cfg.icon}"></i> 2. ${cfg.title}`;

    const tipEl = document.getElementById('svc-labor-tip');
    if (tipEl) tipEl.innerHTML = cfg.tip + ' <br><strong>Isso não é lucro</strong> — é o custo do seu trabalho para o negócio.';

    // Atualiza campos
    const fieldsEl = document.getElementById('svc-labor-fields');
    if (fieldsEl) {
      fieldsEl.innerHTML = _renderLaborFields(unit, {});
      // Rebind input events nos novos campos
      fieldsEl.querySelectorAll('.svc-labor-field').forEach(inp =>
        inp.addEventListener('input', calcLive)
      );
    }

    // Atualiza chips de atalho
    const chipsEl = document.getElementById('svc-quick-chips');
    if (chipsEl) {
      chipsEl.innerHTML = _renderChips(unit);
      bindChipEvents();
    }

    // Atualiza label do resultado
    const UNIT_LABELS = {
      hora:'por hora trabalhada', serviço:'por atendimento', projeto:'por projeto',
      'diária':'por diária', visita:'por visita', 'm²':'por m²', km:'por km', mensal:'por mês'
    };
    const priceLabelEl = document.getElementById('sres-price-label');
    if (priceLabelEl) priceLabelEl.textContent = `✅ Preço Sugerido (${UNIT_LABELS[unit] || unit})`;

    updateLaborTotal();
    calcLive();
  }

  /* ════════════════════════════════════════════════
     LISTA DE GASTOS
  ════════════════════════════════════════════════ */
  function renderExpenseList() {
    const list = document.getElementById('svc-expense-list');
    if (!list) return;

    if (!_expenses.length) {
      list.innerHTML = `
        <div style="text-align:center;padding:16px;color:var(--text-muted);font-size:0.82rem;border:1px dashed var(--border);border-radius:var(--r-md)">
          <i class="fa-solid fa-clipboard-list" style="font-size:1.4rem;display:block;margin-bottom:6px"></i>
          Nenhum gasto adicionado ainda. Use os botões rápidos ou o formulário abaixo.
        </div>`;
    } else {
      list.innerHTML = _expenses.map(e => `
        <div class="item-row" style="grid-template-columns:1fr auto auto;padding:10px 12px;align-items:center">
          <span style="font-size:0.9rem;color:var(--text-primary);font-weight:500">
            <i class="fa-solid fa-circle-dot" style="color:var(--accent-light);font-size:0.6rem;margin-right:6px"></i>
            ${_escHtml(e.name)}
          </span>
          <strong style="color:var(--text-primary);white-space:nowrap;margin:0 12px">${Fmt().currency(e.value)}</strong>
          <button type="button" class="btn btn-danger btn-sm btn-remove-exp" data-eid="${e.id}" style="padding:4px 8px">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>`).join('');
    }

    const total = _expenses.reduce((s, e) => s + e.value, 0);
    const totEl = document.getElementById('s-expenses-total');
    if (totEl) totEl.textContent = Fmt().currency(total);

    list.querySelectorAll('.btn-remove-exp').forEach(btn => {
      btn.addEventListener('click', () => {
        _expenses = _expenses.filter(e => e.id !== parseInt(btn.dataset.eid));
        renderExpenseList();
        calcLive();
      });
    });
  }

  function _escHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ════════════════════════════════════════════════
     EVENTOS DO MODAL
  ════════════════════════════════════════════════ */
  function bindChipEvents() {
    document.querySelectorAll('#svc-quick-chips .svc-quick-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const nameEl = document.getElementById('svc-new-expense-name');
        if (nameEl) { nameEl.value = chip.dataset.name; }
        document.getElementById('svc-new-expense-val')?.focus();
      });
    });
  }

  function bindModalEvents() {
    const closeModal = () => {
      const m = document.getElementById('svc-modal');
      if (m) { m.classList.remove('show'); setTimeout(() => m.remove(), 200); }
    };
    document.getElementById('svc-modal-close')?.addEventListener('click', closeModal);
    document.getElementById('svc-modal-cancel')?.addEventListener('click', closeModal);

    // Mudança de unidade → atualiza campos dinamicamente
    document.getElementById('s-unit')?.addEventListener('change', e => {
      updateUnitFields(e.target.value);
    });

    // Chips de atalho
    bindChipEvents();

    // Adicionar gasto
    const addExpenseAction = () => {
      const nameEl = document.getElementById('svc-new-expense-name');
      const valEl  = document.getElementById('svc-new-expense-val');
      const name   = nameEl?.value?.trim();
      const value  = parseFloat(valEl?.value) || 0;
      if (!name)    { nameEl?.focus(); UI().toast('Informe a descrição do gasto.', 'error'); return; }
      if (value<=0) { valEl?.focus();  UI().toast('Informe um valor maior que zero.', 'error'); return; }
      _expenses.push({ id: _expNextId++, name, value });
      if (nameEl) nameEl.value = '';
      if (valEl)  valEl.value  = '';
      nameEl?.focus();
      renderExpenseList();
      calcLive();
    };
    document.getElementById('svc-add-expense')?.addEventListener('click', addExpenseAction);
    document.getElementById('svc-new-expense-val')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') addExpenseAction();
    });

    // Campos de mão de obra (já carregados no HTML)
    document.querySelectorAll('.svc-labor-field').forEach(inp =>
      inp.addEventListener('input', calcLive)
    );

    // Rádio de contas fixas
    document.querySelectorAll('input[name="s-fixed-choice"]').forEach(r => {
      r.addEventListener('change', e => {
        const wrap = document.getElementById('s-fixed-manual-wrap');
        if (wrap) wrap.style.display = e.target.value === 'manual' ? 'block' : 'none';
        calcLive();
      });
    });

    // Lucro R$ ↔ Margem %
    document.getElementById('s-profit-val')?.addEventListener('input', () => { _lastProfitTyped = 'nominal'; calcLive(); });
    document.getElementById('s-profit-pct')?.addEventListener('input', () => { _lastProfitTyped = 'percent'; calcLive(); });

    // Outros campos
    ['s-var-rate','s-tax-rate','s-fixed-val'].forEach(id =>
      document.getElementById(id)?.addEventListener('input', calcLive)
    );

    // Salvar
    document.getElementById('svc-save')?.addEventListener('click', save);
  }

  /* ════════════════════════════════════════════════
     CÁLCULO DA MÃO DE OBRA POR UNIDADE
  ════════════════════════════════════════════════ */
  function updateLaborTotal() {
    const unit = document.getElementById('s-unit')?.value || 'serviço';
    const cfg  = UNIT_CONFIG[unit] || UNIT_CONFIG['serviço'];
    const vals = {};
    cfg.fields.forEach(f => { vals[f.id] = parseFloat(document.getElementById(f.id)?.value) || 0; });
    const labor = cfg.laborCalc(vals);
    const totEl = document.getElementById('s-labor-total');
    if (totEl) totEl.textContent = Fmt().currency(labor);
    return labor;
  }

  function getUnitFieldValues() {
    const unit = document.getElementById('s-unit')?.value || 'serviço';
    const cfg  = UNIT_CONFIG[unit] || UNIT_CONFIG['serviço'];
    const vals = {};
    cfg.fields.forEach(f => { vals[f.id] = parseFloat(document.getElementById(f.id)?.value) || 0; });
    return vals;
  }

  /* ════════════════════════════════════════════════
     CÁLCULO EM TEMPO REAL
  ════════════════════════════════════════════════ */
  function calcLive() {
    const F    = Fmt();
    const unit = document.getElementById('s-unit')?.value || 'serviço';
    const cfg  = UNIT_CONFIG[unit] || UNIT_CONFIG['serviço'];

    const vals       = getUnitFieldValues();
    const labor      = cfg.laborCalc(vals);
    updateLaborTotal();

    const expTotal   = _expenses.reduce((s, e) => s + e.value, 0);
    const directCost = labor + expTotal;
    const hours      = vals['s-hours'] || 1;

    const taxRate    = parseFloat(document.getElementById('s-tax-rate')?.value) ?? Calc().getTaxRate(_settings);
    const varRate    = parseFloat(document.getElementById('s-var-rate')?.value) ?? 3.5;

    const fixedChoice = document.querySelector('input[name="s-fixed-choice"]:checked')?.value || 'auto';
    const expRateio   = window.PC.Expenses?.getRateio
      ? window.PC.Expenses.getRateio()
      : { perHour: 0, rate: _settings.fixedExpensesRate || 10 };
    let fixedNominal = 0, fixedRate = 0;
    if (fixedChoice === 'auto') {
      if (expRateio.perHour > 0) fixedNominal = expRateio.perHour * hours;
      else fixedRate = expRateio.rate || 10;
    } else {
      fixedNominal = parseFloat(document.getElementById('s-fixed-val')?.value) || 0;
    }

    const profitVal = parseFloat(document.getElementById('s-profit-val')?.value) || 0;
    const profitPct = parseFloat(document.getElementById('s-profit-pct')?.value) || 0;

    const extra = {
      hasDetailedNominals: true,
      nominalCosts: { labor, materials: expTotal },
      fixedExpenseNominal: fixedNominal,
      desiredProfitNominal: profitVal,
      desiredProfitType: _lastProfitTyped === 'percent' ? 'percent' : 'nominal'
    };

    const marginToUse = _lastProfitTyped === 'percent' ? profitPct : 0;
    const r = Calc().price(directCost, taxRate, fixedRate, varRate, marginToUse, extra);
    r.cost     = directCost;
    r.minPrice = Calc().minimumPrice(directCost, taxRate, fixedRate, varRate, extra);

    // Sincroniza lucro R$ ↔ %
    if (_lastProfitTyped === 'nominal' && r.suggestedPrice > 0) {
      const pctEl = document.getElementById('s-profit-pct');
      if (pctEl && document.activeElement !== pctEl) pctEl.value = r.netMargin.toFixed(1);
    } else if (_lastProfitTyped === 'percent' && r.suggestedPrice > 0) {
      const valEl = document.getElementById('s-profit-val');
      if (valEl && document.activeElement !== valEl) valEl.value = r.netProfit.toFixed(2);
    }

    const price = r.suggestedPrice;
    _setEl('sres-price',    F.currency(price));
    _setEl('sres-net-val',  F.currency(r.netProfit));
    _setEl('sres-net-pct',  F.percent(r.netMargin) + ' margem');
    _setEl('sres-min',      F.currency(r.minPrice));

    // Info de unidade no resultado
    if (cfg.resultLabel && price > 0) {
      _setEl('sres-unit-info', cfg.resultLabel(vals, price));
    }

    const taxesAndFees = (r.taxes || 0) + (r.variableExpenses || 0);
    _setEl('sres-leg-direct', F.currency(directCost));
    _setEl('sres-leg-fixed',  F.currency(r.fixedExpenses));
    _setEl('sres-leg-tax',    F.currency(taxesAndFees));
    _setEl('sres-leg-profit', F.currency(r.netProfit));

    if (price > 0) {
      _setW('sbar-direct', (directCost         / price) * 100);
      _setW('sbar-fixed',  (r.fixedExpenses    / price) * 100);
      _setW('sbar-tax',    (taxesAndFees        / price) * 100);
      _setW('sbar-profit', (r.netProfit         / price) * 100);
    }

    if (price <= 0) {
      _setHtml('sres-didactic-brief', 'Preencha os campos para ver a composição.');
      const btn = document.getElementById('sres-didactic-btn');
      if (btn) btn.style.display = 'none';
      _currentBreakdownHtml = '';
    } else {
      const laborLabel = labor > 0   ? `${F.currency(labor)} mão de obra` : '';
      const matLabel   = expTotal > 0 ? `${F.currency(expTotal)} despesas` : '';
      const partes     = [laborLabel, matLabel].filter(Boolean).join(' + ');

      _setHtml('sres-didactic-brief', `Ao cobrar <strong>${F.currency(price)}</strong>, você tem <strong>${F.currency(r.netProfit)}</strong> de lucro limpo.`);
      const btn = document.getElementById('sres-didactic-btn');
      if (btn) btn.style.display = 'inline-flex';

      _currentBreakdownHtml = `
        <div style="line-height:1.75">
          <p style="margin-bottom:12px;font-size:0.95rem">Ao cobrar <strong>${F.currency(price)}</strong> por este serviço:</p>
          <ul style="padding-left:18px;margin-bottom:14px">
            ${partes ? `<li><strong>${partes}</strong> cobrem seus gastos diretos de execução.</li>` : ''}
            <li><strong>${F.currency(r.fixedExpenses)}</strong> ajudam a pagar suas contas mensais de estrutura (luz, MEI, aluguel, internet).</li>
            <li><strong>${F.currency(taxesAndFees)}</strong> pagam os tributos e a maquininha de cartão.</li>
            <li><strong style="color:var(--success)">${F.currency(r.netProfit)} fica livre no seu bolso como LUCRO LIMPO! (${F.percent(r.netMargin)})</strong></li>
          </ul>
          <div style="background:var(--bg-tertiary);padding:10px 14px;border-radius:var(--r-md);font-size:0.82rem;border:1px solid var(--border)">
            ⚠️ <strong>Preço mínimo de segurança:</strong> ${F.currency(r.minPrice)} (abaixo disso você paga para trabalhar).
          </div>
        </div>
      `;
    }
  }

  function _setEl(id, txt)   { const el = document.getElementById(id); if (el) el.textContent = txt; }
  function _setHtml(id, html){ const el = document.getElementById(id); if (el) el.innerHTML = html; }
  function _setW(id, pct)    { const el = document.getElementById(id); if (el) el.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`; }

  /* ════════════════════════════════════════════════
     SALVAR
  ════════════════════════════════════════════════ */
  function save() {
    const name = document.getElementById('s-name')?.value?.trim();
    if (!name) { UI().toast('Informe o nome do serviço.', 'error'); return; }

    const unit  = document.getElementById('s-unit')?.value || 'serviço';
    const cfg   = UNIT_CONFIG[unit] || UNIT_CONFIG['serviço'];
    const vals  = getUnitFieldValues();
    const labor = cfg.laborCalc(vals);
    const expTotal = _expenses.reduce((s, e) => s + e.value, 0);
    const directCost = labor + expTotal;

    if (directCost <= 0) {
      UI().toast('Preencha pelo menos um campo de mão de obra ou adicione um gasto.', 'error');
      return;
    }

    const taxRate = parseFloat(document.getElementById('s-tax-rate')?.value) ?? Calc().getTaxRate(_settings);
    const varRate = parseFloat(document.getElementById('s-var-rate')?.value) ?? 3.5;
    const fixedChoice = document.querySelector('input[name="s-fixed-choice"]:checked')?.value || 'auto';
    const expRateio = window.PC.Expenses?.getRateio
      ? window.PC.Expenses.getRateio()
      : { perHour: 0, rate: _settings.fixedExpensesRate || 10 };
    const hours = vals['s-hours'] || 1;
    let fixedNominal = 0, fixedRate = 0;
    if (fixedChoice === 'auto') {
      if (expRateio.perHour > 0) fixedNominal = expRateio.perHour * hours;
      else fixedRate = expRateio.rate || 10;
    } else {
      fixedNominal = parseFloat(document.getElementById('s-fixed-val')?.value) || 0;
    }

    const profitVal = parseFloat(document.getElementById('s-profit-val')?.value) || 0;
    const profitPct = parseFloat(document.getElementById('s-profit-pct')?.value) || 0;
    const extra = {
      hasDetailedNominals: true,
      nominalCosts: { labor, materials: expTotal },
      fixedExpenseNominal: fixedNominal,
      desiredProfitNominal: profitVal,
      desiredProfitType: _lastProfitTyped === 'percent' ? 'percent' : 'nominal'
    };
    const r = Calc().price(directCost, taxRate, fixedRate, varRate, _lastProfitTyped === 'percent' ? profitPct : 0, extra);

    const itemData = {
      id:                   _editingId || S().generateId(),
      name,
      category:             document.getElementById('s-cat')?.value || '',
      unit,
      pricingMode:          'nominal',
      laborCost:            labor,
      materialsCost:        expTotal,
      hours,
      unitFields:           vals,
      expenseList:          _expenses.map(e => ({ name: e.name, value: e.value })),
      nominalCosts:         { labor, materials: expTotal },
      fixedExpenseNominal:  fixedNominal,
      fixedExpensesRate:    fixedRate,
      variableExpensesRate: varRate,
      taxRate,
      desiredProfitNominal: r.netProfit,
      desiredProfitType:    _lastProfitTyped,
      desiredMargin:        r.netMargin
    };

    S().save(_userId, 'services', itemData);
    load();

    const modal = document.getElementById('svc-modal');
    if (modal) { modal.classList.remove('show'); setTimeout(() => modal.remove(), 200); }

    renderTable(
      document.getElementById('svc-search')?.value || '',
      document.getElementById('svc-cat-filter')?.value || ''
    );
    UI().toast(_editingId ? 'Serviço atualizado!' : 'Serviço cadastrado com sucesso!', 'success');
    _editingId = null;
    PC.Dashboard?.updateBadges?.();
  }

  /* ════════════════════════════════════════════════
     CALCULADORA DA HORA TÉCNICA (ELETRICISTA / AUTÔNOMO)
  ════════════════════════════════════════════════ */
  function openHourlyCalculator() {
    const cfg = _settings.hourlyRateConfig || {};
    const autoFixed = window.PC.Expenses?.calcTotalFixedExpenses ? window.PC.Expenses.calcTotalFixedExpenses(_settings) : 0;

    const incomeGoal  = cfg.incomeGoal  ?? 3000;
    const fixedCosts  = cfg.fixedCosts  ?? (autoFixed > 0 ? autoFixed : 300);
    const toolReserve = cfg.toolReserve ?? 150;
    const workDays    = cfg.workDays    ?? 20;
    const hoursDay    = cfg.hoursDay    ?? 6;
    const billablePct = cfg.billablePct ?? 65;
    const bikeCostKm  = cfg.bikeCostKm  ?? 0.50;
    const riskPct     = cfg.riskPct     ?? 5;

    const modalHtml = `
      <div class="modal-overlay" id="hourly-modal">
        <div class="modal modal-lg">
          <div class="modal-header">
            <div class="modal-title">
              <i class="fa-solid fa-calculator" style="color:var(--accent-light)"></i>
              Calculadora da Hora Técnica (Eletricista Autônomo)
            </div>
            <button class="modal-close" id="hourly-modal-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">
            <div style="margin-bottom:14px">
              <button type="button" class="help-chip" onclick="PC.Services.showHelp('hourly_calc')">
                <i class="fa-solid fa-circle-question"></i> Como funciona o cálculo da Hora Técnica Real?
              </button>
            </div>

            <div class="form-grid">
              <div class="form-group">
                <label>Renda Pessoal Desejada (Seu Salário Líquido R$/mês) *</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control hc-input" id="hc-income" placeholder="3000" min="0" step="50" value="${incomeGoal}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">Quanto você quer levar limpo para casa todo mês</small>
              </div>

              <div class="form-group">
                <label>Custos Fixos Mensais do Negócio (R$/mês) *</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control hc-input" id="hc-fixed" placeholder="300" min="0" step="10" value="${fixedCosts}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">MEI, contador, internet, celular, taxas básicas</small>
              </div>

              <div class="form-group">
                <label>Reserva Mensal para Ferramentas & EPIs (R$/mês)</label>
                <div class="input-icon-wrap">
                  <span class="icon">R$</span>
                  <input type="number" class="form-control hc-input" id="hc-tools" placeholder="150" min="0" step="10" value="${toolReserve}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">Alicates, multímetro, parafusadeira, brocas, EPIs</small>
              </div>

              <div class="form-group">
                <label>Custo por Km do Veículo (R$/km)</label>
                <div class="input-icon-wrap">
                  <span class="icon"><i class="fa-solid fa-motorcycle"></i></span>
                  <input type="number" class="form-control hc-input" id="hc-km-cost" placeholder="0.50" min="0" step="0.05" value="${bikeCostKm}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">Gasolina + manutenção da moto ou carro por km</small>
              </div>

              <div class="form-group">
                <label>Dias Disponíveis no Mês (dias/mês)</label>
                <div class="input-icon-wrap">
                  <span class="icon"><i class="fa-solid fa-calendar-days"></i></span>
                  <input type="number" class="form-control hc-input" id="hc-days" placeholder="20" min="1" max="31" value="${workDays}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">Ex: 20 a 22 dias (segunda a sexta)</small>
              </div>

              <div class="form-group">
                <label>Horas de Trabalho por Dia (h/dia)</label>
                <div class="input-icon-wrap">
                  <span class="icon"><i class="fa-solid fa-clock"></i></span>
                  <input type="number" class="form-control hc-input" id="hc-hours-day" placeholder="6" min="1" max="16" step="0.5" value="${hoursDay}">
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">Tempo total dedicado ao trabalho por dia</small>
              </div>

              <div class="form-group col-span-2">
                <label>Percentual de Horas Realmente Faturáveis (%)</label>
                <div style="display:flex;gap:12px;align-items:center">
                  <input type="range" id="hc-billable-range" min="30" max="95" step="5" value="${billablePct}" style="flex:1">
                  <span style="font-size:1.1rem;font-weight:700;color:var(--accent-light);min-width:55px" id="hc-billable-val">${billablePct}%</span>
                </div>
                <small style="color:var(--text-muted);font-size:0.75rem">
                  65% é a média recomendada para autônomos (desconta tempo no trânsito, WhatsApp e orçamentos não fechados).
                </small>
              </div>
            </div>

            <!-- Card de Resultado da Hora Técnica -->
            <div class="price-breakdown-card" style="margin-top:18px">
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:14px">
                <div class="kpi">
                  <span>Horas Disponíveis no Mês</span>
                  <strong id="hc-res-avail">0 h</strong>
                </div>
                <div class="kpi">
                  <span>Horas Faturáveis Efetivas</span>
                  <strong id="hc-res-billable" style="color:var(--accent-light)">0 h</strong>
                </div>
                <div class="kpi">
                  <span>Necessidade Financeira Mensal</span>
                  <strong id="hc-res-need" style="color:var(--text-primary)">R$ 0,00</strong>
                </div>
              </div>

              <div style="background:rgba(124,58,237,0.12);border:1px solid var(--border-accent);border-radius:var(--r-md);padding:16px;text-align:center">
                <span style="font-size:0.85rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.05em;font-weight:600">Sua Hora Técnica Mínima Recomendada</span>
                <div id="hc-res-rate" style="font-size:2.2rem;font-weight:900;color:var(--accent-light);line-height:1.2;margin:4px 0">R$ 0,00/h</div>
                <p id="hc-res-explanation" style="font-size:0.82rem;color:var(--text-muted);margin:6px 0 0"></p>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" id="hourly-modal-cancel">Cancelar</button>
            <button class="btn btn-primary" id="hourly-modal-save">
              <i class="fa-solid fa-check"></i> Salvar e Definir como Minha Hora Oficial
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    setTimeout(() => document.getElementById('hourly-modal')?.classList.add('show'), 10);

    const closeHourly = () => {
      const m = document.getElementById('hourly-modal');
      if (m) { m.classList.remove('show'); setTimeout(() => m.remove(), 200); }
    };

    document.getElementById('hourly-modal-close')?.addEventListener('click', closeHourly);
    document.getElementById('hourly-modal-cancel')?.addEventListener('click', closeHourly);

    const rangeInput = document.getElementById('hc-billable-range');
    rangeInput?.addEventListener('input', e => {
      const v = e.target.value;
      const lbl = document.getElementById('hc-billable-val');
      if (lbl) lbl.textContent = `${v}%`;
      calcHourlyLive();
    });

    document.querySelectorAll('.hc-input').forEach(inp => {
      inp.addEventListener('input', calcHourlyLive);
    });

    function calcHourlyLive() {
      const income    = parseFloat(document.getElementById('hc-income')?.value) || 0;
      const fixed     = parseFloat(document.getElementById('hc-fixed')?.value) || 0;
      const tools     = parseFloat(document.getElementById('hc-tools')?.value) || 0;
      const days      = parseFloat(document.getElementById('hc-days')?.value) || 20;
      const hoursDay  = parseFloat(document.getElementById('hc-hours-day')?.value) || 6;
      const billPct   = parseFloat(document.getElementById('hc-billable-range')?.value) || 65;

      const available = days * hoursDay;
      const billable  = (available * billPct) / 100;
      const need      = income + fixed + tools;
      const rate      = billable > 0 ? (need / billable) : 0;

      const availEl = document.getElementById('hc-res-avail');
      const billEl  = document.getElementById('hc-res-billable');
      const needEl  = document.getElementById('hc-res-need');
      const rateEl  = document.getElementById('hc-res-rate');
      const expEl   = document.getElementById('hc-res-explanation');

      if (availEl) availEl.textContent = `${available.toFixed(1)} h`;
      if (billEl)  billEl.textContent  = `${billable.toFixed(1)} h`;
      if (needEl)  needEl.textContent  = Fmt().currency(need);
      if (rateEl)  rateEl.textContent  = `${Fmt().currency(rate)}/hora`;

      if (expEl) {
        expEl.textContent = `(${Fmt().currency(income)} retirada + ${Fmt().currency(fixed)} fixos + ${Fmt().currency(tools)} ferramentas) ÷ ${billable.toFixed(1)}h faturáveis no mês.`;
      }

      return { income, fixed, tools, days, hoursDay, billPct, available, billable, need, rate };
    }

    calcHourlyLive();

    document.getElementById('hourly-modal-save')?.addEventListener('click', () => {
      const res = calcHourlyLive();
      const prevBikeCostKm = _settings.hourlyRateConfig?.bikeCostKm ?? 0.50;
      const bikeCostKm = parseFloat(document.getElementById('hc-km-cost')?.value) || 0.50;
      const newHourlyRate = Math.round(res.rate * 100) / 100;

      _settings.hourlyRateConfig = {
        incomeGoal:  res.income,
        fixedCosts:  res.fixed,
        toolReserve: res.tools,
        workDays:    res.days,
        hoursDay:    res.hoursDay,
        billablePct: res.billPct,
        bikeCostKm:  bikeCostKm,
        hourlyRate:  res.rate
      };
      _settings.hourlyRate = newHourlyRate;

      S().saveSettings(_userId, _settings);

      // Atualiza automaticamente todos os serviços cadastrados que usam a hora técnica
      const updatedCount = _syncServicesWithHourlyRate(newHourlyRate, prevBikeCostKm, bikeCostKm);

      closeHourly();
      PC.App?.reloadSettings?.();
      load();

      const activePage = document.querySelector('.nav-item.active')?.dataset?.nav || 'services';
      if (PC.App?.navigate) {
        PC.App.navigate(activePage);
      } else {
        const content = document.getElementById('main-content');
        if (content) render(content);
      }
      PC.Dashboard?.updateBadges?.();

      const msg = updatedCount > 0
        ? `Hora técnica definida em ${Fmt().currency(newHourlyRate)}/h! ${updatedCount} serviço(s) recalculado(s) automaticamente. ⚡`
        : `Hora técnica definida em ${Fmt().currency(newHourlyRate)}/h! ⚡`;
      UI().toast(msg, 'success');
    });
  }

  /**
   * Recalcula automaticamente todos os serviços já cadastrados que dependem da Hora Técnica
   * (unidades: hora, serviço, visita, km, mensal) e custo por km (visita).
   */
  function _syncServicesWithHourlyRate(newHourlyRate, prevBikeCostKm, newBikeCostKm) {
    const HOURLY_UNITS = new Set(['hora', 'serviço', 'visita', 'km', 'mensal']);
    const allServices = S().getAll(_userId, 'services');
    let updatedCount = 0;

    allServices.forEach(svc => {
      const unit = svc.unit || 'serviço';
      if (!HOURLY_UNITS.has(unit)) return;

      const cfg = UNIT_CONFIG[unit];
      if (!cfg) return;

      const vals = { ...(svc.unitFields || {}) };
      if (vals['s-hours'] === undefined && svc.hours) {
        vals['s-hours'] = svc.hours;
      }

      vals['s-hour-rate'] = newHourlyRate;

      if (unit === 'visita') {
        const curKmCost = vals['s-km-cost'];
        if (curKmCost === undefined || Math.abs((parseFloat(curKmCost) || 0) - prevBikeCostKm) < 0.01) {
          vals['s-km-cost'] = newBikeCostKm;
        }
      }

      const newLabor = cfg.laborCalc(vals);
      const expTotal = (svc.expenseList || []).reduce((s, e) => s + (parseFloat(e.value) || 0), 0) || (parseFloat(svc.materialsCost) || 0);

      const updatedSvc = {
        ...svc,
        unitFields: vals,
        laborCost: newLabor,
        nominalCosts: {
          ...(svc.nominalCosts || {}),
          labor: newLabor,
          materials: expTotal
        }
      };

      // Recalcula lucro/margem consistente com o modo escolhido no serviço
      const calcRes = Calc().calcService(updatedSvc, _settings);
      if (svc.desiredProfitType === 'percent') {
        updatedSvc.desiredProfitNominal = calcRes.netProfit;
      } else {
        updatedSvc.desiredMargin = calcRes.netMargin;
      }

      S().save(_userId, 'services', updatedSvc);
      updatedCount++;
    });

    return updatedCount;
  }

  /* ════════════════════════════════════════════════
     IMPORTAR CATÁLOGO DE ELÉTRICA (PRESETS REAIS)
  ════════════════════════════════════════════════ */
  function importElectricCatalog() {
    const calcHour = _settings.hourlyRate || (_settings.hourlyRateConfig?.hourlyRate) || 60;
    const bikeCostKm = _settings.hourlyRateConfig?.bikeCostKm ?? 0.50;
    const visitKm = 16;
    const visitTravelCost = visitKm * bikeCostKm;

    const ELECTRIC_PRESETS = [
      {
        name: 'Visita Técnica e Diagnóstico Elétrico',
        category: 'Diagnóstico',
        unit: 'visita',
        hours: 1,
        unitFields: { 's-hours': 1, 's-hour-rate': calcHour, 's-km': visitKm, 's-km-cost': bikeCostKm },
        laborCost: calcHour + visitTravelCost,
        materialsCost: 0,
        desiredProfitNominal: Math.max(30, Math.round(calcHour * 0.5)),
        expenseList: [{ name: `Combustível / Deslocamento (${visitKm}km)`, value: visitTravelCost }]
      },
      {
        name: 'Troca / Instalação de Tomada Simples ou Dupla',
        category: 'Instalação',
        unit: 'serviço',
        hours: 0.5,
        unitFields: { 's-hours': 0.5, 's-hour-rate': calcHour },
        laborCost: calcHour * 0.5,
        materialsCost: 0,
        desiredProfitNominal: 25,
        expenseList: []
      },
      {
        name: 'Troca / Instalação de Interruptor (Simples ou Paralelo)',
        category: 'Instalação',
        unit: 'serviço',
        hours: 0.75,
        unitFields: { 's-hours': 0.75, 's-hour-rate': calcHour },
        laborCost: calcHour * 0.75,
        materialsCost: 0,
        desiredProfitNominal: 30,
        expenseList: []
      },
      {
        name: 'Instalação / Substituição de Chuveiro Elétrico',
        category: 'Instalação',
        unit: 'serviço',
        hours: 1.5,
        unitFields: { 's-hours': 1.5, 's-hour-rate': calcHour },
        laborCost: calcHour * 1.5,
        materialsCost: 15,
        desiredProfitNominal: 45,
        expenseList: [{ name: 'Conectores Wago/Cerâmico + veda rosca', value: 15 }]
      },
      {
        name: 'Instalação de Luminária / Plafon / Painel LED',
        category: 'Iluminação',
        unit: 'serviço',
        hours: 1.5,
        unitFields: { 's-hours': 1.5, 's-hour-rate': calcHour },
        laborCost: calcHour * 1.5,
        materialsCost: 10,
        desiredProfitNominal: 40,
        expenseList: [{ name: 'Buchas, parafusos e fita isolante', value: 10 }]
      },
      {
        name: 'Instalação e Balanceamento de Ventilador de Teto',
        category: 'Instalação',
        unit: 'serviço',
        hours: 2.5,
        unitFields: { 's-hours': 2.5, 's-hour-rate': calcHour },
        laborCost: calcHour * 2.5,
        materialsCost: 15,
        desiredProfitNominal: 60,
        expenseList: [{ name: 'Conectores, parafusos e isolamento', value: 15 }]
      },
      {
        name: 'Substituição de Disjuntor no QDC',
        category: 'Quadro de Distribuição',
        unit: 'serviço',
        hours: 1,
        unitFields: { 's-hours': 1, 's-hour-rate': calcHour },
        laborCost: calcHour * 1,
        materialsCost: 0,
        desiredProfitNominal: 35,
        expenseList: []
      },
      {
        name: 'Montagem / Reforma de Quadro de Distribuição (QDC com DR e DPS)',
        category: 'Quadro de Distribuição',
        unit: 'serviço',
        hours: 6,
        unitFields: { 's-hours': 6, 's-hour-rate': calcHour },
        laborCost: calcHour * 6,
        materialsCost: 50,
        desiredProfitNominal: 180,
        expenseList: [{ name: 'Terminais ilhós, barramento pente e anilhas', value: 50 }]
      },
      {
        name: 'Passagem de Circuito Dedicado (Ar-Condicionado / Micro-ondas)',
        category: 'Infraestrutura',
        unit: 'serviço',
        hours: 3,
        unitFields: { 's-hours': 3, 's-hour-rate': calcHour },
        laborCost: calcHour * 3,
        materialsCost: 20,
        desiredProfitNominal: 80,
        expenseList: [{ name: 'Guia passa-fio, vaselina industrial, fita', value: 20 }]
      }
    ];

    if (!confirm(`Deseja importar o catálogo com ${ELECTRIC_PRESETS.length} serviços elétricos essenciais baseados na sua hora técnica (${Fmt().currency(calcHour)}/h)?`)) {
      return;
    }

    const taxRate   = Calc().getTaxRate(_settings);
    const expRateio = window.PC.Expenses?.getRateio ? window.PC.Expenses.getRateio() : { perHour: 0, rate: _settings.fixedExpensesRate || 10 };

    let addedCount = 0;
    ELECTRIC_PRESETS.forEach(p => {
      const already = _items.some(i => i.name.toLowerCase().trim() === p.name.toLowerCase().trim());
      if (!already) {
        const directCost = p.laborCost + p.materialsCost;
        const fixedNominal = expRateio.perHour > 0 ? (expRateio.perHour * p.hours) : 0;
        const extra = {
          hasDetailedNominals: true,
          nominalCosts: { labor: p.laborCost, materials: p.materialsCost },
          fixedExpenseNominal: fixedNominal,
          desiredProfitNominal: p.desiredProfitNominal,
          desiredProfitType: 'nominal'
        };
        const r = Calc().price(directCost, taxRate, fixedNominal ? 0 : (expRateio.rate || 10), 3.5, 0, extra);

        const newSvc = {
          id:                   S().generateId(),
          name:                 p.name,
          category:             p.category,
          unit:                 p.unit,
          pricingMode:          'nominal',
          laborCost:            p.laborCost,
          materialsCost:        p.materialsCost,
          hours:                p.hours,
          unitFields:           p.unitFields,
          expenseList:          p.expenseList,
          nominalCosts:         { labor: p.laborCost, materials: p.materialsCost },
          fixedExpenseNominal:  fixedNominal,
          fixedExpensesRate:    fixedNominal ? 0 : (expRateio.rate || 10),
          variableExpensesRate: 3.5,
          taxRate:              taxRate,
          desiredProfitNominal: r.netProfit,
          desiredProfitType:    'nominal',
          desiredMargin:        r.netMargin
        };

        S().save(_userId, 'services', newSvc);
        addedCount++;
      }
    });

    load();
    const content = document.getElementById('main-content');
    if (content) render(content);

    if (addedCount > 0) {
      UI().toast(`${addedCount} serviços elétricos adicionados ao catálogo com sucesso! ⚡`, 'success');
    } else {
      UI().toast('Todos os serviços elétricos já estavam cadastrados no catálogo.', 'info');
    }
    PC.Dashboard?.updateBadges?.();
  }

  /* ════════════════════════════════════════════════
     POP-UPS DE AJUDA & EXPLICAÇÕES (SOB DEMANDA)
  ════════════════════════════════════════════════ */
  function showHelp(topic) {
    switch (topic) {
      case 'services_vs_quotes':
        UI().help(
          'Serviços vs Orçamentos',
          `<p style="margin-bottom:12px">Entenda a diferença de forma bem simples:</p>
           <ul style="padding-left:18px;margin-bottom:14px">
             <li style="margin-bottom:8px"><strong>Serviços:</strong> é a sua tabela base de preços por tipo de trabalho (ex: <em>Troca de tomada</em>, <em>Instalação de chuveiro</em>, <em>Visita técnica</em>). Aqui você define quanto vale seu trabalho por hora, por diária ou por serviço para consultar sempre.</li>
             <li><strong>Orçamentos:</strong> é a proposta comercial formal feita para um cliente específico (ex: <em>Sr. Carlos - Reforma Elétrica</em>). Nele você coloca o endereço do cliente, prazo de entrega, forma de pagamento e gera o PDF profissional para enviar no WhatsApp.</li>
           </ul>
           <div style="background:var(--bg-tertiary);padding:10px 12px;border-radius:var(--r-md);font-size:0.82rem;border:1px solid var(--border)">
             💡 <strong>Dica de ouro:</strong> Cadastre seus serviços aqui primeiro. Depois, ao criar um orçamento para um cliente, você pode puxar seus serviços prontos com 1 clique!
           </div>`
        );
        break;

      case 'labor':
        UI().help(
          'O que é Mão de Obra?',
          `<p style="margin-bottom:12px"><strong>Mão de Obra é o custo do seu tempo de trabalho.</strong></p>
           <p style="margin-bottom:12px">Pense assim: se você precisasse contratar um colega para executar esse serviço no seu lugar, ou se você fosse funcionário da sua própria empresa, quanto receberia pelo tempo dedicado a essa tarefa?</p>
           <div style="background:rgba(245,158,11,0.1);padding:12px;border-radius:var(--r-md);border:1px solid rgba(245,158,11,0.3);margin-bottom:12px">
             ⚠️ <strong>Mão de obra NÃO é o lucro do negócio!</strong><br>
             Ela é a sua remuneração pelo esforço físico e técnico. O lucro da sua empresa vem depois, na etapa de Lucro Desejado.
           </div>`
        );
        break;

      case 'profit_vs_labor':
        UI().help(
          'Mão de Obra vs Lucro Limpo',
          `<p style="margin-bottom:12px"><strong>Por que são coisas diferentes?</strong></p>
           <ul style="padding-left:18px;margin-bottom:14px">
             <li style="margin-bottom:10px">💪 <strong>Mão de Obra:</strong> paga o seu tempo e cansaço físico. É o equivalente ao seu "salário" diário de eletricista.</li>
             <li>💰 <strong>Lucro Limpo:</strong> é o dinheiro que sobra livre na empresa depois de pagar todas as contas (seu tempo, materiais, contas fixas, impostos e combustível).</li>
           </ul>
           <p style="font-size:0.83rem;color:var(--text-muted)">
             É o lucro que permite comprar ferramentas melhores (multímetro, parafusadeira), ter dinheiro guardado para imprevistos e crescer profissionalmente!
           </p>`
        );
        break;

      case 'hourly_calc':
        UI().help(
          'Como funciona a Hora Técnica Real?',
          `<p style="margin-bottom:12px">Nenhum profissional autônomo fatura 100% das 8 horas do dia. Existe o tempo no trânsito, ida à loja de materiais, atendimento no WhatsApp e orçamentos que o cliente não fecha.</p>
           <p style="margin-bottom:12px">A fórmula calcula quanto você <strong>precisa cobrar por hora faturável</strong> para pagar tudo e sobrar seu salário limpo:</p>
           <div style="background:var(--bg-tertiary);padding:12px;border-radius:var(--r-md);font-size:0.84rem;border:1px solid var(--border);margin-bottom:12px">
             <strong>Hora Técnica = (Salário Desejado + Contas Fixas + Reserva Ferramentas) ÷ Horas Faturáveis</strong>
           </div>
           <p style="font-size:0.83rem;color:var(--text-muted)">
             Com 65% de aproveitamento faturável, sua hora cobre exatamente sua vida pessoal e a reposição das suas ferramentas.
           </p>`
        );
        break;
    }
  }

  function showBreakdownHelp() {
    if (!_currentBreakdownHtml) return;
    UI().help('💡 Raio-X do Preço do Serviço', _currentBreakdownHtml);
  }

  /* ════════════════════════════════════════════════
     API PÚBLICA
  ════════════════════════════════════════════════ */
  function openEdit(id) { openModal(id); }

  function remove(id) {
    if (!confirm('Excluir este serviço?')) return;
    S().remove(_userId, 'services', id);
    load();
    renderTable(
      document.getElementById('svc-search')?.value || '',
      document.getElementById('svc-cat-filter')?.value || ''
    );
    UI().toast('Serviço excluído.', 'success');
    PC.Dashboard?.updateBadges?.();
  }

  function getItems()    { return _items; }
  function getSettings() { return _settings; }

  return {
    init,
    render,
    refresh,
    openEdit,
    remove,
    getItems,
    getSettings,
    openHourlyCalculator,
    importElectricCatalog,
    showHelp,
    showBreakdownHelp
  };

})();
