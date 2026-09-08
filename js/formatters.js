/* =====================================================
   PREÇO CERTO — Formatters
   ===================================================== */
window.PC = window.PC || {};

window.PC.Fmt = (function () {

  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });
  const PCT = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const INT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  function currency(value) {
    const n = parseFloat(value) || 0;
    return BRL.format(n);
  }

  function percent(value) {
    const n = parseFloat(value) || 0;
    return n.toFixed(2).replace('.', ',') + '%';
  }

  function number(value, decimals = 2) {
    const n = parseFloat(value) || 0;
    return n.toFixed(decimals).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function integer(value) {
    return INT.format(parseInt(value) || 0);
  }

  function parseCurrency(str) {
    if (typeof str === 'number') return str;
    return parseFloat(String(str).replace(/[R$\s.]/g, '').replace(',', '.')) || 0;
  }

  function parseNumber(str) {
    if (typeof str === 'number') return str;
    return parseFloat(String(str).replace(',', '.')) || 0;
  }

  function date(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('pt-BR');
  }

  function dateTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('pt-BR');
  }

  function marginColor(pct) {
    if (pct < 0)   return 'danger';
    if (pct < 10)  return 'warning';
    if (pct >= 20) return 'success';
    return '';
  }

  function marginClass(pct) {
    if (pct < 0)   return 'text-danger';
    if (pct < 10)  return 'text-warning';
    if (pct >= 20) return 'text-success';
    return 'text-accent';
  }

  return { currency, percent, number, integer, parseCurrency, parseNumber, date, dateTime, marginColor, marginClass };

})();
