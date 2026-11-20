/* =====================================================
   PREÇO CERTO — Módulo de Exportação
   PDF (jsPDF) • Excel (SheetJS) • Imprimir
   ===================================================== */
window.PC = window.PC || {};

// Notificação segura que funciona mesmo antes do carregamento da UI
function _expToast(msg, type) {
  if (window.PC && window.PC.UI && window.PC.UI.toast) {
    window.PC.UI.toast(msg, type);
  } else {
    console.log('[Export]', msg);
  }
}

window.PC.Export = (function () {

  const Fmt = window.PC.Fmt;

  /* ─── Helpers ─── */
  function getModuleLabel(type) {
    const labels = { products: 'Produtos', services: 'Serviços', recipes: 'Receitas', fichas: 'Fichas Técnicas' };
    return labels[type] || type;
  }

  function buildTableData(items, type, Calc, settings) {
    const headers = {
      products: ['Nome', 'Categoria', 'Custo', 'Preço Sugerido', 'Markup', 'Mg. Bruta', 'Mg. Líquida', 'Lucro Líquido'],
      services: ['Nome', 'Descrição', 'Custo Total', 'Preço Sugerido', 'Markup', 'Mg. Bruta', 'Mg. Líquida', 'Lucro Líquido'],
      recipes:  ['Nome', 'Rendimento', 'Custo/Porção', 'Preço/Porção', 'Markup', 'Mg. Bruta', 'Mg. Líquida', 'Lucro Líquido'],
      fichas:   ['Nome', 'Referência', 'Custo/Un.', 'Preço/Un.', 'Markup', 'Mg. Bruta', 'Mg. Líquida', 'Lucro Líquido']
    };

    const rows = items.map(item => {
      let r, row;
      switch (type) {
        case 'products':
          r = Calc.calcProduct(item, settings);
          row = [item.name, item.category || '—', Fmt.currency(r.cost), Fmt.currency(r.suggestedPrice),
          r.markup.toFixed(2) + 'x', Fmt.percent(r.grossMargin), Fmt.percent(r.netMargin), Fmt.currency(r.netProfit)];
          break;
        case 'services':
          r = Calc.calcService(item, settings);
          row = [item.name, item.description || '—', Fmt.currency(r.cost), Fmt.currency(r.suggestedPrice),
          r.markup.toFixed(2) + 'x', Fmt.percent(r.grossMargin), Fmt.percent(r.netMargin), Fmt.currency(r.netProfit)];
          break;
        case 'recipes':
          r = Calc.calcRecipe(item, settings);
          row = [item.name, `${item.yield} ${item.yieldUnit || ''}`, Fmt.currency(r.costPerPortion), Fmt.currency(r.suggestedPrice),
          r.markup.toFixed(2) + 'x', Fmt.percent(r.grossMargin), Fmt.percent(r.netMargin), Fmt.currency(r.netProfit)];
          break;
        case 'fichas':
          r = Calc.calcFicha(item, settings);
          row = [item.name, item.reference || '—', Fmt.currency(r.unitCost), Fmt.currency(r.suggestedPrice),
          r.markup.toFixed(2) + 'x', Fmt.percent(r.grossMargin), Fmt.percent(r.netMargin), Fmt.currency(r.netProfit)];
          break;
        default:
          row = [];
      }
      return row;
    });

    return { headers: headers[type] || [], rows };
  }

  /* ─── Excel Export (SheetJS) ─── */
  function toExcel(items, type, Calc, settings, businessName) {
    if (typeof XLSX === 'undefined') {
      _expToast('Biblioteca Excel não carregada. Verifique a conexão.', 'error');
      return;
    }

    const { headers, rows } = buildTableData(items, type, Calc, settings);
    const label = getModuleLabel(type);
    const title  = `${businessName || 'Preço Certo'} — ${label}`;

    const wsData = [[title], [], headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Style header row
    const range = XLSX.utils.decode_range(ws['!ref']);
    ws['!cols'] = headers.map(() => ({ wch: 22 }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, label);
    XLSX.writeFile(wb, `precoCerto_${type}_${Date.now()}.xlsx`);
    _expToast('Exportado para Excel com sucesso!', 'success');
  }

  /* ─── PDF Export (jsPDF) ─── */
  function toPDF(items, type, Calc, settings, businessName) {
    if (typeof jspdf === 'undefined' && typeof jsPDF === 'undefined') {
      _expToast('Biblioteca PDF não carregada. Verifique a conexão.', 'error');
      return;
    }

    const { jsPDF: JSPDF } = typeof jspdf !== 'undefined' ? jspdf : { jsPDF };
    const doc = new JSPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const label = getModuleLabel(type);
    const title = `${businessName || 'Preço Certo'} — ${label}`;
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

  /* ─── Single Item PDF ─── */
  function itemToPDF(item, result, type, settings, businessName) {
    if (typeof jspdf === 'undefined' && typeof jsPDF === 'undefined') {
      _expToast('Biblioteca PDF não carregada.', 'error');
      return;
    }

    const { jsPDF: JSPDF } = typeof jspdf !== 'undefined' ? jspdf : { jsPDF };
    const doc = new JSPDF({ unit: 'mm', format: 'a4' });
    const label = getModuleLabel(type);
    const Fmt2 = Fmt;

    // Header
    doc.setFillColor(124, 58, 237);
    doc.rect(0, 0, 210, 35, 'F');
    doc.setFontSize(20);
    doc.setTextColor(255, 255, 255);
    doc.text(businessName || 'Preço Certo', 14, 16);
    doc.setFontSize(11);
    doc.text(`Ficha de Precificação — ${label}`, 14, 26);

    // Item name
    doc.setFontSize(14);
    doc.setTextColor(50, 50, 50);
    doc.text(item.name || '—', 14, 48);

    // Results
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    let y = 58;

    const fields = [
      ['Custo Direto Base', Fmt2.currency(result.cost)],
    ];

    if (item && item.nominalCosts) {
      const nc = item.nominalCosts;
      if (nc.materials) fields.push(['  - Materiais/Insumos', Fmt2.currency(nc.materials)]);
      if (nc.labor) fields.push(['  - Mão de Obra/Funcionário', Fmt2.currency(nc.labor)]);
      if (nc.displacement) fields.push(['  - Deslocamento/Frete', Fmt2.currency(nc.displacement)]);
      if (nc.food) fields.push(['  - Alimentação', Fmt2.currency(nc.food)]);
      if (nc.packaging) fields.push(['  - Embalagem', Fmt2.currency(nc.packaging)]);
      if (nc.other) fields.push(['  - Outros Custos', Fmt2.currency(nc.other)]);
    }

    fields.push(
      ['Preço Sugerido', Fmt2.currency(result.suggestedPrice)],
      ['Markup', (result.markup || 0).toFixed(2) + 'x'],
      ['Impostos', Fmt2.currency(result.taxes) + '  (' + Fmt2.percent(result.taxRate) + ')'],
      ['Despesas Fixas', Fmt2.currency(result.fixedExpenses)],
      ['Despesas Variáveis', Fmt2.currency(result.variableExpenses)],
      ['Lucro Bruto', Fmt2.currency(result.grossProfit) + '  (' + Fmt2.percent(result.grossMargin) + ')'],
      ['Lucro Líquido Real', Fmt2.currency(result.netProfit) + '  (' + Fmt2.percent(result.netMargin) + ')']
    );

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
    doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')} por Preço Certo`, 14, 280);

    doc.save(`precificacao_${(item.name || 'item').replace(/\s+/g, '_')}_${Date.now()}.pdf`);
    _expToast('PDF gerado!', 'success');
  }

  /* ─── Quote to PDF (Orçamento Profissional) ─── */
  function quoteToPDF(quote, settings, businessName) {
    if (typeof jspdf === 'undefined' && typeof jsPDF === 'undefined') {
      _expToast('Biblioteca PDF não carregada.', 'error');
      return;
    }

    const { jsPDF: JSPDF } = typeof jspdf !== 'undefined' ? jspdf : { jsPDF };
    const doc = new JSPDF({ unit: 'mm', format: 'a4' });
    const biz = businessName || settings?.businessName || 'Preço Certo';

    // Header Background
    doc.setFillColor(124, 58, 237);
    doc.rect(0, 0, 210, 38, 'F');

    // Header Text
    doc.setFontSize(20);
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, 'bold');
    doc.text(biz, 14, 16);

    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(`ORÇAMENTO #${quote.quoteNumber || 'ORC'} — PROPOSTA COMERCIAL`, 14, 25);
    doc.text(`Emitido em: ${new Date(quote.createdAt || Date.now()).toLocaleDateString('pt-BR')}  |  Validade: ${quote.validityDays || 15} dias`, 14, 32);

    // Client Box
    doc.setFillColor(248, 247, 255);
    doc.setDrawColor(220, 215, 245);
    doc.roundedRect(14, 44, 182, 26, 2, 2, 'FD');

    doc.setFontSize(9);
    doc.setTextColor(124, 58, 237);
    doc.setFont(undefined, 'bold');
    doc.text('DADOS DO CLIENTE', 18, 50);

    doc.setFontSize(10);
    doc.setTextColor(40, 40, 40);
    doc.text(`Cliente: ${quote.clientName || '—'}`, 18, 57);

    doc.setFontSize(8.5);
    doc.setFont(undefined, 'normal');
    doc.setTextColor(80, 80, 80);
    const contact = [quote.clientPhone, quote.clientEmail].filter(Boolean).join('  |  ');
    doc.text(`Contato: ${contact || 'Não informado'}`, 18, 63);
    if (quote.clientAddress) {
      doc.text(`Local / Endereço: ${quote.clientAddress}`, 18, 68);
    }

    // Items Table via autoTable
    const tableRows = (quote.items || []).map(it => [
      it.name,
      String(it.qty || 1),
      Fmt.currency(it.unitPrice || 0),
      Fmt.currency((it.qty || 1) * (it.unitPrice || 0))
    ]);

    let finalY = 75;
    if (doc.autoTable) {
      doc.autoTable({
        startY: 75,
        head: [['Item / Descrição do Serviço ou Produto', 'Qtd.', 'Preço Unitário', 'Subtotal']],
        body: tableRows,
        theme: 'grid',
        headStyles: { fillColor: [124, 58, 237], textColor: 255, fontStyle: 'bold', fontSize: 9 },
        bodyStyles: { fontSize: 8.5, textColor: [50, 50, 50] },
        alternateRowStyles: { fillColor: [250, 249, 255] },
        columnStyles: {
          0: { cellWidth: 100 },
          1: { cellWidth: 20, halign: 'center' },
          2: { cellWidth: 31, halign: 'right' },
          3: { cellWidth: 31, halign: 'right', fontStyle: 'bold' }
        },
        margin: { left: 14, right: 14 }
      });
      finalY = doc.lastAutoTable.finalY + 6;
    }

    // Totals Box
    if (finalY > 210) { doc.addPage(); finalY = 25; }

    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);

    let ty = finalY;
    doc.text(`Subtotal dos Itens:`, 130, ty);
    doc.text(Fmt.currency(quote.subtotal || quote.total), 196, ty, { align: 'right' });
    ty += 6;

    if (quote.shippingCost > 0) {
      doc.text(`Deslocamento / Frete:`, 130, ty);
      doc.text(`+ ${Fmt.currency(quote.shippingCost)}`, 196, ty, { align: 'right' });
      ty += 6;
    }

    if (quote.discountVal > 0) {
      doc.setTextColor(200, 40, 40);
      doc.text(`Desconto:`, 130, ty);
      doc.text(`- ${Fmt.currency(quote.discountVal)}`, 196, ty, { align: 'right' });
      ty += 6;
    }

    // Grand Total Box
    doc.setFillColor(124, 58, 237);
    doc.rect(125, ty, 71, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, 'bold');
    doc.setFontSize(10.5);
    doc.text(`VALOR TOTAL:`, 128, ty + 7);
    doc.text(Fmt.currency(quote.total || 0), 193, ty + 7, { align: 'right' });
    ty += 16;

    // Conditions Box
    doc.setTextColor(50, 50, 50);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(8.5);

    doc.setFont(undefined, 'bold');
    doc.text('CONDIÇÕES GERAIS:', 14, ty);
    ty += 5;

    doc.setFont(undefined, 'normal');
    doc.text(`• Forma de Pagamento: ${quote.paymentTerms || 'À vista'}`, 14, ty);
    ty += 5;
    doc.text(`• Prazo de Execução / Entrega: ${quote.deliveryTime || 'A combinar'}`, 14, ty);
    ty += 5;
    doc.text(`• Validade desta Proposta: ${quote.validityDays || 15} dias a partir da data de emissão`, 14, ty);
    ty += 5;

    if (quote.notes) {
      doc.text(`• Observações: ${quote.notes}`, 14, ty, { maxWidth: 180 });
      ty += 10;
    }

    // Signature line at bottom
    if (ty < 250) {
      doc.setDrawColor(180, 180, 180);
      doc.line(60, 265, 150, 265);
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text('De acordo do Cliente (Assinatura / Aprovação)', 105, 270, { align: 'center' });
    }

    doc.save(`Orcamento_${quote.quoteNumber || 'ORC'}_${Date.now()}.pdf`);
    _expToast('PDF do orçamento gerado com sucesso!', 'success');
  }

  /* ─── Print ─── */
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
      <title>${businessName || 'Preço Certo'} — ${label}</title>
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
      <h1>${businessName || 'Preço Certo'} — ${label}</h1>
      <p>Gerado em ${new Date().toLocaleString('pt-BR')}</p>
      ${tableHtml}
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
    _expToast('Abrindo janela de impressão...', 'success');
  }

  return { toExcel, toPDF, itemToPDF, quoteToPDF, printTable };

})();
