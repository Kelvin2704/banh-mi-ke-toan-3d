import { describe, expect, it } from 'vitest';
import {
  closePeriodToRetainedEarnings,
  createInitialLedger,
  getBalanceSheet,
  getCashFlowStatement,
  getIncomeStatement,
  getTotalInventoryUnits,
  investOwnerCapital,
  payOperatingExpense,
  purchaseInventoryCash,
  recordCashSales,
  repayLoan,
  takeLoan,
} from './accounting';

describe('Double-Entry Accounting Engine (Xe Bánh Mì)', () => {
  it('luôn giữ Bảng Cân Đối cân bằng xuyên suốt Chương 1 & Chương 2', () => {
    let ledger = createInitialLedger();
    expect(getBalanceSheet(ledger).isBalanced).toBe(true);

    // Ch. 1 - Bước 1: Góp 500k tiền tiết kiệm
    ledger = investOwnerCapital(ledger, 500);
    let bs = getBalanceSheet(ledger);
    expect(bs.isBalanced).toBe(true);
    expect(bs.assets.cash).toBe(500);
    expect(bs.equity.ownerCapital).toBe(500);

    // Ch. 1 - Bước 2: Vay mẹ 500k
    ledger = takeLoan(ledger, 500);
    bs = getBalanceSheet(ledger);
    expect(bs.isBalanced).toBe(true);
    expect(bs.assets.cash).toBe(1000);
    expect(bs.liabilities.notesPayable).toBe(500);
    expect(bs.totalLiabilitiesAndEquity).toBe(1000);

    // Ch. 1 - Bước 3: Nhập 60 phần nguyên liệu giá 10k/phần = 600k
    ledger = purchaseInventoryCash(ledger, 60, 10);
    bs = getBalanceSheet(ledger);
    expect(bs.isBalanced).toBe(true);
    expect(bs.assets.cash).toBe(400);
    expect(bs.assets.inventory).toBe(600);
    expect(bs.assets.total).toBe(1000); // Chuyển hóa tài sản, tổng không đổi!
    expect(getTotalInventoryUnits(ledger)).toBe(60);

    // Ch. 1 - Bước 4: Bán 40 ổ bánh mì giá 20k/ổ (800k doanh thu, 400k COGS)
    const sale = recordCashSales(ledger, 40, 20);
    ledger = sale.ledger;
    expect(sale.revenue).toBe(800);
    expect(sale.cogs).toBe(400);
    expect(sale.grossProfit).toBe(400);
    expect(getTotalInventoryUnits(ledger)).toBe(20); // Còn 20 phần trong tủ mát

    // Ch. 2 - Bước 5: Trả 50k chi phí chỗ ngồi & túi giấy
    ledger = payOperatingExpense(ledger, 50);

    bs = getBalanceSheet(ledger);
    const pnl = getIncomeStatement(ledger);
    const cf = getCashFlowStatement(ledger);

    // Kiểm tra Báo cáo KQKD (Ch. 2)
    expect(pnl.totalRevenue).toBe(800);
    expect(pnl.cogs).toBe(400);
    expect(pnl.grossProfit).toBe(400);
    expect(pnl.operatingExpenses).toBe(50);
    expect(pnl.netProfit).toBe(350);

    // Kiểm tra Bảng Cân Đối Kế Toán:
    // Tài sản: Tiền mặt (400 + 800 - 50 = 1150) + Tồn kho (200) = 1350
    // Nguồn vốn: Nợ vay (500) + Vốn góp (500) + Lãi kỳ này (350) = 1350
    expect(bs.isBalanced).toBe(true);
    expect(bs.assets.cash).toBe(1150);
    expect(bs.assets.inventory).toBe(200);
    expect(bs.assets.total).toBe(1350);
    expect(bs.equity.currentPeriodEarnings).toBe(350);
    expect(bs.totalLiabilitiesAndEquity).toBe(1350);

    // Kiểm tra Lưu chuyển tiền tệ khớp số dư tiền mặt
    expect(cf.financing).toBe(1000);
    expect(cf.operating).toBe(150); // -600 mua hàng + 800 bán hàng - 50 chi phí
    expect(cf.endingCash).toBe(1150);
  });

  it('tính chính xác FIFO và LIFO khi giá nguyên liệu tăng (sẵn sàng cho Chương 6)', () => {
    let ledger = createInitialLedger();
    ledger = investOwnerCapital(ledger, 1000);
    // Lô 1: 10 phần × 10k = 100k
    ledger = purchaseInventoryCash(ledger, 10, 10);
    // Lô 2: 10 phần × 15k = 150k (giá thịt tăng!)
    ledger = purchaseInventoryCash(ledger, 10, 15);

    const fifoResult = recordCashSales(ledger, 12, 25, 'FIFO');
    // FIFO: 10*10 + 2*15 = 130k COGS
    expect(fifoResult.cogs).toBe(130);
    expect(getBalanceSheet(fifoResult.ledger).assets.inventory).toBe(120);
    expect(getBalanceSheet(fifoResult.ledger).isBalanced).toBe(true);

    const lifoResult = recordCashSales(ledger, 12, 25, 'LIFO');
    // LIFO: 10*15 + 2*10 = 170k COGS
    expect(lifoResult.cogs).toBe(170);
    expect(getBalanceSheet(lifoResult.ledger).assets.inventory).toBe(80);
    expect(getBalanceSheet(lifoResult.ledger).isBalanced).toBe(true);
  });

  it('kết chuyển lợi nhuận vào Lợi nhuận giữ lại và trả nợ vẫn cân đối 100%', () => {
    let ledger = createInitialLedger();
    ledger = investOwnerCapital(ledger, 500);
    ledger = takeLoan(ledger, 500);
    ledger = purchaseInventoryCash(ledger, 50, 10);
    ledger = recordCashSales(ledger, 40, 20).ledger;
    ledger = payOperatingExpense(ledger, 50);

    const closed = closePeriodToRetainedEarnings(ledger);
    const bs = getBalanceSheet(closed);
    expect(bs.isBalanced).toBe(true);
    expect(bs.equity.retainedEarnings).toBe(350);
    expect(bs.equity.currentPeriodEarnings).toBe(0);
    expect(closed.day).toBe(2);

    const repaid = repayLoan(closed, 200);
    expect(getBalanceSheet(repaid).isBalanced).toBe(true);
    expect(getBalanceSheet(repaid).liabilities.notesPayable).toBe(300);
  });

  it('ngăn chặn chi vượt tiền mặt hoặc bán vượt tồn kho', () => {
    let ledger = createInitialLedger();
    ledger = investOwnerCapital(ledger, 100);

    expect(() => purchaseInventoryCash(ledger, 20, 10)).toThrow();
    ledger = purchaseInventoryCash(ledger, 5, 10);
    expect(() => recordCashSales(ledger, 6, 20)).toThrow();
  });

  it('đảm bảo chuỗi 3 ngày liên tiếp (tự vận hành + trả hết nợ mẹ) luôn cân bằng 100%', () => {
    let ledger = createInitialLedger();
    ledger = investOwnerCapital(ledger, 500);
    ledger = takeLoan(ledger, 500);

    // Ngày 1: nhập 60, bán 49, trả chỗ 50
    ledger = purchaseInventoryCash(ledger, 60, 10);
    ledger = recordCashSales(ledger, 49, 20).ledger;
    ledger = payOperatingExpense(ledger, 50);
    expect(getBalanceSheet(ledger).isBalanced).toBe(true);
    expect(getTotalInventoryUnits(ledger)).toBe(11);
    // Kiểm tra đúng bất biến câu đố Chương 2: Tổng nhập = COGS + Tồn kho còn lại
    expect(
      getIncomeStatement(ledger).cogs + getBalanceSheet(ledger).assets.inventory,
    ).toBe(600);

    // Kết chuyển sang Ngày 2, trả 300k nợ mẹ, nhập thêm 30, bán 35, trả chỗ 50
    ledger = closePeriodToRetainedEarnings(ledger);
    ledger = repayLoan(ledger, 300);
    ledger = purchaseInventoryCash(ledger, 30, 10);
    ledger = recordCashSales(ledger, 35, 22).ledger;
    ledger = payOperatingExpense(ledger, 50);
    expect(getBalanceSheet(ledger).isBalanced).toBe(true);
    expect(getBalanceSheet(ledger).liabilities.notesPayable).toBe(200);
    expect(getTotalInventoryUnits(ledger)).toBe(6);

    // Kết chuyển sang Ngày 3, trả nốt 200k nợ mẹ -> sạch nợ!
    ledger = closePeriodToRetainedEarnings(ledger);
    ledger = repayLoan(ledger, 200);
    expect(getBalanceSheet(ledger).liabilities.notesPayable).toBe(0);
    expect(getBalanceSheet(ledger).isBalanced).toBe(true);
    expect(getBalanceSheet(ledger).assets.total).toBe(
      getBalanceSheet(ledger).equity.total,
    );
  });
});
