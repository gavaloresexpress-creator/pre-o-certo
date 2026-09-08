/* =====================================================
   PREÃ‡O CERTO â€” Export Module
   PDF (jsPDF) â€¢ Excel (SheetJS) â€¢ Print
   ===================================================== */
window.PC = window.PC || {};

// Safe toast that works even before app.js/UI loads
function _expToast(msg, type) {
  if (window.PC && window.PC.UI && window.PC.UI.toast) {
    window._expToast(msg, type);
  } else {
    console.log('[Export]', msg);
  }
}

window.PC.Export = (function () {

  const Fmt = window.PC.Fmt;

  /* â”€â”€â”€ Helpers â”€â”€â”€ */
  function getModuleLabel(type) {
    const labels = { products: 'Produtos', services: 'ServiÃ§os', recipes: 'Receitas', fichas: 'Fichas TÃ©cnicas' };
    return labels[type] || type;
  }

  function buildTableData(items, type, Calc, settings) {
    const headers = {
      products: ['Nome', 'Categoria', 'Custo', 'PreÃ§o Sugerido', 'Markup', 'Mg. Bruta', 'Mg. LÃ­quida', 'Lucro LÃ­quido'],
      services: ['Nome', 'DescriÃ§Ã£o', 'Custo Total', 'PreÃ§o Sugerido', 'Markup', 'Mg. Bruta', 'Mg. LÃ­quida', 'Lucro LÃ­quido'],
      recipes:  ['Nome', 'Rendimento', 'Custo/PorÃ§Ã£o', 'PreÃ§o/PorÃ§Ã£o', 'Markup', 'Mg. Bruta', 'Mg. LÃ­quida', 'Lucro LÃ­quido'],
      fichas:   ['Nome', 'ReferÃªncia', 'Custo/Un.', 'PreÃ§o/Un.', 'Markup', 'Mg. Bruta', 'Mg. LÃ­quida', 'Lucro LÃ­quido']
    };

    const rows = items.map(item => {
      let r, row;
      switch (type) {
        case 'products':
          r = Calc.calcProduct(item, settings);
          row = [item.name, item.category || 'â€”', Fmt.currency(r.cost), Fmt.currency(r.suggestedPrice),
                 r.markup.toFixed(2) + 'x', Fmt.percent(r.grossMargin), Fmt.percent(r.netMargin), Fmt.currency(r.netProfit)];
          break;
        case 'services':
          r = Calc.calcService(item, settings);
          row = [item.name, item.description || 'â€”', Fmt.currency(r.cost), Fmt.currency(r.suggestedPrice),
                 r.markup.toFixed(2) + 'x', Fmt.percent(r.grossMargin), Fmt.percent(r.netMargin), Fmt.currency(r.netProfit)];
          break;
        case 'recipes':
          r = Calc.calcRecipe(item, settings);
          row = [item.name, `${item.yield} ${item.yieldUnit || ''}`, Fmt.currency(r.costPerPortion), Fmt.currency(r.suggestedPrice),
                 r.markup.toFixed(2) + 'x', Fmt.percent(r.grossMargin), Fmt.percent(r.netMargin), Fmt.currency(r.netProfit)];
          break;
        case 'fichas':
          r = Calc.calcFicha(item, settings);
          row = [item.name, item.reference || 'â€”', Fmt.currency(r.unitCost), Fmt.currency(r.suggestedPrice),
                 r.markup.toFixed(2) + 'x', Fmt.percent(r.grossMargin), Fmt.percent(r.netMargin), Fmt.currency(r.netProfit)];
          break;
        default:
          row = [];
      }
      return row;
    });

    return { headers: headers[type] || [], rows };
  }

  /* â”€â”€â”€ Excel Export (SheetJS) â”€â”€â”€ */
  function toExcel(items, type, Calc, settings, businessName) {
    if (typeof XLSX === 'undefined') {
      _expToast('Biblioteca Excel nÃ£o carregada. Verifique a conexÃ£o.', 'error');
      return;
    }

    const { headers, rows } = buildTableData(items, type, Calc, settings);
    const label = getModuleLabel(type);
    const title  = `${businessName || 'PreÃ§o Certo'} â€” ${label}`;

    const wsData = [[title], [], headers, ...rows];
    const ws     = XLSX.utils.aoa_to_sheet(wsData);

    // Style header row
    const range = XLSX.utils.decode_range(ws['!ref']);
    ws['!cols'] = headers.map(() => ({ wch: 22 }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, label);
    XLSX.writeFile(wb, `precoCerto_${type}_${Date.now()}.xlsx`);
    _expToast('Exportado para Excel com sucesso!', 'success');
  }

  /* â”€â”€â”€ PDF Export (jsPDF) â”€â”€â”€ */
  function toPDF(items, type, Calc, settings, businessName) {
    if (typeof jspdf === 'undefined' && typeof jsPDF === 'undefined') {
      _expToast('Biblioteca PDF nÃ£o carregada. Verifique a conexÃ£o.', 'error');
      return;
    }

    const { jsPDF: JSPDF } = typeof jspdf !== 'undefined' ? jspdf : { jsPDF };
    const doc   = new JSPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const label = getModuleLabel(type);
    const title = `${businessName || 'PreÃ§o Certo'} â€” ${label}`;
    const { headers, rows } = buildTableData(items, type, Calc, settings);

    // Title
    doc.setFontSize(16);
    doc.setTextColor(124, 58, 237);
    doc.text(title, 14, 18);

    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 25);

    // Table via autoTable
    if (doc.autoTable) {
      doc.autoTable({
        startY: 30,
        head: [headers],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [124, 58, 237], textColor: 255, fontStyle: 'bold', fontSize: 8 },
        bodyStyles: { fontSize: 8, textColor: [50, 50, 50] },
        alternateRowStyles: { fillColor: [245, 245, 255] },
        margin: { left: 14, right: 14 }
      });
    } else {
      // Fallback without autoTable
      let y = 35;
      doc.setFontSize(8);
      doc.setTextColor(50, 50, 50);
      rows.forEach(row => {
        doc.text(row.join('  |  '), 14, y);
        y += 8;
        if (y > 190) { doc.addPage(); y = 20; }
      });
    }

    doc.save(`precoCerto_${type}_${Date.now()}.pdf`);
    _expToast('Exportado para PDF com sucesso!', 'success');
  }

  /* â”€â”€â”€ Single Item PDF â”€â”€â”€ */
  function itemToPDF(item, result, type, settings, businessName) {
    if (typeof jspdf === 'undefined' && typeof jsPDF === 'undefined') {
      _expToast('Biblioteca PDF nÃ£o carregada.', 'error');
      return;
    }

    const { jsPDF: JSPDF } = typeof jspdf !== 'undefined' ? jspdf : { jsPDF };
    const doc   = new JSPDF({ unit: 'mm', format: 'a4' });
    const label = getModuleLabel(type);
    const Fmt2  = Fmt;

    // Header
    doc.setFillColor(124, 58, 237);
    doc.rect(0, 0, 210, 35, 'F');
    doc.setFontSize(20);
    doc.setTextColor(255, 255, 255);
    doc.text(businessName || 'PreÃ§o Certo', 14, 16);
    doc.setFontSize(11);
    doc.text(`Ficha de PrecificaÃ§Ã£o â€” ${label}`, 14, 26);

    // Item name
    doc.setFontSize(14);
    doc.setTextColor(50, 50, 50);
    doc.text(item.name || 'â€”', 14, 48);

    // Results
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    let y = 58;

    const fields = [
      ['Custo Base',        Fmt2.currency(result.cost)],
      ['PreÃ§o Sugerido',    Fmt2.currency(result.suggestedPrice)],
      ['Markup',            (result.markup || 0).toFixed(2) + 'x'],
      ['Impostos',          Fmt2.currency(result.taxes)  + '  (' + Fmt2.percent(result.taxRate) + ')'],
      ['Despesas Fixas',    Fmt2.currency(result.fixedExpenses)],
      ['Despesas VariÃ¡veis',Fmt2.currency(result.variableExpenses)],
      ['Lucro Bruto',       Fmt2.currency(result.grossProfit) + '  (' + Fmt2.percent(result.grossMargin) + ')'],
      ['Lucro LÃ­quido',     Fmt2.currency(result.netProfit) + '  (' + Fmt2.percent(result.netMargin) + ')'],
    ];

    fields.forEach(([label2, val]) => {
      doc.setTextColor(100, 100, 100);
      doc.text(label2 + ':', 14, y);
      doc.setTextColor(50, 50, 50);
      doc.setFont(undefined, 'bold');
      doc.text(val, 80, y);
      doc.setFont(undefined, 'normal');
      y += 9;
    });

    // Footer
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')} por PreÃ§o Certo`, 14, 280);

    doc.save(`precificacao_${(item.name||'item').replace(/\s+/g,'_')}_${Date.now()}.pdf`);
    _expToast('PDF gerado!', 'success');
  }

  /* â”€â”€â”€ Print â”€â”€â”€ */
  function printTable(items, type, Calc, settings, businessName) {
    const { headers, rows } = buildTableData(items, type, Calc, settings);
    const label = getModuleLabel(type);

    const tableHtml = `
      <table>
        <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>`;

    const w = window.open('', '_blank', 'width=900,height=700');
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head>
      <meta charset="UTF-8">
      <title>${businessName || 'PreÃ§o Certo'} â€” ${label}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
        h1 { color: #7c3aed; margin-bottom: 4px; font-size: 1.4rem; }
        p  { color: #666; font-size: 0.85rem; margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
        th { background: #7c3aed; color: #fff; padding: 8px 10px; text-align: left; }
        td { padding: 7px 10px; border-bottom: 1px solid #eee; }
        tr:nth-child(even) td { background: #f9f7ff; }
        @media print { @page { size: landscape; } }
      </style>
    </head><body>
      <h1>${businessName || 'PreÃ§o Certo'} â€” ${label}</h1>
      <p>Gerado em ${new Date().toLocaleString('pt-BR')}</p>
      ${tableHtml}
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
    _expToast('Abrindo janela de impressÃ£o...', 'success');
  }

  return { toExcel, toPDF, itemToPDF, printTable };

})();

