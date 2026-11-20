/* =====================================================
   PREÇO CERTO — Financial Calculations Engine
   Suporta modo percentual (%) e valores nominais em R$:
   deslocamento, insumos/materiais, funcionário, alimentação,
   contas de luz, gás, IPVA, taxas e lucro nominal.
   ===================================================== */
window.PC = window.PC || {};

window.PC.Calc = (function () {

  /**
   * Get effective tax rate % based on regime and settings
   */
  function getTaxRate(settings) {
    if (!settings) return 6;
    const regime = settings.taxRegime || 'simples';
    const taxes  = settings.taxes || {};

    switch (regime) {
      case 'simples':
        return parseFloat(taxes.simples?.rate) || 6;
      case 'presumido': {
        const t = taxes.presumido || {};
        return (parseFloat(t.irpj)||0) + (parseFloat(t.csll)||0) +
               (parseFloat(t.pis)||0)  + (parseFloat(t.cofins)||0);
      }
      case 'real': {
        const t = taxes.real || {};
        return (parseFloat(t.irpj)||0) + (parseFloat(t.csll)||0) +
               (parseFloat(t.pis)||0)  + (parseFloat(t.cofins)||0);
      }
      case 'mei':
        return parseFloat(taxes.mei?.rate) || 0;
      case 'custom':
        return parseFloat(taxes.custom?.rate) || 0;
      default:
        return 0;
    }
  }

  /**
   * Core pricing formula (Brazilian Markup divisor + nominal costs support)
   * Preço = CustoTotal / (1 - totalDeductionsPct/100)
   *
   * @param {number} cost              - direct base cost (R$)
   * @param {number} taxRate           - impostos (%)
   * @param {number} fixedExpRate      - despesas fixas rateadas (%)
   * @param {number} variableExpRate   - despesas variáveis / cartão (%)
   * @param {number} desiredMargin     - margem líquida desejada (%)
   * @param {object} [extra]           - opções e valores nominais (R$)
   * @returns {object} - all financial indicators
   */
  function price(cost, taxRate, fixedExpRate, variableExpRate, desiredMargin, extra = {}) {
    cost            = parseFloat(cost)            || 0;
    taxRate         = parseFloat(taxRate)         || 0;
    fixedExpRate    = parseFloat(fixedExpRate)    || 0;
    variableExpRate = parseFloat(variableExpRate) || 0;
    desiredMargin   = parseFloat(desiredMargin)   || 0;

    const nominalCosts     = extra.nominalCosts || {};
    const materialsCost    = parseFloat(nominalCosts.materials)    || 0;
    const displacementCost = parseFloat(nominalCosts.displacement) || 0;
    const laborCost        = parseFloat(nominalCosts.labor)        || 0;
    const foodCost         = parseFloat(nominalCosts.food)         || 0;
    const packagingCost    = parseFloat(nominalCosts.packaging)    || 0;
    const otherCost        = parseFloat(nominalCosts.other)        || 0;

    // Se possui detalhamento nominal, o custo direto é a soma dos componentes
    const hasDetailedNominals = extra.hasDetailedNominals || false;
    let directCost = cost;
    if (hasDetailedNominals) {
      directCost = materialsCost + displacementCost + laborCost + foodCost + packagingCost + otherCost;
    }

    const fixedExpenseNominal    = parseFloat(extra.fixedExpenseNominal)    || 0;
    const variableExpenseNominal = parseFloat(extra.variableExpenseNominal) || 0;
    const desiredProfitNominal   = parseFloat(extra.desiredProfitNominal)   || 0;
    const desiredProfitType      = extra.desiredProfitType || 'percent'; // 'nominal' | 'percent'

    // Se foi definido valor nominal de despesa fixa em R$, zera a taxa % para não duplicar cobrança
    const effectiveFixedRate = fixedExpenseNominal > 0 ? 0 : fixedExpRate;

    const totalNominalBase = directCost + fixedExpenseNominal + variableExpenseNominal;

    let suggestedPrice = 0;
    let netProfit = 0;
    let netMargin = 0;
    let totalDeductionsPct = 0;

    if (desiredProfitType === 'nominal' && desiredProfitNominal > 0) {
      // Modo Lucro Nominal Desejado em R$
      const percentDeductions = taxRate + effectiveFixedRate + variableExpRate;
      totalDeductionsPct = percentDeductions;
      if (percentDeductions >= 100) {
        return {
          suggestedPrice:    0,
          markup:            0,
          grossProfit:       0,
          grossMargin:       0,
          taxes:             0,
          fixedExpenses:     0,
          variableExpenses:  0,
          netProfit:         0,
          netMargin:         0,
          breakEven:         0,
          totalDeductionsPct,
          error: 'A soma de impostos e despesas percentuais não pode atingir ou ultrapassar 100%.'
        };
      }
      suggestedPrice = (totalNominalBase + desiredProfitNominal) / (1 - percentDeductions / 100);
      netProfit = desiredProfitNominal;
      netMargin = suggestedPrice > 0 ? (netProfit / suggestedPrice) * 100 : 0;
      totalDeductionsPct = percentDeductions + netMargin;
    } else {
      // Modo Margem Percentual (%) padrão
      totalDeductionsPct = taxRate + effectiveFixedRate + variableExpRate + desiredMargin;
      if (totalDeductionsPct >= 100) {
        return {
          suggestedPrice:    0,
          markup:            0,
          grossProfit:       0,
          grossMargin:       0,
          taxes:             0,
          fixedExpenses:     0,
          variableExpenses:  0,
          netProfit:         0,
          netMargin:         0,
          breakEven:         0,
          totalDeductionsPct,
          error: 'A soma de deduções não pode atingir ou ultrapassar 100%.'
        };
      }
      suggestedPrice = totalNominalBase / (1 - totalDeductionsPct / 100);
      netMargin = desiredMargin;
      netProfit = suggestedPrice * (desiredMargin / 100);
    }

    const grossProfit      = suggestedPrice - directCost;
    const grossMargin      = suggestedPrice > 0 ? (grossProfit / suggestedPrice) * 100 : 0;

    const taxes            = suggestedPrice * (taxRate / 100);
    const fixedExpenses    = fixedExpenseNominal + (suggestedPrice * (effectiveFixedRate / 100));
    const variableExpenses = variableExpenseNominal + (suggestedPrice * (variableExpRate / 100));

    const markup = directCost > 0 ? suggestedPrice / directCost : 0;

    // Preço mínimo viável cobrindo custos + taxas com lucro zero
    const basePct = taxRate + effectiveFixedRate + variableExpRate;
    const minPrice = basePct < 100 ? totalNominalBase / (1 - basePct / 100) : 0;

    return {
      suggestedPrice,
      markup,
      grossProfit,
      grossMargin,
      taxes,
      fixedExpenses,
      variableExpenses,
      netProfit,
      netMargin,
      totalDeductionsPct,
      cost: directCost,
      directCost,
      materialsCost,
      displacementCost,
      laborCost,
      foodCost,
      packagingCost,
      otherCost,
      fixedExpenseNominal,
      variableExpenseNominal,
      desiredProfitNominal: netProfit,
      minPrice,
      error: null
    };
  }

  /**
   * Minimum viable price (covering costs + deductions, zero margin)
   */
  function minimumPrice(cost, taxRate, fixedExpRate, variableExpRate, extra = {}) {
    return price(cost, taxRate, fixedExpRate, variableExpRate, 0, {
      ...extra,
      desiredProfitType: 'percent',
      desiredProfitNominal: 0
    }).suggestedPrice;
  }

  /**
   * Price with specific discount applied
   */
  function priceWithDiscount(suggestedPrice, discountPct) {
    discountPct = parseFloat(discountPct) || 0;
    return suggestedPrice * (1 - discountPct / 100);
  }

  /**
   * Calculate product pricing
   */
  function calcProduct(product, settings) {
    const taxRate         = getTaxRate(settings);
    const fixedExpRate    = parseFloat(product.fixedExpensesRate ?? settings.fixedExpensesRate ?? 10);
    const variableExpRate = parseFloat(product.variableExpensesRate ?? settings.variableExpensesRate ?? 5);
    const cost            = parseFloat(product.acquisitionCost) || 0;
    const desiredMargin   = parseFloat(product.desiredMargin)   || 0;
    const maxDiscount     = parseFloat(product.maxDiscount)     || 0;

    const extra = {
      pricingMode:            product.pricingMode,
      hasDetailedNominals:    product.pricingMode === 'nominal' || !!product.nominalCosts,
      nominalCosts:           product.nominalCosts,
      fixedExpenseNominal:    product.fixedExpenseNominal,
      variableExpenseNominal: product.variableExpenseNominal,
      desiredProfitNominal:   product.desiredProfitNominal,
      desiredProfitType:      product.desiredProfitType
    };

    const result = price(cost, taxRate, fixedExpRate, variableExpRate, desiredMargin, extra);
    result.cost            = result.cost ?? cost;
    result.taxRate         = taxRate;
    result.fixedExpRate    = fixedExpRate;
    result.variableExpRate = variableExpRate;
    result.desiredMargin   = desiredMargin;
    result.minPrice        = minimumPrice(result.cost, taxRate, fixedExpRate, variableExpRate, extra);
    result.discountedPrice = priceWithDiscount(result.suggestedPrice, maxDiscount);
    result.nominalCosts    = product.nominalCosts || {};
    return result;
  }

  /**
   * Calculate service pricing
   */
  function calcService(service, settings) {
    const taxRate         = getTaxRate(settings);
    const fixedExpRate    = parseFloat(service.fixedExpensesRate ?? settings.fixedExpensesRate ?? 10);
    const variableExpRate = parseFloat(service.variableExpensesRate ?? settings.variableExpensesRate ?? 5);
    const laborCost       = parseFloat(service.laborCost)     || 0;
    const materialsCost   = parseFloat(service.materialsCost) || 0;
    const cost            = laborCost + materialsCost;
    const desiredMargin   = parseFloat(service.desiredMargin) || 0;
    const hours           = parseFloat(service.hours)         || 1;

    const extra = {
      pricingMode:            service.pricingMode,
      hasDetailedNominals:    service.pricingMode === 'nominal' || !!service.nominalCosts,
      nominalCosts:           service.nominalCosts || { labor: laborCost, materials: materialsCost },
      fixedExpenseNominal:    service.fixedExpenseNominal,
      variableExpenseNominal: service.variableExpenseNominal,
      desiredProfitNominal:   service.desiredProfitNominal,
      desiredProfitType:      service.desiredProfitType
    };

    const result = price(cost, taxRate, fixedExpRate, variableExpRate, desiredMargin, extra);
    result.cost            = result.cost ?? cost;
    result.laborCost       = service.nominalCosts?.labor ?? laborCost;
    result.materialsCost   = service.nominalCosts?.materials ?? materialsCost;
    result.taxRate         = taxRate;
    result.fixedExpRate    = fixedExpRate;
    result.variableExpRate = variableExpRate;
    result.desiredMargin   = desiredMargin;
    result.minPrice        = minimumPrice(result.cost, taxRate, fixedExpRate, variableExpRate, extra);
    result.hourlyRate      = hours > 0 ? result.suggestedPrice / hours : result.suggestedPrice;
    result.nominalCosts    = service.nominalCosts || {};
    return result;
  }

  /**
   * Calculate recipe pricing
   * Ingredients → waste → packaging + labor + gas + energy → price per portion
   */
  function calcRecipe(recipe, settings) {
    const taxRate         = getTaxRate(settings);
    const fixedExpRate    = parseFloat(recipe.fixedExpensesRate ?? settings.fixedExpensesRate ?? 10);
    const variableExpRate = parseFloat(recipe.variableExpensesRate ?? settings.variableExpensesRate ?? 5);
    const desiredMargin   = parseFloat(recipe.desiredMargin) || 0;
    const wastePct        = parseFloat(recipe.wastePct)      || 0;
    const yieldAmt        = parseFloat(recipe.yield)         || 1;
    const packagingCost   = parseFloat(recipe.packagingCost) || 0;
    const laborCost       = parseFloat(recipe.laborCost)     || 0;
    const gasCost         = parseFloat(recipe.gasCost)       || 0;
    const energyCost      = parseFloat(recipe.energyCost)    || 0;
    const deliveryCost    = parseFloat(recipe.deliveryCost)  || 0;

    // Sum ingredients
    const ingredientsCost = (recipe.ingredients || []).reduce((sum, ing) => {
      const qty  = parseFloat(ing.quantity) || 0;
      const unit = parseFloat(ing.unitCost) || 0;
      return sum + (qty * unit);
    }, 0);

    const wasteAdjustedCost = ingredientsCost * (1 + wastePct / 100);
    const totalRecipeCost   = wasteAdjustedCost + packagingCost + laborCost + gasCost + energyCost + deliveryCost;
    const costPerPortion    = yieldAmt > 0 ? totalRecipeCost / yieldAmt : totalRecipeCost;

    const extra = {
      pricingMode:            recipe.pricingMode,
      fixedExpenseNominal:    recipe.fixedExpenseNominal ? recipe.fixedExpenseNominal / yieldAmt : 0,
      desiredProfitNominal:   recipe.desiredProfitNominal ? recipe.desiredProfitNominal / yieldAmt : 0,
      desiredProfitType:      recipe.desiredProfitType
    };

    const result = price(costPerPortion, taxRate, fixedExpRate, variableExpRate, desiredMargin, extra);
    result.ingredientsCost     = ingredientsCost;
    result.wasteAdjustedCost   = wasteAdjustedCost;
    result.totalRecipeCost     = totalRecipeCost;
    result.costPerPortion      = costPerPortion;
    result.cost                = costPerPortion;
    result.taxRate             = taxRate;
    result.fixedExpRate        = fixedExpRate;
    result.variableExpRate     = variableExpRate;
    result.desiredMargin       = desiredMargin;
    result.gasCost             = gasCost;
    result.energyCost          = energyCost;
    result.deliveryCost        = deliveryCost;
    result.packagingCost       = packagingCost;
    result.laborCost           = laborCost;
    result.minPrice            = minimumPrice(costPerPortion, taxRate, fixedExpRate, variableExpRate, extra);
    result.suggestedPriceTotal = result.suggestedPrice * yieldAmt;
    return result;
  }

  /**
   * Calculate ficha técnica pricing
   * Components → waste → overhead → packaging + labor + energy → price
   */
  function calcFicha(ficha, settings) {
    const taxRate         = getTaxRate(settings);
    const fixedExpRate    = parseFloat(ficha.fixedExpensesRate ?? settings.fixedExpensesRate ?? 10);
    const variableExpRate = parseFloat(ficha.variableExpensesRate ?? settings.variableExpensesRate ?? 5);
    const desiredMargin   = parseFloat(ficha.desiredMargin) || 0;
    const wastePct        = parseFloat(ficha.wastePct)      || 0;
    const overheadPct     = parseFloat(ficha.overheadPct)   || 0;
    const packagingCost   = parseFloat(ficha.packagingCost) || 0;
    const laborPerUnit    = parseFloat(ficha.laborPerUnit)  || 0;
    const energyCost      = parseFloat(ficha.energyCost)    || 0;
    const freightCost     = parseFloat(ficha.freightCost)   || 0;
    const quantity        = parseFloat(ficha.quantity)      || 1;

    // Sum components
    const componentsCost = (ficha.components || []).reduce((sum, comp) => {
      const qty  = parseFloat(comp.quantity) || 0;
      const unit = parseFloat(comp.unitCost) || 0;
      return sum + (qty * unit);
    }, 0);

    const wasteAdjusted = componentsCost * (1 + wastePct / 100);
    const withOverhead  = wasteAdjusted   * (1 + overheadPct / 100);
    const totalBatch    = withOverhead + packagingCost + (laborPerUnit * quantity) + energyCost + freightCost;
    const unitCost      = quantity > 0 ? totalBatch / quantity : totalBatch;

    const extra = {
      pricingMode:            ficha.pricingMode,
      fixedExpenseNominal:    ficha.fixedExpenseNominal ? ficha.fixedExpenseNominal / quantity : 0,
      desiredProfitNominal:   ficha.desiredProfitNominal ? ficha.desiredProfitNominal / quantity : 0,
      desiredProfitType:      ficha.desiredProfitType
    };

    const result = price(unitCost, taxRate, fixedExpRate, variableExpRate, desiredMargin, extra);
    result.componentsCost      = componentsCost;
    result.wasteAdjusted       = wasteAdjusted;
    result.withOverhead        = withOverhead;
    result.totalBatch          = totalBatch;
    result.unitCost            = unitCost;
    result.cost                = unitCost;
    result.taxRate             = taxRate;
    result.fixedExpRate        = fixedExpRate;
    result.variableExpRate     = variableExpRate;
    result.desiredMargin       = desiredMargin;
    result.energyCost          = energyCost;
    result.freightCost         = freightCost;
    result.minPrice            = minimumPrice(unitCost, taxRate, fixedExpRate, variableExpRate, extra);
    result.suggestedPriceTotal = result.suggestedPrice * quantity;
    return result;
  }

  /**
   * Helpers for Fixed Expenses (Contas de Luz, Gás, IPVA, Salários, etc.)
   */
  function calcTotalFixedExpenses(fixedExpenses) {
    return (fixedExpenses || []).reduce((sum, exp) => sum + (parseFloat(exp.value) || 0), 0);
  }

  function calcFixedExpensesRate(fixedExpenses, monthlyRevenue) {
    const total = calcTotalFixedExpenses(fixedExpenses);
    const rev   = parseFloat(monthlyRevenue) || 0;
    if (rev <= 0) return 0;
    return (total / rev) * 100;
  }

  function calcFixedPerUnit(fixedExpenses, monthlyUnits) {
    const total = calcTotalFixedExpenses(fixedExpenses);
    const units = parseFloat(monthlyUnits) || 0;
    if (units <= 0) return 0;
    return total / units;
  }

  function calcFixedPerHour(fixedExpenses, monthlyHours) {
    const total = calcTotalFixedExpenses(fixedExpenses);
    const hours = parseFloat(monthlyHours) || 0;
    if (hours <= 0) return 0;
    return total / hours;
  }

  /**
   * Summary stats for dashboard
   */
  function summaryStats(items, type, settings) {
    if (!items || !items.length) {
      return { count: 0, avgMargin: 0, best: null, worst: null, lowMarginCount: 0, calculated: [] };
    }

    const calculated = items.map(item => {
      let r;
      switch (type) {
        case 'products': r = calcProduct(item, settings); break;
        case 'services': r = calcService(item, settings); break;
        case 'recipes':  r = calcRecipe(item, settings);  break;
        case 'fichas':   r = calcFicha(item, settings);   break;
        default: r = { netMargin: 0, suggestedPrice: 0 };
      }
      return { ...item, _result: r };
    });

    const margins        = calculated.map(i => i._result.netMargin || 0);
    const avgMargin      = margins.reduce((a, b) => a + b, 0) / margins.length;
    const sorted         = [...calculated].sort((a, b) => b._result.netMargin - a._result.netMargin);
    const lowMarginCount = calculated.filter(i => i._result.netMargin < 10).length;

    return {
      count: items.length,
      avgMargin,
      best:  sorted[0]   || null,
      worst: sorted[sorted.length - 1] || null,
      lowMarginCount,
      calculated
    };
  }

  return {
    getTaxRate,
    price,
    minimumPrice,
    priceWithDiscount,
    calcProduct,
    calcService,
    calcRecipe,
    calcFicha,
    calcTotalFixedExpenses,
    calcFixedExpensesRate,
    calcFixedPerUnit,
    calcFixedPerHour,
    summaryStats
  };

})();
