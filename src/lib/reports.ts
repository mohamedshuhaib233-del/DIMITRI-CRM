import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ACCOUNT_SECTION_LABELS, formatDateIST, formatINRForPdf, getMonthLabel } from './constants';

export interface FinancialReportPayload {
  branchLabel: string;
  year: number;
  month: number | 'ALL';
  summary: {
    openingBalance: number;
    feeIncome: number;
    otherIncome: number;
    totalIncome: number;
    salaryExpenses: number;
    generalExpenses: number;
    maintenanceExpenses: number;
    otherExpenses: number;
    totalExpenses: number;
    netMonthlyBalance: number;
    closingBalance: number;
  };
  transactions: Array<{
    id: string;
    section: string;
    direction: string;
    title: string;
    categoryLabel: string | null;
    amount: number;
    transactionDate: Date | string;
    paymentMethod: string;
    description: string | null;
    branchName?: string;
    createdByName?: string;
  }>;
}

export async function generateFinancialExcel(report: FinancialReportPayload): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DIMITRI DESIGN EMS';
  wb.created = new Date();

  const periodLabel = report.month === 'ALL' ? `Full Year ${report.year}` : `${getMonthLabel(report.month)} ${report.year}`;

  const oliveFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF455230' } };
  const creamFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBEBD8' } };
  const lightOliveFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE1CF' } };

  // Sheet 1: Summary & Balance Sheet
  const summarySheet = wb.addWorksheet('Balance Sheet');
  summarySheet.mergeCells('A1:C1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = 'DIMITRI DESIGN — Education Management System';
  titleCell.font = { bold: true, size: 16, color: { argb: 'FFEBEBD8' } };
  titleCell.fill = oliveFill;
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summarySheet.getRow(1).height = 32;

  summarySheet.mergeCells('A2:C2');
  const subCell = summarySheet.getCell('A2');
  subCell.value = `Financial Report & Cash Summary | Branch: ${report.branchLabel} | Period: ${periodLabel}`;
  subCell.font = { bold: true, size: 11, color: { argb: 'FF26301C' } };
  subCell.fill = creamFill;
  subCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summarySheet.getRow(2).height = 24;

  summarySheet.addRow([]);
  const hdr = summarySheet.addRow(['Financial Head', 'Type', 'Amount (INR)']);
  hdr.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFEBEBD8' } };
    c.fill = oliveFill;
    c.alignment = { vertical: 'middle' };
  });

  const rows: Array<[string, string, number]> = [
    ['Opening Balance', 'Balance', report.summary.openingBalance],
    ['Student Fee Income', 'Income', report.summary.feeIncome],
    ['Other Income', 'Income', report.summary.otherIncome],
    ['Total Income', 'Subtotal', report.summary.totalIncome],
    ['Salary Expenses (Staff & Admin)', 'Expense', report.summary.salaryExpenses],
    ['General Expenses', 'Expense', report.summary.generalExpenses],
    ['Maintenance Expenses', 'Expense', report.summary.maintenanceExpenses],
    ['Other Expenses', 'Expense', report.summary.otherExpenses],
    ['Total Expenses', 'Subtotal', report.summary.totalExpenses],
    ['Net Monthly Balance', 'Summary', report.summary.netMonthlyBalance],
    ['Closing Balance', 'Summary', report.summary.closingBalance],
  ];

  rows.forEach((r, idx) => {
    const row = summarySheet.addRow(r);
    row.getCell(3).numFmt = '₹#,##0.00';
    if (r[1] === 'Subtotal' || r[1] === 'Summary') {
      row.eachCell((c) => {
        c.font = { bold: true, color: { argb: 'FF26301C' } };
        c.fill = lightOliveFill;
      });
    } else if (idx % 2 === 1) {
      row.eachCell((c) => {
        c.fill = creamFill;
      });
    }
  });

  summarySheet.columns = [{ width: 38 }, { width: 16 }, { width: 22 }];

  // Sheet 2: Detailed Ledger
  const ledgerSheet = wb.addWorksheet('Account Book Ledger');
  ledgerSheet.mergeCells('A1:G1');
  const lTitle = ledgerSheet.getCell('A1');
  lTitle.value = `DIMITRI DESIGN — Account Book Ledger (${report.branchLabel} | ${periodLabel})`;
  lTitle.font = { bold: true, size: 14, color: { argb: 'FFEBEBD8' } };
  lTitle.fill = oliveFill;
  lTitle.alignment = { vertical: 'middle', horizontal: 'center' };
  ledgerSheet.getRow(1).height = 28;

  const lHdr = ledgerSheet.addRow(['Date', 'Branch', 'Section', 'Title', 'Direction', 'Method', 'Amount (INR)']);
  lHdr.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFEBEBD8' } };
    c.fill = oliveFill;
  });

  report.transactions.forEach((t, idx) => {
    const row = ledgerSheet.addRow([
      formatDateIST(t.transactionDate),
      t.branchName ?? report.branchLabel,
      ACCOUNT_SECTION_LABELS[t.section] ?? t.section,
      t.title,
      t.direction,
      t.paymentMethod,
      t.amount,
    ]);
    row.getCell(7).numFmt = '₹#,##0.00';
    if (idx % 2 === 1) {
      row.eachCell((c) => {
        c.fill = creamFill;
      });
    }
  });

  ledgerSheet.columns = [
    { width: 15 },
    { width: 14 },
    { width: 24 },
    { width: 38 },
    { width: 12 },
    { width: 15 },
    { width: 18 },
  ];

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generateFinancialPdf(report: FinancialReportPayload): Buffer {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const periodLabel = report.month === 'ALL' ? `Full Year ${report.year}` : `${getMonthLabel(report.month)} ${report.year}`;

  // Olive Header Banner
  doc.setFillColor(69, 82, 48); // #455230
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 82, 'F');

  doc.setTextColor(235, 235, 216); // #EBEBD8
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('DIMITRI DESIGN', 40, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Education Management System  |  Financial Report & Cash Summary', 40, 56);
  doc.text(`Branch: ${report.branchLabel}   |   Period: ${periodLabel}`, 40, 70);

  // Summary Table
  autoTable(doc, {
    startY: 100,
    head: [['Financial Head', 'Category', 'Amount (INR)']],
    body: [
      ['Opening Balance', 'Balance', formatINRForPdf(report.summary.openingBalance)],
      ['Student Fee Income', 'Income', formatINRForPdf(report.summary.feeIncome)],
      ['Other Income', 'Income', formatINRForPdf(report.summary.otherIncome)],
      ['Total Income', 'Subtotal', formatINRForPdf(report.summary.totalIncome)],
      ['Salary Expenses (Staff & Admin)', 'Expense', formatINRForPdf(report.summary.salaryExpenses)],
      ['General Expenses', 'Expense', formatINRForPdf(report.summary.generalExpenses)],
      ['Maintenance Expenses', 'Expense', formatINRForPdf(report.summary.maintenanceExpenses)],
      ['Other Expenses', 'Expense', formatINRForPdf(report.summary.otherExpenses)],
      ['Total Expenses', 'Subtotal', formatINRForPdf(report.summary.totalExpenses)],
      ['Net Monthly Balance', 'Net', formatINRForPdf(report.summary.netMonthlyBalance)],
      ['Closing Balance', 'Closing', formatINRForPdf(report.summary.closingBalance)],
    ],
    headStyles: { fillColor: [69, 82, 48], textColor: [235, 235, 216], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 248, 240] },
    styles: { textColor: [38, 48, 28], lineColor: [210, 213, 193], lineWidth: 0.5, fontSize: 9.5 },
    columnStyles: { 2: { halign: 'right' } },
  });

  // Ledger Table
  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 360;
  doc.setTextColor(69, 82, 48);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Account Book Transactions', 40, lastY + 26);

  autoTable(doc, {
    startY: lastY + 34,
    head: [['Date', 'Section', 'Title', 'Type', 'Method', 'Amount']],
    body: report.transactions.slice(0, 120).map((t) => [
      formatDateIST(t.transactionDate),
      ACCOUNT_SECTION_LABELS[t.section] ?? t.section,
      t.title.slice(0, 38),
      t.direction,
      t.paymentMethod,
      formatINRForPdf(t.amount),
    ]),
    headStyles: { fillColor: [69, 82, 48], textColor: [235, 235, 216], fontSize: 8.5 },
    alternateRowStyles: { fillColor: [235, 235, 216] },
    styles: { textColor: [38, 48, 28], fontSize: 8, lineColor: [210, 213, 193], lineWidth: 0.4 },
    columnStyles: { 5: { halign: 'right' } },
  });

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}
