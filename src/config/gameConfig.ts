/**
 * CẤU HÌNH TRUNG TÂM CỦA GAME
 * ---------------------------------------------------------
 * Đổi `GAME_CONFIG.title` tại đúng 1 chỗ này để cập nhật tên game toàn app.
 */
export const GAME_CONFIG = {
  /** Tên game — đổi tại đây để đổi tên toàn bộ ứng dụng */
  title: 'Sổ Tay Xe Bánh Mì',
  /** Khẩu hiệu phụ */
  subtitle: 'Khởi nghiệp xe bánh mì · Làm chủ tài chính qua từng ngày bán.',
  /** Phiên bản hiện tại theo lộ trình 4 tuần */
  version: 'v0.1 Alpha',
  /** Chủ đề cửa hàng (sẵn sàng mở rộng sang quán cà phê, trà sữa ở v2.0) */
  shopTheme: 'banh-mi' as const,
  /** Đơn vị hiển thị tiền tệ (nghìn đồng VNĐ: 20k = 20.000đ) */
  currency: {
    unitLabel: 'k',
    fullUnitName: 'nghìn đồng',
    format: (amount: number): string => {
      const rounded = Math.round(amount * 10) / 10;
      const sign = rounded < 0 ? '-' : '';
      const abs = Math.abs(rounded);
      const formatted = abs.toLocaleString('vi-VN');
      return `${sign}${formatted}k`;
    },
  },
  /** Thông số kinh tế cân bằng cho Chương 1 & Chương 2 */
  economy: {
    startingOwnerCapital: 500, // 500k tiền tiết kiệm cá nhân
    startingMomLoan: 500, // 500k vay mẹ có ký giấy vay nợ
    ingredientUnitCost: 10, // 10k nguyên liệu cho 1 ổ
    stallRentPerDay: 50, // 50k tiền chỗ vỉa hè, than & túi giấy mỗi ngày
    defaultSellingPrice: 20, // 20k / ổ bánh mì
    minSellingPrice: 12,
    maxSellingPrice: 35,
  },
} as const;

export interface GlossaryItem {
  id: string;
  term: string;
  englishTerm: string;
  chapter: number;
  shortExplain: string;
  banhMiExample: string;
}

export const ACCOUNTING_GLOSSARY: GlossaryItem[] = [
  {
    id: 'owner-equity',
    term: 'Vốn chủ sở hữu',
    englishTerm: "Owner's Equity",
    chapter: 1,
    shortExplain: 'Tiền bạn tự bỏ ra + tiền lãi tích lũy thuộc về riêng bạn.',
    banhMiExample: '500k đập heo đất mở xe bánh mì.',
  },
  {
    id: 'liabilities',
    term: 'Nợ phải trả',
    englishTerm: 'Liabilities / Notes Payable',
    chapter: 1,
    shortExplain: 'Khoản đi vay hoặc mua chịu bắt buộc phải trả lại.',
    banhMiExample: '500k ký giấy vay mẹ lúc khai trương.',
  },
  {
    id: 'assets',
    term: 'Tài sản',
    englishTerm: 'Assets',
    chapter: 1,
    shortExplain: 'Mọi thứ có giá trị mà xe bánh mì đang nắm giữ.',
    banhMiExample: 'Tiền mặt trong hộp + bánh mì, pate nằm trong tủ kính.',
  },
  {
    id: 'balance-sheet',
    term: 'Bảng Cân Đối Kế Toán',
    englishTerm: 'Balance Sheet',
    chapter: 1,
    shortExplain: 'Ảnh chụp sức khỏe quán tại 1 thời điểm: Tài sản = Nợ + Vốn.',
    banhMiExample: 'Chi 600k mua hàng: Tiền -600k, Tồn kho +600k → Tổng giữ nguyên.',
  },
  {
    id: 'inventory',
    term: 'Hàng tồn kho',
    englishTerm: 'Inventory',
    chapter: 1,
    shortExplain: 'Nguyên liệu đã mua nhưng chưa bán — vẫn là Tài sản, chưa phải lỗ.',
    banhMiExample: 'Nhập 60 phần, bán 40 → 20 phần còn trong tủ mát (200k).',
  },
  {
    id: 'cogs',
    term: 'Giá vốn hàng bán',
    englishTerm: 'COGS',
    chapter: 2,
    shortExplain: 'Tiền nguyên liệu của RIÊNG những ổ bánh đã bán được.',
    banhMiExample: 'Bán 40 ổ × 10k nguyên liệu = 400k giá vốn.',
  },
  {
    id: 'gross-profit',
    term: 'Lợi nhuận gộp',
    englishTerm: 'Gross Profit',
    chapter: 2,
    shortExplain: 'Doanh thu − Giá vốn (chưa trừ mặt bằng, than, điện nước).',
    banhMiExample: '800k doanh thu − 400k giá vốn = 400k lãi gộp.',
  },
  {
    id: 'operating-expense',
    term: 'Chi phí vận hành',
    englishTerm: 'Operating Expenses',
    chapter: 2,
    shortExplain: 'Khoản cố định để mở bán mỗi ngày dù đông hay vắng khách.',
    banhMiExample: '50k tiền chỗ vỉa hè, than nướng & túi giấy.',
  },
  {
    id: 'net-profit',
    term: 'Lợi nhuận ròng',
    englishTerm: 'Net Profit',
    chapter: 2,
    shortExplain: 'Tiền lời cuối cùng bỏ túi — tự động cộng vào Vốn chủ sở hữu.',
    banhMiExample: '400k lãi gộp − 50k chỗ ngồi = 350k lãi ròng.',
  },
  {
    id: 'income-statement',
    term: 'Báo cáo KQKD',
    englishTerm: 'Income Statement (P&L)',
    chapter: 2,
    shortExplain: 'Tổng kết thu – chi trong cả buổi bán để biết lãi hay lỗ.',
    banhMiExample: 'Phiếu chốt sổ cuối ngày của xe bánh mì.',
  },
];
