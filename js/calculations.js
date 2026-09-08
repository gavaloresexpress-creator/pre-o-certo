/* =====================================================
   PREÇO CERTO — Financial Calculations Engine
   Formula: Preço = Custo / (1 - (Impostos% + Despesas% + Margem%) / 100)
   ===================================================== */
window.PC = window.PC || {};

window.PC.Calc = (function () {

  /**
   * Get effective tax rate % based on regime and settings
   */
  function getTaxRate(settings) {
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
   * Core pricing formula (Brazilian standard)
   * Preço = Custo / (1 - totalDeductions/100)
   *
   * @param {number} cost              - direct cost (R$)
   * @param {number} taxRate           - impostos (%)
   * @param {number} fixedExpRate      - despesas fixas rateadas (%)
   * @param {number} variableExpRate   - despesas variáveis (%)
   * @param {number} desiredMargin     - margem líquida desejada (%)
   * @returns {object} - all financial indicators
   */
  function price(cost, taxRate, fixedExpRate, variableExpRate, desiredMargin) {
    cost            = parseFloat(cost)            || 0;
    taxRate         = parseFloat(taxRate)         || 0;
    fixedExpRate    = parseFloat(fixedExpRate)    || 0;
    variableExpRate = parseFloat(variableExpRate) || 0;
    desiredMargin   = parseFloat(desiredMargin)   || 0;

    const totalDeductionsPct = taxRate + fixedExpRate + variableExpRate + desiredMargin;

    if (totalDeductionsPct >= 100) {
      // Invalid — can't price, deductions ≥ 100%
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

    const suggestedPrice = cost / (1 - totalDeductionsPct / 100);

    const grossProfit      = suggestedPrice - cost;
    const grossMargin      = (grossProfit / suggestedPrice) * 100;

    const taxes            = suggestedPrice * (taxRate / 100);
    const fixedExpenses    = suggestedPrice * (fixedExpRate / 100);
    const variableExpenses = suggestedPrice * (variableExpRate / 100);

    const netProfit  = grossProfit - taxes - fixedExpenses - variableExpenses;
    const netMargin  = (netProfit / suggestedPrice) * 100;

    const markup = suggestedPrice / cost;

    // Break-even: monthly fixed expenses / contribution margin %
    // (User fills monthly fixed expenses in settings)
    const breakEven = null; // Calculated separately with settings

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
      error: null
    };
  }

  /**
   * Minimum viable price (covering costs + deductions, zero margin)
   */
  function minimumPrice(cost, taxRate, fixedExpRate, variableExpRate) {
    return price(cost, taxRate, fixedExpRate, variableExpRate, 0).suggestedPrice;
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
    const fixedExpRate    = parseFloat(product.fixedExpensesRate)    || parseFloat(settings.fixedExpensesRate)  || 0;
    const variableExpRate = parseFloat(product.variableExpensesRate) || parseFloat(settings.variableExpensesRate)|| 0;
    const cost            = parseFloat(product.acquisitionCost)      || 0;
    const desiredMargin   = parseFloat(product.desiredMargin)        || 0;
    const maxDiscount     = parseFloat(product.maxDiscount)          || 0;

    const result = price(cost, taxRate, fixedExpRate, variableExpRate, desiredMargin);
    result.cost            = cost;
    result.taxRate         = taxRate;
    result.fixedExpRate    = fixedExpRate;
    result.variableExpRate = variableExpRate;
    result.desiredMargin   = desiredMargin;
    result.minPrice        = minimumPrice(cost, taxRate, fixedExpRate, variableExpRate);
    result.discountedPrice = priceWithDiscount(result.suggestedPrice, maxDiscount);
    return result;
  }

  /**
   * Calculate service pricing
   */
  function calcService(service, settings) {
    const taxRate         = getTaxRate(settings);
    const fixedExpRate    = parseFloat(service.fixedExpensesRate)    || parseFloat(settings.fixedExpensesRate)  || 0;
    const variableExpRate = parseFloat(service.variableExpensesRate) || parseFloat(settings.variableExpensesRate)|| 0;
    const laborCost       = parseFloat(service.laborCost)            || 0;
    const materialsCost   = parseFloat(service.materialsCost)        || 0;
    const cost            = laborCost + materialsCost;
    const desiredMargin   = parseFloat(service.desiredMargin)        || 0;
    const hours           = parseFloat(service.hours)                || 1;

    const result = price(cost, taxRate, fixedExpRate, variableExpRate, desiredMargin);
    result.cost            = cost;
    result.laborCost       = laborCost;
    result.materialsCost   = materialsCost;
    result.taxRate         = taxRate;
    result.fixedExpRate    = fixedExpRate;
    result.variableExpRate = variableExpRate;
    result.desiredMargin   = desiredMargin;
    result.minPrice        = minimumPrice(cost, taxRate, fixedExpRate, variableExpRate);
    result.hourlyRate      = hours > 0 ? result.suggestedPrice / hours : result.suggestedPrice;
    return result;
  }

  /**
   * Calculate recipe pricing
   * Ingredients → waste → packaging + labor → price per portion
   */
  function calcRecipe(recipe, settings) {
    const taxRate         = getTaxRate(settings);
    const fixedExpRate    = parseFloat(recipe.fixedExpensesRate)    || parseFloat(settings.fixedExpensesRate)  || 0;
    const variableExpRate = parseFloat(recipe.variableExpensesRate) || parseFloat(settings.variableExpensesRate)|| 0;
    const desiredMargin   = parseFloat(recipe.desiredMargin)        || 0;
    const wastePct        = parseFloat(recipe.wastePct)             || 0;
    const yieldAmt        = parseFloat(recipe.yield)                || 1;
    const packagingCost   = parseFloat(recipe.packagingCost)        || 0;
    const laborCost       = parseFloat(recipe.laborCost)            || 0;

    // Sum ingredients
    const ingredientsCost = (recipe.ingredients || []).reduce((sum, ing) => {
      const qty  = parseFloat(ing.quantity)  || 0;
      const unit = parseFloat(ing.unitCost)  || 0;
      return sum + (qty * unit);
    }, 0);

    const wasteAdjustedCost = ingredientsCost * (1 + wastePct / 100);
    const totalRecipeCost   = wasteAdjustedCost + packagingCost + laborCost;
    const costPerPortion    = yieldAmt > 0 ? totalRecipeCost / yieldAmt : totalRecipeCost;

    const result = price(costPerPortion, taxRate, fixedExpRate, variableExpRate, desiredMargin);
    result.ingredientsCost   = ingredientsCost;
    result.wasteAdjustedCost = wasteAdjustedCost;
    result.totalRecipeCost   = totalRecipeCost;
    result.costPerPortion    = costPerPortion;
    result.cost              = costPerPortion;
    result.taxRate           = taxRate;
    result.fixedExpRate      = fixedExpRate;
    result.variableExpRate   = variableExpRate;
    result.desiredMargin     = desiredMargin;
    result.minPrice          = minimumPrice(costPerPortion, taxRate, fixedExpRate, variableExpRate);
    result.suggestedPriceTotal = result.suggestedPrice * yieldAmt;
    return result;
  }

  /**
   * Calculate ficha técnica pricing
   * Components → waste → overhead → packaging + labor per unit → price
   */
  function calcFicha(ficha, settings) {
    const taxRate         = getTaxRate(settings);
    const fixedExpRate    = parseFloat(ficha.fixedExpensesRate)    || parseFloat(settings.fixedExpensesRate)  || 0;
    const variableExpRate = parseFloat(ficha.variableExpensesRate) || parseFloat(settings.variableExpensesRate)|| 0;
    const desiredMargin   = parseFloat(ficha.desiredMargin)        || 0;
    const wastePct        = parseFloat(ficha.wastePct)             || 0;
    const overheadPct     = parseFloat(ficha.overheadPct)          || 0;
    const packagingCost   = parseFloat(ficha.packagingCost)        || 0;
    const laborPerUnit    = parseFloat(ficha.laborPerUnit)         || 0;
    const quantity        = parseFloat(ficha.quantity)             || 1;

    // Sum components
    const componentsCost = (ficha.components || []).reduce((sum, comp) => {
      const qty  = parseFloat(comp.quantity) || 0;
      const unit = parseFloat(comp.unitCost) || 0;
      return sum + (qty * unit);
    }, 0);

    const wasteAdjusted = componentsCost * (1 + wastePct / 100);
    const withOverhead  = wasteAdjusted   * (1 + overheadPct / 100);
    const totalBatch    = withOverhead + packagingCost + (laborPerUnit * quantity);
    const unitCost      = quantity > 0 ? totalBatch / quantity : totalBatch;

    const result = price(unitCost, taxRate, fixedExpRate, variableExpRate, desiredMargin);
    result.componentsCost  = componentsCost;
    result.wasteAdjusted   = wasteAdjusted;
    result.withOverhead    = withOverhead;
    result.totalBatch      = totalBatch;
    result.unitCost        = unitCost;
    result.cost            = unitCost;
    result.taxRate         = taxRate;
    result.fixedExpRate    = fixedExpRate;
    result.variableExpRate = variableExpRate;
    result.desiredMargin   = desiredMargin;
    result.minPrice        = minimumPrice(unitCost, taxRate, fixedExpRate, variableExpRate);
    result.suggestedPriceTotal = result.suggestedPrice * quantity;
    return result;
  }

  /**
   * Summary stats for dashboard
   */
  function summaryStats(items, type, settings) {
    if (!items || !items.length) {
      return { count: 0, avgMargin: 0, best: null, worst: null, lowMarginCount: 0 };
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

    const margins       = calculated.map(i => i._result.netMargin || 0);
    const avgMargin     = margins.reduce((a, b) => a + b, 0) / margins.length;
    const sorted        = [...calculated].sort((a, b) => b._result.netMargin - a._result.netMargin);
    const lowMarginCount= calculated.filter(i => i._result.netMargin < 10).length;

    return {
      count: items.length,
      avgMargin,
      best:  sorted[0]   || null,
      worst: sorted[sorted.length - 1] || null,
      lowMarginCount,
      calculated
    };
  }

  return { getTaxRate, price, minimumPrice, priceWithDiscount, calcProduct, calcService, calcRecipe, calcFicha, summaryStats };

})();
