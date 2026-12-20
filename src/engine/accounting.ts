/**
 * LÕI KẾ TOÁN GHI SỔ KÉP (DOUBLE-ENTRY ACCOUNTING ENGINE)
 * ---------------------------------------------------------
 * Đảm bảo bất biến cơ bản của kế toán sau MỌI giao dịch:
 *   TỔNG TÀI SẢN === TỔNG NỢ PHẢI TRẢ + TỔNG VỐN CHỦ SỞ HỮU
 *
 * Thiết kế sẵn đầy đủ các tài khoản cho toàn bộ 10 chương của "Kế toán vỉa hè":
 * - Ch. 1-2: Tiền mặt, Tồn kho, Vốn đầu tư, Giấy vay nợ, Doanh thu, COGS, Chi phí vận hành
 * - Ch. 3-4: Lợi nhuận giữ lại, Phải trả (AP), Phải thu (AR), Nợ xấu, Lương, Chi phí trả trước
 * - Ch. 5: Doanh thu dịch vụ
 * - Ch. 6: Lô tồn kho FIFO / LIFO
 * - Ch. 7-9: Tài sản cố định, Khấu hao lũy kế, Lưu chuyển tiền tệ, Thuế
 */

export type AccountCode =
  // Assets (Tài sản - số dư bình thường bên Nợ / Debit)
  | 'cash'
  | 'accountsReceivable'
  | 'inventory'
  | 'prepaidExpenses'
  | 'fixedAssets'
  // Contra-Asset (Điều chỉnh giảm tài sản - số dư bình thường bên Có / Credit)
  | 'accumulatedDepreciation'
  // Liabilities (Nợ phải trả - số dư bình thường bên Có / Credit)
  | 'accountsPayable'
  | 'notesPayable'
  | 'taxesPayable'
  // Equity (Vốn chủ sở hữu - số dư bình thường bên Có / Credit)
  | 'ownerCapital'
  | 'retainedEarnings'
  // Revenue (Doanh thu - số dư bình thường bên Có / Credit)
  | 'salesRevenue'
  | 'serviceRevenue'
  // Expenses (Chi phí - số dư bình thường bên Nợ / Debit)
  | 'cogs'
  | 'operatingExpenses'
  | 'laborExpense'
  | 'badDebtExpense'
  | 'depreciationExpense'
  | 'interestExpense'
  | 'taxExpense';

export type AccountCategory =
  | 'asset'
  | 'contra_asset'
  | 'liability'
  | 'equity'
  | 'revenue'
  | 'expense';

export type CashFlowCategory = 'operating' | 'investing' | 'financing' | 'none';

export type InventoryValuationMethod = 'FIFO' | 'LIFO';

export interface AccountMeta {
  code: AccountCode;
  label: string;
  englishLabel: string;
  category: AccountCategory;
  normalSide: 'debit' | 'credit';
}

export const ACCOUNTS: Record<AccountCode, AccountMeta> = {
  cash: {
    code: 'cash',
    label: 'Tiền mặt',
    englishLabel: 'Cash',
    category: 'asset',
    normalSide: 'debit',
  },
  accountsReceivable: {
    code: 'accountsReceivable',
    label: 'Phải thu khách hàng',
    englishLabel: 'Accounts Receivable',
    category: 'asset',
    normalSide: 'debit',
  },
  inventory: {
    code: 'inventory',
    label: 'Hàng tồn kho (Nguyên liệu)',
    englishLabel: 'Inventory',
    category: 'asset',
    normalSide: 'debit',
  },
  prepaidExpenses: {
    code: 'prepaidExpenses',
    label: 'Chi phí trả trước',
    englishLabel: 'Prepaid Expenses',
    category: 'asset',
    normalSide: 'debit',
  },
  fixedAssets: {
    code: 'fixedAssets',
    label: 'Tài sản cố định (Xe & Máy)',
    englishLabel: 'Fixed Assets',
    category: 'asset',
    normalSide: 'debit',
  },
  accumulatedDepreciation: {
    code: 'accumulatedDepreciation',
    label: 'Khấu hao lũy kế',
    englishLabel: 'Accumulated Depreciation',
    category: 'contra_asset',
    normalSide: 'credit',
  },
  accountsPayable: {
    code: 'accountsPayable',
    label: 'Phải trả nhà cung cấp',
    englishLabel: 'Accounts Payable',
    category: 'liability',
    normalSide: 'credit',
  },
  notesPayable: {
    code: 'notesPayable',
    label: 'Giấy vay nợ (Vay mẹ / Vốn vay)',
    englishLabel: 'Notes Payable',
    category: 'liability',
    normalSide: 'credit',
  },
  taxesPayable: {
    code: 'taxesPayable',
    label: 'Thuế phải nộp',
    englishLabel: 'Taxes Payable',
    category: 'liability',
    normalSide: 'credit',
  },
  ownerCapital: {
    code: 'ownerCapital',
    label: 'Vốn đầu tư ban đầu',
    englishLabel: 'Original Investment',
    category: 'equity',
    normalSide: 'credit',
  },
  retainedEarnings: {
    code: 'retainedEarnings',
    label: 'Lợi nhuận giữ lại',
    englishLabel: 'Retained Earnings',
    category: 'equity',
    normalSide: 'credit',
  },
  salesRevenue: {
    code: 'salesRevenue',
    label: 'Doanh thu bán bánh mì',
    englishLabel: 'Sales Revenue',
    category: 'revenue',
    normalSide: 'credit',
  },
  serviceRevenue: {
    code: 'serviceRevenue',
    label: 'Doanh thu dịch vụ',
    englishLabel: 'Service Revenue',
    category: 'revenue',
    normalSide: 'credit',
  },
  cogs: {
    code: 'cogs',
    label: 'Giá vốn hàng bán (COGS)',
    englishLabel: 'Cost of Goods Sold',
    category: 'expense',
    normalSide: 'debit',
  },
  operatingExpenses: {
    code: 'operatingExpenses',
    label: 'Chi phí vận hành',
    englishLabel: 'Operating Expenses',
    category: 'expense',
    normalSide: 'debit',
  },
  laborExpense: {
    code: 'laborExpense',
    label: 'Chi phí nhân công',
    englishLabel: 'Labor Expense',
    category: 'expense',
    normalSide: 'debit',
  },
  badDebtExpense: {
    code: 'badDebtExpense',
    label: 'Chi phí nợ xấu',
    englishLabel: 'Bad Debt Expense',
    category: 'expense',
    normalSide: 'debit',
  },
  depreciationExpense: {
    code: 'depreciationExpense',
    label: 'Chi phí khấu hao',
    englishLabel: 'Depreciation Expense',
    category: 'expense',
    normalSide: 'debit',
  },
  interestExpense: {
    code: 'interestExpense',
    label: 'Chi phí lãi vay',
    englishLabel: 'Interest Expense',
    category: 'expense',
    normalSide: 'debit',
  },
  taxExpense: {
    code: 'taxExpense',
    label: 'Chi phí thuế',
    englishLabel: 'Tax Expense',
    category: 'expense',
    normalSide: 'debit',
  },
};

export interface JournalLine {
  account: AccountCode;
  side: 'debit' | 'credit';
  amount: number;
}

export interface JournalEntry {
  id: string;
  day: number;
  chapter: number;
  title: string;
  description: string;
  cashFlowCategory: CashFlowCategory;
  lines: JournalLine[];
  ahaConceptId?: string;
}

export interface InventoryLot {
  id: string;
  dayPurchased: number;
  unitCost: number;
  remainingQty: number;
}

export interface LedgerState {
  day: number;
  chapter: number;
  balances: Record<AccountCode, number>;
  inventoryLots: InventoryLot[];
  journal: JournalEntry[];
  unlockedConcepts: string[];
}

export interface BalanceSheet {
  assets: {
    cash: number;
    accountsReceivable: number;
    inventory: number;
    prepaidExpenses: number;
    netFixedAssets: number;
    total: number;
  };
  liabilities: {
    accountsPayable: number;
    notesPayable: number;
    taxesPayable: number;
    total: number;
  };
  equity: {
    ownerCapital: number;
    retainedEarnings: number;
    currentPeriodEarnings: number;
    total: number;
  };
  totalLiabilitiesAndEquity: number;
  isBalanced: boolean;
}

export interface IncomeStatement {
  salesRevenue: number;
  serviceRevenue: number;
  totalRevenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number;
  laborExpense: number;
  badDebtExpense: number;
  depreciationExpense: number;
  interestExpense: number;
  taxExpense: number;
  totalExpenses: number;
  netProfit: number;
  netMarginPct: number;
}

export interface CashFlowStatement {
  operating: number;
  investing: number;
  financing: number;
  netChange: number;
  endingCash: number;
}

const EPSILON = 1e-6;

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

export function createInitialLedger(): LedgerState {
  const balances = Object.keys(ACCOUNTS).reduce(
    (acc, key) => {
      acc[key as AccountCode] = 0;
      return acc;
    },
    {} as Record<AccountCode, number>,
  );

  return {
    day: 1,
    chapter: 1,
    balances,
    inventoryLots: [],
    journal: [],
    unlockedConcepts: [],
  };
}

export function getTotalInventoryUnits(ledger: LedgerState): number {
  return ledger.inventoryLots.reduce((sum, lot) => sum + lot.remainingQty, 0);
}

/**
 * Ghi một bút toán kép vào sổ cái.
 * Kiểm tra bắt buộc: Tổng Nợ (Debit) === Tổng Có (Credit).
 */
export function postJournalEntry(
  ledger: LedgerState,
  entry: Omit<JournalEntry, 'id' | 'day' | 'chapter'>,
): LedgerState {
  const totalDebit = roundMoney(
    entry.lines
      .filter((l) => l.side === 'debit')
      .reduce((sum, l) => sum + l.amount, 0),
  );
  const totalCredit = roundMoney(
    entry.lines
      .filter((l) => l.side === 'credit')
      .reduce((sum, l) => sum + l.amount, 0),
  );

  if (Math.abs(totalDebit - totalCredit) > EPSILON) {
    throw new Error(
      `Bút toán không cân bằng: Nợ (${totalDebit}) !== Có (${totalCredit})`,
    );
  }

  if (totalDebit <= 0) {
    throw new Error('Số tiền giao dịch phải lớn hơn 0');
  }

  const nextBalances: Record<AccountCode, number> = { ...ledger.balances };

  for (const line of entry.lines) {
    if (line.amount < 0) {
      throw new Error('Số tiền trong bút toán không được âm');
    }
    const meta = ACCOUNTS[line.account];
    const delta = line.side === meta.normalSide ? line.amount : -line.amount;
    nextBalances[line.account] = roundMoney(nextBalances[line.account] + delta);
  }

  const nextUnlocked =
    entry.ahaConceptId && !ledger.unlockedConcepts.includes(entry.ahaConceptId)
      ? [...ledger.unlockedConcepts, entry.ahaConceptId]
      : ledger.unlockedConcepts;

  const fullEntry: JournalEntry = {
    ...entry,
    id: `je-${ledger.journal.length + 1}`,
    day: ledger.day,
    chapter: ledger.chapter,
  };

  return {
    ...ledger,
    balances: nextBalances,
    journal: [...ledger.journal, fullEntry],
    unlockedConcepts: nextUnlocked,
  };
}

export function unlockConcepts(
  ledger: LedgerState,
  conceptIds: string[],
): LedgerState {
  const merged = new Set([...ledger.unlockedConcepts, ...conceptIds]);
  return {
    ...ledger,
    unlockedConcepts: Array.from(merged),
  };
}

/** Chương 1: Góp vốn chủ sở hữu bằng tiền mặt */
export function investOwnerCapital(
  ledger: LedgerState,
  amount: number,
  description = 'Bỏ tiền tiết kiệm cá nhân làm vốn mở xe bánh mì',
): LedgerState {
  return postJournalEntry(ledger, {
    title: 'Góp vốn khởi nghiệp',
    description,
    cashFlowCategory: 'financing',
    ahaConceptId: 'owner-equity',
    lines: [
      { account: 'cash', side: 'debit', amount },
      { account: 'ownerCapital', side: 'credit', amount },
    ],
  });
}

/** Chương 1: Vay vốn bằng giấy vay nợ (Notes Payable) */
export function takeLoan(
  ledger: LedgerState,
  amount: number,
  description = 'Vay mẹ bổ sung vốn mở xe bánh mì (có viết giấy vay)',
): LedgerState {
  return postJournalEntry(ledger, {
    title: 'Vay vốn (Giấy vay nợ)',
    description,
    cashFlowCategory: 'financing',
    ahaConceptId: 'liabilities',
    lines: [
      { account: 'cash', side: 'debit', amount },
      { account: 'notesPayable', side: 'credit', amount },
    ],
  });
}

/** Chương 3: Trả bớt nợ vay bằng tiền mặt */
export function repayLoan(
  ledger: LedgerState,
  amount: number,
  description = 'Trả bớt nợ vay cho mẹ',
): LedgerState {
  if (ledger.balances.cash < amount - EPSILON) {
    throw new Error('Không đủ tiền mặt để trả nợ');
  }
  if (ledger.balances.notesPayable < amount - EPSILON) {
    throw new Error('Số tiền trả vượt quá dư nợ hiện tại');
  }

  return postJournalEntry(ledger, {
    title: 'Trả nợ vay',
    description,
    cashFlowCategory: 'financing',
    lines: [
      { account: 'notesPayable', side: 'debit', amount },
      { account: 'cash', side: 'credit', amount },
    ],
  });
}

/** Chương 1-2: Nhập nguyên liệu bánh mì trả bằng tiền mặt */
export function purchaseInventoryCash(
  ledger: LedgerState,
  quantity: number,
  unitCost: number,
  description?: string,
): LedgerState {
  if (quantity <= 0 || !Number.isInteger(quantity)) {
    throw new Error('Số lượng nguyên liệu phải là số nguyên dương');
  }
  const totalCost = roundMoney(quantity * unitCost);
  if (ledger.balances.cash < totalCost - EPSILON) {
    throw new Error('Không đủ tiền mặt để nhập lô nguyên liệu này');
  }

  const next = postJournalEntry(ledger, {
    title: `Nhập ${quantity} phần nguyên liệu`,
    description:
      description ??
      `Mua ${quantity} phần bánh mì + pate + chả + rau (${unitCost}k/phần) bằng tiền mặt`,
    cashFlowCategory: 'operating',
    ahaConceptId: 'inventory',
    lines: [
      { account: 'inventory', side: 'debit', amount: totalCost },
      { account: 'cash', side: 'credit', amount: totalCost },
    ],
  });

  const newLot: InventoryLot = {
    id: `lot-${next.inventoryLots.length + 1}`,
    dayPurchased: ledger.day,
    unitCost,
    remainingQty: quantity,
  };

  return {
    ...next,
    inventoryLots: [...next.inventoryLots, newLot],
  };
}

/** Chương 1-2: Chi phí vận hành trả bằng tiền mặt (thuê chỗ, than, giấy gói...) */
export function payOperatingExpense(
  ledger: LedgerState,
  amount: number,
  description = 'Trả phí giữ chỗ vỉa hè, than nướng và túi giấy',
): LedgerState {
  if (ledger.balances.cash < amount - EPSILON) {
    throw new Error('Không đủ tiền mặt để trả chi phí vận hành');
  }

  return postJournalEntry(ledger, {
    title: 'Chi phí vận hành',
    description,
    cashFlowCategory: 'operating',
    ahaConceptId: 'operating-expense',
    lines: [
      { account: 'operatingExpenses', side: 'debit', amount },
      { account: 'cash', side: 'credit', amount },
    ],
  });
}

/**
 * Chương 1-2 & 6: Bán bánh mì thu tiền mặt.
 * Tự động ghi nhận 2 tác động song song:
 * 1) Tăng Tiền mặt & Doanh thu bán hàng
 * 2) Xuất kho nguyên liệu theo FIFO hoặc LIFO → Tăng Giá vốn (COGS) & Giảm Tồn kho
 */
export function recordCashSales(
  ledger: LedgerState,
  quantity: number,
  unitPrice: number,
  valuationMethod: InventoryValuationMethod = 'FIFO',
  description?: string,
): { ledger: LedgerState; revenue: number; cogs: number; grossProfit: number } {
  if (quantity <= 0 || !Number.isInteger(quantity)) {
    throw new Error('Số ổ bán phải là số nguyên dương');
  }

  const available = getTotalInventoryUnits(ledger);
  if (quantity > available) {
    throw new Error(
      `Không đủ nguyên liệu trong tủ (cần ${quantity} phần, còn ${available} phần)`,
    );
  }

  const lotsCopy = ledger.inventoryLots.map((lot) => ({ ...lot }));
  let remainingToConsume = quantity;
  let totalCogs = 0;

  if (valuationMethod === 'FIFO') {
    for (const lot of lotsCopy) {
      if (remainingToConsume <= 0) break;
      if (lot.remainingQty <= 0) continue;
      const take = Math.min(lot.remainingQty, remainingToConsume);
      lot.remainingQty -= take;
      remainingToConsume -= take;
      totalCogs = roundMoney(totalCogs + take * lot.unitCost);
    }
  } else {
    for (let i = lotsCopy.length - 1; i >= 0; i--) {
      if (remainingToConsume <= 0) break;
      const lot = lotsCopy[i];
      if (lot.remainingQty <= 0) continue;
      const take = Math.min(lot.remainingQty, remainingToConsume);
      lot.remainingQty -= take;
      remainingToConsume -= take;
      totalCogs = roundMoney(totalCogs + take * lot.unitCost);
    }
  }

  const revenue = roundMoney(quantity * unitPrice);
  const grossProfit = roundMoney(revenue - totalCogs);

  let next = postJournalEntry(ledger, {
    title: `Bán ${quantity} ổ bánh mì (${unitPrice}k/ổ)`,
    description:
      description ??
      `Khách mua ${quantity} ổ bánh mì trả tiền mặt, xuất kho nguyên liệu (${valuationMethod})`,
    cashFlowCategory: 'operating',
    ahaConceptId: 'cogs',
    lines: [
      { account: 'cash', side: 'debit', amount: revenue },
      { account: 'salesRevenue', side: 'credit', amount: revenue },
      { account: 'cogs', side: 'debit', amount: totalCogs },
      { account: 'inventory', side: 'credit', amount: totalCogs },
    ],
  });

  next = {
    ...next,
    inventoryLots: lotsCopy.filter((lot) => lot.remainingQty > 0),
  };

  return { ledger: next, revenue, cogs: totalCogs, grossProfit };
}

/** Kết chuyển lợi nhuận cuối kỳ vào Lợi nhuận giữ lại (Retained Earnings) */
export function closePeriodToRetainedEarnings(ledger: LedgerState): LedgerState {
  const income = getIncomeStatement(ledger);
  const nextBalances: Record<AccountCode, number> = { ...ledger.balances };

  nextBalances.retainedEarnings = roundMoney(
    nextBalances.retainedEarnings + income.netProfit,
  );

  // Reset các tài khoản doanh thu và chi phí về 0 cho kỳ kế tiếp
  const tempAccounts: AccountCode[] = [
    'salesRevenue',
    'serviceRevenue',
    'cogs',
    'operatingExpenses',
    'laborExpense',
    'badDebtExpense',
    'depreciationExpense',
    'interestExpense',
    'taxExpense',
  ];

  for (const acc of tempAccounts) {
    nextBalances[acc] = 0;
  }

  return {
    ...ledger,
    day: ledger.day + 1,
    balances: nextBalances,
  };
}

/** Tính Báo cáo Kết quả Kinh doanh (Income Statement / P&L) */
export function getIncomeStatement(ledger: LedgerState): IncomeStatement {
  const b = ledger.balances;
  const totalRevenue = roundMoney(b.salesRevenue + b.serviceRevenue);
  const grossProfit = roundMoney(totalRevenue - b.cogs);
  const totalExpenses = roundMoney(
    b.operatingExpenses +
      b.laborExpense +
      b.badDebtExpense +
      b.depreciationExpense +
      b.interestExpense +
      b.taxExpense,
  );
  const netProfit = roundMoney(grossProfit - totalExpenses);

  return {
    salesRevenue: b.salesRevenue,
    serviceRevenue: b.serviceRevenue,
    totalRevenue,
    cogs: b.cogs,
    grossProfit,
    grossMarginPct:
      totalRevenue > 0 ? roundMoney((grossProfit / totalRevenue) * 100) : 0,
    operatingExpenses: b.operatingExpenses,
    laborExpense: b.laborExpense,
    badDebtExpense: b.badDebtExpense,
    depreciationExpense: b.depreciationExpense,
    interestExpense: b.interestExpense,
    taxExpense: b.taxExpense,
    totalExpenses,
    netProfit,
    netMarginPct:
      totalRevenue > 0 ? roundMoney((netProfit / totalRevenue) * 100) : 0,
  };
}

/** Tính Bảng Cân Đối Kế Toán (Balance Sheet) */
export function getBalanceSheet(ledger: LedgerState): BalanceSheet {
  const b = ledger.balances;
  const income = getIncomeStatement(ledger);

  const netFixedAssets = roundMoney(b.fixedAssets - b.accumulatedDepreciation);
  const totalAssets = roundMoney(
    b.cash +
      b.accountsReceivable +
      b.inventory +
      b.prepaidExpenses +
      netFixedAssets,
  );

  const totalLiabilities = roundMoney(
    b.accountsPayable + b.notesPayable + b.taxesPayable,
  );

  const totalEquity = roundMoney(
    b.ownerCapital + b.retainedEarnings + income.netProfit,
  );

  const totalLiabilitiesAndEquity = roundMoney(totalLiabilities + totalEquity);

  return {
    assets: {
      cash: b.cash,
      accountsReceivable: b.accountsReceivable,
      inventory: b.inventory,
      prepaidExpenses: b.prepaidExpenses,
      netFixedAssets,
      total: totalAssets,
    },
    liabilities: {
      accountsPayable: b.accountsPayable,
      notesPayable: b.notesPayable,
      taxesPayable: b.taxesPayable,
      total: totalLiabilities,
    },
    equity: {
      ownerCapital: b.ownerCapital,
      retainedEarnings: b.retainedEarnings,
      currentPeriodEarnings: income.netProfit,
      total: totalEquity,
    },
    totalLiabilitiesAndEquity,
    isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < EPSILON,
  };
}

/** Tính tóm tắt Báo cáo Lưu chuyển tiền tệ (Cash Flow) */
export function getCashFlowStatement(ledger: LedgerState): CashFlowStatement {
  let operating = 0;
  let investing = 0;
  let financing = 0;

  for (const entry of ledger.journal) {
    let cashDelta = 0;
    for (const line of entry.lines) {
      if (line.account === 'cash') {
        cashDelta += line.side === 'debit' ? line.amount : -line.amount;
      }
    }
    if (cashDelta === 0) continue;

    if (entry.cashFlowCategory === 'operating') operating += cashDelta;
    if (entry.cashFlowCategory === 'investing') investing += cashDelta;
    if (entry.cashFlowCategory === 'financing') financing += cashDelta;
  }

  operating = roundMoney(operating);
  investing = roundMoney(investing);
  financing = roundMoney(financing);

  return {
    operating,
    investing,
    financing,
    netChange: roundMoney(operating + investing + financing),
    endingCash: ledger.balances.cash,
  };
}
