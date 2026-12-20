import {
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Coins,
  Compass,
  Lightbulb,
  ReceiptText,
  RotateCcw,
  Scale,
  ScrollText,
  Sparkles,
  Store,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import portraitBaker from './assets/portrait-baker.jpg';
import portraitLandlady from './assets/portrait-landlady.jpg';
import portraitMom from './assets/portrait-mom.jpg';
import portraitPlayer from './assets/portrait-player.jpg';
import { BalanceScalePanel } from './components/BalanceScalePanel';
import { GlossaryAndJournalModal } from './components/GlossaryAndJournalModal';
import { IncomeStatementPanel } from './components/IncomeStatementPanel';
import { VirtualJoystick } from './components/VirtualJoystick';
import { ACCOUNTING_GLOSSARY, GAME_CONFIG } from './config/gameConfig';
import {
  closePeriodToRetainedEarnings,
  createInitialLedger,
  getBalanceSheet,
  getIncomeStatement,
  getTotalInventoryUnits,
  investOwnerCapital,
  payOperatingExpense,
  purchaseInventoryCash,
  recordCashSales,
  repayLoan,
  takeLoan,
  unlockConcepts,
  type LedgerState,
} from './engine/accounting';
import {
  estimateDemand,
  simulateMorningSales,
  WEATHER_LIST,
  type DaySalesSimulation,
  type WeatherForecast,
} from './engine/simulation';
import {
  BanhMiWorld3D,
  type BanhMiWorldHandle,
} from './game3d/BanhMiWorld3D';
import { STATIONS, type StationId } from './game3d/worldData';
import { soundFX } from './utils/sound';

type GamePhase =
  | 'title'
  | 'ch1_invest'
  | 'ch1_loan'
  | 'ch1_buy_stock'
  | 'ch1_open_sales'
  | 'ch2_pay_opex'
  | 'ch2_quiz'
  | 'free_roam';

type ActiveModal =
  | null
  | 'balance'
  | 'income'
  | 'glossary'
  | 'journal'
  | 'aha'
  | 'quiz'
  | 'summary';

interface SavedState {
  phase: GamePhase;
  ledger: LedgerState;
  boughtQtyDay1: number;
  totalLoavesSold: number;
  sellingPrice: number;
  lastSimulation: DaySalesSimulation | null;
  weatherIndex: number;
  justCompletedCh2: boolean;
}

const STORAGE_KEY = 'banh_mi_3d_v02_save';

function loadSavedState(): SavedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedState;
    if (!parsed || !parsed.ledger || !parsed.phase) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function App() {
  const existingSave = useMemo(() => loadSavedState(), []);
  const worldRef = useRef<BanhMiWorldHandle | null>(null);
  const joystickRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const toastTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [ledger, setLedger] = useState<LedgerState>(() => createInitialLedger());
  const [nearbyStation, setNearbyStation] = useState<StationId | null>('cart');
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSellingRush, setIsSellingRush] = useState(false);
  const [carryingBag, setCarryingBag] = useState(false);

  // Interactive sliders & progress counters
  const [buyQty, setBuyQty] = useState<number>(60);
  const [boughtQtyDay1, setBoughtQtyDay1] = useState<number>(0);
  const [totalLoavesSold, setTotalLoavesSold] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<number>(
    GAME_CONFIG.economy.defaultSellingPrice,
  );
  const [repayAmount, setRepayAmount] = useState<number>(100);
  const [justCompletedCh2, setJustCompletedCh2] = useState<boolean>(false);

  // Visual feedback
  const [pulseKey, setPulseKey] = useState<number>(0);
  const [changedKeys, setChangedKeys] = useState<string[]>([]);
  const [lastAha, setLastAha] = useState<{ title: string; body: string } | null>(
    null,
  );
  const [hasUnreadAha, setHasUnreadAha] = useState(false);
  const [hasNewReport, setHasNewReport] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastSimulation, setLastSimulation] = useState<DaySalesSimulation | null>(
    null,
  );
  const [weatherIndex, setWeatherIndex] = useState<number>(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);

  const fmt = GAME_CONFIG.currency.format;
  const unitCost = GAME_CONFIG.economy.ingredientUnitCost;
  const rentPerDay = GAME_CONFIG.economy.stallRentPerDay;
  const currentWeather: WeatherForecast =
    WEATHER_LIST[weatherIndex % WEATHER_LIST.length];

  const balanceSheet = useMemo(() => getBalanceSheet(ledger), [ledger]);
  const incomeStatement = useMemo(() => getIncomeStatement(ledger), [ledger]);
  const inventoryUnits = useMemo(() => getTotalInventoryUnits(ledger), [ledger]);
  const demandPreview = useMemo(
    () => estimateDemand(sellingPrice, currentWeather),
    [sellingPrice, currentWeather],
  );

  // Sync browser tab title with centralized GAME_CONFIG.title variable
  useEffect(() => {
    document.title = `${GAME_CONFIG.title} · 3D`;
  }, []);

  // Auto-save progress
  useEffect(() => {
    if (phase === 'title') return;
    const payload: SavedState = {
      phase,
      ledger,
      boughtQtyDay1,
      totalLoavesSold,
      sellingPrice,
      lastSimulation,
      weatherIndex,
      justCompletedCh2,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [
    phase,
    ledger,
    boughtQtyDay1,
    totalLoavesSold,
    sellingPrice,
    lastSimulation,
    weatherIndex,
    justCompletedCh2,
  ]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3600);
  }, []);

  // Clean up toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Escape key closes active modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeModal) {
        setActiveModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  // Safe max buy qty (always reserve 50k rent during Ch. 1 so Ch. 2 never soft-locks)
  const reserveCash =
    phase === 'ch1_buy_stock' || phase === 'ch1_open_sales' ? rentPerDay : 0;
  const maxBuyQty = Math.min(
    80,
    Math.floor(Math.max(0, ledger.balances.cash - reserveCash) / unitCost),
  );
  const clampedBuyQty = Math.min(buyQty, Math.max(0, maxBuyQty));

  // Detect bankruptcy rescue state in free_roam
  const needsEmergencyLoan =
    phase === 'free_roam' &&
    inventoryUnits === 0 &&
    ledger.balances.cash < unitCost * 5;

  // Determine current quest target station & progress %
  const questInfo = useMemo<{
    target: StationId | null;
    label: string;
    chapterLabel: string;
    progressPct: number;
  }>(() => {
    switch (phase) {
      case 'ch1_invest':
        return {
          target: 'cart',
          label: '🥖 Bỏ 500k tiền tiết kiệm vào Xe Bánh Mì',
          chapterLabel: 'CHƯƠNG 1',
          progressPct: 15,
        };
      case 'ch1_loan':
        return {
          target: 'mom',
          label: '🏠 Đi tới Nhà Mẹ vay thêm 500k',
          chapterLabel: 'CHƯƠNG 1',
          progressPct: 35,
        };
      case 'ch1_buy_stock':
        return {
          target: 'baker',
          label: '🥐 Qua Lò Bánh Bác Tư nhập nguyên liệu',
          chapterLabel: 'CHƯƠNG 1',
          progressPct: 55,
        };
      case 'ch1_open_sales':
        return {
          target: 'cart',
          label: '🛒 Về Xe Bánh Mì đặt giá & mở bán!',
          chapterLabel: 'CHƯƠNG 1',
          progressPct: 75,
        };
      case 'ch2_pay_opex':
        return {
          target: 'landlady',
          label: '📋 Qua Nhà Cô Chủ Hẻm trả 50k chỗ ngồi',
          chapterLabel: 'CHƯƠNG 2',
          progressPct: 90,
        };
      case 'ch2_quiz':
        return {
          target: 'cart',
          label: '🦉 Trả lời đố nhanh nhận huy hiệu Ch. 1–2',
          chapterLabel: 'CHƯƠNG 2',
          progressPct: 95,
        };
      default:
        if (needsEmergencyLoan) {
          return {
            target: 'mom',
            label: '🏠 Hết vốn! Qua Nhà Mẹ vay 300k',
            chapterLabel: 'TỰ DO',
            progressPct: 100,
          };
        }
        return {
          target: inventoryUnits < 15 ? 'baker' : 'cart',
          label:
            inventoryUnits < 15
              ? '🥐 Tủ sắp hết! Qua Lò Bác Tư nhập thêm'
              : '🛒 Về Xe Bánh mở bán ngày mới',
          chapterLabel: 'TỰ DO',
          progressPct: 100,
        };
    }
  }, [phase, inventoryUnits, needsEmergencyLoan]);

  const pushAha = (title: string, body: string, changed: string[]) => {
    setLastAha({ title, body });
    setHasUnreadAha(true);
    setHasNewReport(true);
    setChangedKeys(changed);
    setPulseKey((k) => k + 1);
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundFX.enabled = next;
    if (next) soundFX.playPop();
  };

  const startNewGame = () => {
    soundFX.playPop();
    setLedger(createInitialLedger());
    setPhase('ch1_invest');
    setActiveModal(null);
    setBuyQty(60);
    setBoughtQtyDay1(0);
    setTotalLoavesSold(0);
    setSellingPrice(GAME_CONFIG.economy.defaultSellingPrice);
    setRepayAmount(100);
    setJustCompletedCh2(false);
    setLastSimulation(null);
    setLastAha(null);
    setHasUnreadAha(false);
    setHasNewReport(false);
    setToastMsg(null);
    setWeatherIndex(0);
    setQuizPicked(null);
    setIsSellingRush(false);
    setCarryingBag(false);
    worldRef.current?.walkToStation('cart');
  };

  const resumeSavedGame = () => {
    if (!existingSave) return;
    soundFX.playPop();
    setLedger(existingSave.ledger);
    setPhase(existingSave.phase === 'title' ? 'ch1_invest' : existingSave.phase);
    setBoughtQtyDay1(existingSave.boughtQtyDay1 ?? 60);
    setTotalLoavesSold(existingSave.totalLoavesSold ?? 0);
    setSellingPrice(
      existingSave.sellingPrice ?? GAME_CONFIG.economy.defaultSellingPrice,
    );
    setLastSimulation(existingSave.lastSimulation ?? null);
    setWeatherIndex(existingSave.weatherIndex ?? 0);
    setJustCompletedCh2(existingSave.justCompletedCh2 ?? false);
  };

  const handleNearbyChange = useCallback((st: StationId | null) => {
    setNearbyStation(st);
    if (st === 'cart') {
      setCarryingBag((prev) => {
        if (prev) {
          soundFX.playPop();
          worldRef.current?.spawnFloatingPop('cart', 'Đã xếp tủ 🥖', 'stock');
        }
        return false;
      });
    }
  }, []);

  const handleStationClick = useCallback((st: StationId) => {
    void st;
  }, []);

  // ==================== GAMEPLAY ACTIONS IN 3D WORLD ====================
  const handleCh1Invest = () => {
    const amount = GAME_CONFIG.economy.startingOwnerCapital;
    let next = investOwnerCapital(ledger, amount);
    next = unlockConcepts(next, ['assets', 'balance-sheet']);
    setLedger(next);
    soundFX.playCoin();
    worldRef.current?.spawnFloatingPop('cart', `+${fmt(amount)}`, 'coin');
    showToast(`🪙 Đã bỏ ${fmt(amount)} vốn! Qua Nhà Mẹ vay thêm vốn.`);
    pushAha(
      `Tiền mặt +${fmt(amount)} = Vốn ban đầu +${fmt(amount)}`,
      'Đĩa cân bắt đầu chạy! Giờ hãy chạy qua Nhà Mẹ bên trái để vay thêm vốn.',
      ['cash', 'ownerCapital'],
    );
    setPhase('ch1_loan');
  };

  const handleCh1Loan = () => {
    const amount = GAME_CONFIG.economy.startingMomLoan;
    const next = takeLoan(ledger, amount);
    setLedger(next);
    soundFX.playCoin();
    worldRef.current?.spawnFloatingPop('mom', `+${fmt(amount)}`, 'coin');
    showToast(`🤝 Đã vay mẹ ${fmt(amount)}! Lên Lò Bánh Bác Tư nhập hàng.`);
    pushAha(
      `Tiền mặt +${fmt(amount)} = Nợ vay +${fmt(amount)}`,
      'Hộp tiền đã có 1.000k! Giờ chạy lên Lò Bánh Bác Tư phía trên để nhập hàng.',
      ['cash', 'notesPayable'],
    );
    setPhase('ch1_buy_stock');
  };

  const handleEmergencyLoan = () => {
    const amount = 300;
    const next = takeLoan(ledger, amount, 'Vay nóng mẹ bổ sung vốn lưu động');
    setLedger(next);
    soundFX.playCoin();
    worldRef.current?.spawnFloatingPop('mom', `+${fmt(amount)}`, 'coin');
    showToast(`🤝 Mẹ hỗ trợ vay nóng ${fmt(amount)}! Qua Lò Bác Tư nhập hàng thôi.`);
    pushAha(
      `Vay bổ sung +${fmt(amount)}`,
      'Tiền mặt và Nợ vay cùng tăng thêm 300k để bạn quay vòng nhập bánh.',
      ['cash', 'notesPayable'],
    );
  };

  const handleBuyStock = (qtyToBuy: number) => {
    if (qtyToBuy <= 0 || qtyToBuy * unitCost > ledger.balances.cash) return;
    const next = purchaseInventoryCash(ledger, qtyToBuy, unitCost);
    setLedger(next);
    if (phase === 'ch1_buy_stock' || phase === 'ch1_open_sales') {
      setBoughtQtyDay1((prev) => prev + qtyToBuy);
    }
    setCarryingBag(true);
    soundFX.playCoin();
    const totalCost = qtyToBuy * unitCost;
    worldRef.current?.spawnFloatingPop('baker', `+${qtyToBuy} 🥖`, 'stock');
    showToast(`🥖 Đã nhập ${qtyToBuy} phần (${fmt(totalCost)})! Mang về Xe Bánh Mì.`);
    pushAha(
      `Tiền mặt -${fmt(totalCost)} → Tồn kho +${fmt(totalCost)}`,
      'Chưa hề lỗ! Tiền chỉ đổi thành bánh mì & pate mang về xe.',
      ['cash', 'inventory'],
    );
    if (phase === 'ch1_buy_stock') {
      setPhase('ch1_open_sales');
    }
  };

  const handleOpenSales = () => {
    if (isSellingRush || inventoryUnits <= 0) return;

    const sim = simulateMorningSales(
      inventoryUnits,
      sellingPrice,
      currentWeather,
      ledger.day,
    );

    setIsSellingRush(true);
    soundFX.playPop();

    // Launch real 3D chibi customers walking to the Bánh Mì cart!
    worldRef.current?.playSalesRush(sim.totalSold, sellingPrice, () => {
      let nextLedger = ledger;
      let revenue = 0;
      let cogs = 0;

      if (sim.totalSold > 0) {
        const res = recordCashSales(
          nextLedger,
          sim.totalSold,
          sellingPrice,
          'FIFO',
        );
        nextLedger = res.ledger;
        revenue = res.revenue;
        cogs = res.cogs;
      }

      setTotalLoavesSold((prev) => prev + sim.totalSold);

      if (phase === 'ch1_open_sales') {
        nextLedger = unlockConcepts(nextLedger, [
          'gross-profit',
          'income-statement',
        ]);
        nextLedger = { ...nextLedger, chapter: 2 };
        setLedger(nextLedger);
        setLastSimulation(sim);
        setIsSellingRush(false);
        soundFX.playSuccess();
        showToast(
          `🎉 Bán ${sim.totalSold} ổ · Thu ${fmt(revenue)}! Qua Cô Chủ Hẻm trả 50k.`,
        );
        pushAha(
          `Bán ${sim.totalSold} ổ · Thu ${fmt(revenue)} · Giá vốn ${fmt(cogs)}`,
          'Sang Chương 2! Hãy qua Nhà Cô Chủ Hẻm bên phải trả 50k tiền chỗ.',
          ['cash', 'inventory', 'netProfit'],
        );
        setPhase('ch2_pay_opex');
      } else {
        if (nextLedger.balances.cash >= rentPerDay) {
          nextLedger = payOperatingExpense(nextLedger, rentPerDay);
          worldRef.current?.spawnFloatingPop(
            'landlady',
            `-${fmt(rentPerDay)}`,
            'expense',
          );
        }
        setLedger(nextLedger);
        setLastSimulation(sim);
        setIsSellingRush(false);
        setJustCompletedCh2(false);
        soundFX.playSuccess();
        const pnl = getIncomeStatement(nextLedger);
        showToast(
          `✅ Ngày ${nextLedger.day}: Bán ${sim.totalSold} ổ · Lãi ${pnl.netProfit >= 0 ? '+' : ''}${fmt(pnl.netProfit)}`,
        );
        pushAha(
          `Ngày ${nextLedger.day}: Bán ${sim.totalSold} ổ · Lãi ${pnl.netProfit >= 0 ? '+' : ''}${fmt(pnl.netProfit)}`,
          'Mở Phiếu Lãi Lỗ hoặc sang ngày mới để tiếp tục kinh doanh!',
          ['cash', 'inventory', 'netProfit'],
        );
        setActiveModal('summary');
      }
    });
  };

  const handleCh2PayOpex = () => {
    let next = payOperatingExpense(ledger, rentPerDay);
    next = unlockConcepts(next, ['net-profit']);
    setLedger(next);
    soundFX.playCoin();
    worldRef.current?.spawnFloatingPop(
      'landlady',
      `-${fmt(rentPerDay)}`,
      'expense',
    );
    const net = getIncomeStatement(next).netProfit;
    showToast(`🧾 Đã trả ${fmt(rentPerDay)} · Lãi ròng ${net >= 0 ? '+' : ''}${fmt(net)}!`);
    pushAha(
      `Lãi ròng ${net >= 0 ? '+' : ''}${fmt(net)} chảy vào Vốn của bạn`,
      'Trả lời nhanh 1 câu đố để nhận huy hiệu Chương 1 & 2!',
      ['cash', 'netProfit'],
    );
    setQuizPicked(null);
    setPhase('ch2_quiz');
    setActiveModal('quiz');
  };

  const handleRepayMom = (amt: number) => {
    const safeAmt = Math.min(
      amt,
      ledger.balances.notesPayable,
      ledger.balances.cash,
    );
    if (safeAmt <= 0) return;
    const next = repayLoan(ledger, safeAmt);
    setLedger(next);
    soundFX.playCoin();
    worldRef.current?.spawnFloatingPop('mom', `Trả ${fmt(safeAmt)}`, 'expense');
    showToast(
      next.balances.notesPayable === 0
        ? '🎉 Đã trả sạch nợ cho mẹ!'
        : `💸 Đã trả mẹ ${fmt(safeAmt)} · Còn nợ ${fmt(next.balances.notesPayable)}`,
    );
    pushAha(
      `Trả nợ mẹ ${fmt(safeAmt)}`,
      next.balances.notesPayable === 0
        ? 'Tuyệt vời! Bạn đã trả sạch nợ cho mẹ!'
        : `Nợ mẹ còn ${fmt(next.balances.notesPayable)}.`,
      ['cash', 'notesPayable'],
    );
    setRepayAmount(Math.min(100, next.balances.notesPayable));
  };

  const handleAdvanceNextDay = () => {
    soundFX.playPop();
    const closed = closePeriodToRetainedEarnings(ledger);
    setLedger(closed);
    setWeatherIndex((w) => (w + 1) % WEATHER_LIST.length);
    setLastSimulation(null);
    setJustCompletedCh2(false);
    setActiveModal(null);
    setPhase('free_roam');
    showToast(`☀️ Sang Ngày ${closed.day}! Lãi cũ đã vào Lãi giữ lại.`);
    pushAha(
      `Sang Ngày ${closed.day} · Lãi đã gộp vào Lãi giữ lại`,
      'Thời tiết mới đã cập nhật! Chạy qua Lò Bác Tư nhập thêm hàng nếu cần nhé.',
      ['retainedEarnings', 'netProfit'],
    );
  };

  // Dynamic quiz based on Day 1 real numbers
  const soldDay1 = lastSimulation?.totalSold ?? 0;
  const leftoverDay1 = Math.max(0, boughtQtyDay1 - soldDay1);
  const quizOptions = [
    {
      text: `Phần dư (${leftoverDay1} phần = ${fmt(leftoverDay1 * unitCost)}) còn trong tủ là Tồn kho (Tài sản), chưa bán nên chưa tính chi phí.`,
      isCorrect: true,
    },
    {
      text: 'Tính thiếu — mua bao nhiêu nguyên liệu phải trừ lỗ hết ngay trong ngày.',
      isCorrect: false,
    },
    {
      text: 'Tiền mua nguyên liệu bị gộp sang bên Nợ vay mẹ.',
      isCorrect: false,
    },
  ];

  // Render contextual interaction card based on which 3D station player stands near
  const renderContextCard = () => {
    if (phase === 'title') return null;

    if (isSellingRush) {
      return (
        <div className="context-card">
          <div className="context-head">
            <div className="portrait-frame">
              <img src={portraitPlayer} alt="Chủ xe bánh mì" />
            </div>
            <div>
              <div className="context-speaker">Đang giờ cao điểm!</div>
              <h3 className="context-title">Khách 3D đang xếp hàng mua bánh...</h3>
              <p className="context-dialogue">
                {currentWeather.emoji} {currentWeather.label} · Giá bán{' '}
                <strong>{fmt(sellingPrice)}/ổ</strong>
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (!nearbyStation) {
      return (
        <div className="roam-hint-pill">
          🕹️ WASD, Joystick hoặc Click đường để chạy · Bấm Thẻ Nhiệm Vụ để dẫn đường
        </div>
      );
    }

    // 1. STANDING NEAR MOM'S HOUSE
    if (nearbyStation === 'mom') {
      const canLoan = phase === 'ch1_loan';
      const canRepay = phase === 'free_roam' && ledger.balances.notesPayable > 0;
      const maxRepay = Math.min(ledger.balances.notesPayable, ledger.balances.cash);
      const effectiveRepay = Math.min(repayAmount, maxRepay);

      return (
        <div className="context-card">
          <div className="context-head">
            <div className="portrait-frame">
              <img src={portraitMom} alt="Mẹ" />
            </div>
            <div>
              <div className="context-speaker">🏠 Nhà Mẹ</div>
              <h3 className="context-title">
                {canLoan
                  ? 'Vay mẹ 500k làm vốn'
                  : needsEmergencyLoan
                    ? 'Hết vốn quay vòng?'
                    : ledger.balances.notesPayable > 0
                      ? `Đang nợ mẹ ${fmt(ledger.balances.notesPayable)}`
                      : 'Đã trả sạch nợ cho mẹ!'}
              </h3>
              <p className="context-dialogue">
                {canLoan
                  ? '“Mẹ cho mượn 500k, ký giấy nợ đàng hoàng rồi bán có lời trả mẹ nha!”'
                  : needsEmergencyLoan
                    ? '“Đừng lo, mẹ cho vay nóng thêm 300k để nhập bánh tiếp nha con!”'
                    : ledger.balances.notesPayable > 0
                      ? '“Bán ổn chưa con? Khi nào dư tiền mặt thì trả dần cũng được.”'
                      : '“Giỏi quá! Quầy bánh mì tự đứng vững rồi đó con!”'}
              </p>
            </div>
          </div>

          {canLoan && (
            <div className="context-actions">
              <button
                id="btn-ch1-loan"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={handleCh1Loan}
              >
                <Coins size={18} />
                Ký giấy vay mẹ {fmt(GAME_CONFIG.economy.startingMomLoan)}
              </button>
            </div>
          )}

          {needsEmergencyLoan && (
            <div className="context-actions">
              <button
                id="btn-emergency-loan"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={handleEmergencyLoan}
              >
                <Coins size={18} />
                Vay nóng mẹ 300k
              </button>
            </div>
          )}

          {canRepay && !needsEmergencyLoan && maxRepay >= 50 && (
            <>
              <div className="context-controls">
                <div className="slider-row">
                  <span>Số tiền trả mẹ</span>
                  <span className="slider-val">{fmt(Math.max(50, effectiveRepay))}</span>
                </div>
                <input
                  id="slider-repay-3d"
                  type="range"
                  className="cozy-slider"
                  min={50}
                  max={maxRepay}
                  step={50}
                  value={Math.max(50, effectiveRepay)}
                  onChange={(e) => setRepayAmount(Number(e.target.value))}
                />
              </div>
              <div className="context-actions">
                <button
                  id="btn-repay-mom"
                  type="button"
                  className="gbtn gbtn-orange gbtn-full"
                  onClick={() => handleRepayMom(Math.max(50, effectiveRepay))}
                >
                  Trả mẹ {fmt(Math.max(50, effectiveRepay))}
                </button>
              </div>
            </>
          )}
        </div>
      );
    }

    // 2. STANDING NEAR BÁC TƯ'S BAKERY
    if (nearbyStation === 'baker') {
      const canBuyNow =
        phase === 'ch1_buy_stock' ||
        phase === 'ch1_open_sales' ||
        phase === 'free_roam';
      const qtyToUse = Math.max(5, clampedBuyQty);

      return (
        <div className="context-card">
          <div className="context-head">
            <div className="portrait-frame">
              <img src={portraitBaker} alt="Bác Tư Lò Bánh" />
            </div>
            <div>
              <div className="context-speaker">🥐 Lò Bánh Mì Bác Tư</div>
              <h3 className="context-title">
                Nhập nguyên liệu ({fmt(unitCost)}/phần)
              </h3>
              <p className="context-dialogue">
                {canBuyNow && maxBuyQty >= 5
                  ? '“Bánh mới ra lò giòn rụm! Cháu lấy bao nhiêu phần mang về xe?”'
                  : canBuyNow
                    ? '“Tiền mặt cháu không đủ nhập thêm (cần chừa 50k tiền chỗ).”'
                    : '“Cháu gom đủ vốn trước đã rồi quay lại lấy bánh nóng nhé!”'}
              </p>
            </div>
          </div>

          {canBuyNow && maxBuyQty >= 5 && (
            <>
              <div className="context-controls">
                <div className="slider-row">
                  <span>Số phần nhập</span>
                  <span className="slider-val">
                    {qtyToUse} phần ({fmt(qtyToUse * unitCost)})
                  </span>
                </div>
                <input
                  id="slider-buy-3d"
                  type="range"
                  className="cozy-slider"
                  min={5}
                  max={maxBuyQty}
                  step={5}
                  value={qtyToUse}
                  onChange={(e) => setBuyQty(Number(e.target.value))}
                />
              </div>
              <div className="context-actions">
                <button
                  id="btn-buy-stock"
                  type="button"
                  className="gbtn gbtn-orange gbtn-full"
                  onClick={() => handleBuyStock(qtyToUse)}
                >
                  Nhập {qtyToUse} phần ({fmt(qtyToUse * unitCost)})
                  <ArrowRight size={17} />
                </button>
              </div>
            </>
          )}
        </div>
      );
    }

    // 3. STANDING NEAR LANDLADY'S HOUSE
    if (nearbyStation === 'landlady') {
      const needsOpex = phase === 'ch2_pay_opex';
      return (
        <div className="context-card">
          <div className="context-head">
            <div className="portrait-frame">
              <img src={portraitLandlady} alt="Cô Chủ Góc Hẻm" />
            </div>
            <div>
              <div className="context-speaker">📋 Cô Chủ Góc Hẻm</div>
              <h3 className="context-title">
                {needsOpex
                  ? `Trả ${fmt(rentPerDay)} chỗ ngồi & than`
                  : 'Góc vỉa hè sạch đẹp'}
              </h3>
              <p className="context-dialogue">
                {needsOpex
                  ? `“Sáng bán được ${soldDay1} ổ đắt ghê! Gửi cô 50k tiền chỗ đứng với than nướng nhé cháu.”`
                  : '“Từ Ngày 2 trở đi cô tự gạch sổ 50k mỗi khi cháu bán xong cho tiện nhé!”'}
              </p>
            </div>
          </div>

          {needsOpex && (
            <div className="context-actions">
              <button
                id="btn-ch2-pay-opex"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={handleCh2PayOpex}
              >
                Trả {fmt(rentPerDay)} &amp; chốt Lãi Ròng
                <ArrowRight size={17} />
              </button>
            </div>
          )}
        </div>
      );
    }

    // 4. STANDING NEAR BÁNH MÌ CART (HOME)
    const canSell =
      (phase === 'ch1_open_sales' || phase === 'free_roam') &&
      inventoryUnits > 0;

    return (
      <div className="context-card">
        <div className="context-head">
          <div className="portrait-frame">
            <img src={portraitPlayer} alt="Chủ xe bánh mì" />
          </div>
          <div>
            <div className="context-speaker">
              🥖 Xe Bánh Mì · {currentWeather.emoji} {currentWeather.label}
            </div>
            <h3 className="context-title">
              {phase === 'ch1_invest'
                ? 'Đập heo đất lấy vốn 500k!'
                : phase === 'ch2_quiz'
                  ? 'Hoàn thành đố nhanh Ch. 1–2!'
                  : `Tủ kính đang có ${inventoryUnits} phần`}
            </h3>
            <p className="context-dialogue">
              {phase === 'ch1_invest'
                ? 'Bỏ 500k tiền tiết kiệm vào hộp tiền riêng của xe bánh mì!'
                : phase === 'ch1_loan'
                  ? 'Hãy chạy sang Nhà Mẹ bên trái để vay thêm 500k nhập hàng!'
                  : phase === 'ch1_buy_stock'
                    ? 'Tủ đang trống! Chạy lên Lò Bánh Bác Tư phía trên nhập nguyên liệu.'
                    : phase === 'ch2_pay_opex'
                      ? `Vừa bán ${soldDay1} ổ thu ${fmt(incomeStatement.salesRevenue)}! Qua Cô Chủ Hẻm trả 50k tiền chỗ.`
                      : phase === 'ch2_quiz'
                        ? 'Mở câu đố nhanh để nhận huy hiệu và mở khóa Ngày 2!'
                        : inventoryUnits === 0
                          ? 'Hết nguyên liệu rồi — chạy lên Lò Bác Tư nhập thêm nhé!'
                          : `${currentWeather.hint} Dự đoán bán ${demandPreview.min}–${demandPreview.max} ổ.`}
            </p>
          </div>
        </div>

        {phase === 'ch1_invest' && (
          <div className="context-actions">
            <button
              id="btn-ch1-invest"
              type="button"
              className="gbtn gbtn-green gbtn-full"
              onClick={handleCh1Invest}
            >
              <Coins size={18} />
              Bỏ {fmt(GAME_CONFIG.economy.startingOwnerCapital)} vào hộp tiền
            </button>
          </div>
        )}

        {canSell && (
          <>
            <div className="context-controls">
              <div className="slider-row">
                <span>
                  Giá bán ({fmt(sellingPrice)}/ổ · Lãi gộp +
                  {fmt(sellingPrice - unitCost)})
                </span>
                <span className="slider-val">
                  {demandPreview.min}–{demandPreview.max} ổ
                </span>
              </div>
              <input
                id="slider-price-3d"
                type="range"
                className="cozy-slider"
                min={GAME_CONFIG.economy.minSellingPrice}
                max={GAME_CONFIG.economy.maxSellingPrice}
                step={1}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Number(e.target.value))}
              />
            </div>
            <div className="context-actions">
              <button
                id="btn-open-sales"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={handleOpenSales}
              >
                <Store size={18} />
                MỞ BÁN NGAY!
              </button>
            </div>
          </>
        )}

        {phase === 'ch2_quiz' && (
          <div className="context-actions">
            <button
              id="btn-open-quiz"
              type="button"
              className="gbtn gbtn-orange gbtn-full"
              onClick={() => setActiveModal('quiz')}
            >
              <Award size={18} />
              Mở câu đố nhanh Chương 2
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="game-viewport">
      {/* FULL-VIEWPORT 3D PLAYABLE NEIGHBORHOOD */}
      <BanhMiWorld3D
        ref={worldRef}
        inventoryUnits={inventoryUnits}
        questTarget={phase === 'title' ? null : questInfo.target}
        weatherId={currentWeather.id}
        isCartOpen={
          isSellingRush || phase === 'ch1_open_sales' || phase === 'free_roam'
        }
        carryingBag={carryingBag}
        joystickRef={joystickRef}
        onNearbyStationChange={handleNearbyChange}
        onStationClick={handleStationClick}
      />

      {/* TITLE SCREEN OVERLAY ON TOP OF LIVE 3D WORLD */}
      {phase === 'title' && (
        <div className="title-overlay">
          <section className="title-banner-card">
            <div className="title-avatar-hero">
              <img src={portraitPlayer} alt="Nhân vật chủ xe bánh mì" />
            </div>
            <span className="title-pill-badge">
              <Sparkles size={14} />
              3D EDITION · KẾ TOÁN VỈA HÈ
            </span>
            <h1 className="title-game-name">{GAME_CONFIG.title}</h1>
            <p className="title-game-sub">
              Điều khiển nhân vật 3D đi vay mẹ, nhập lò bánh, mở xe đón khách
              &amp; làm chủ 3 bảng tài chính!
            </p>
            <div className="context-actions" style={{ width: '100%' }}>
              <button
                id="btn-start-new"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={startNewGame}
              >
                CHƠI NGAY!
                <ArrowRight size={19} />
              </button>
              {existingSave && existingSave.phase !== 'title' && (
                <button
                  id="btn-resume-save"
                  type="button"
                  className="gbtn gbtn-cream gbtn-full"
                  onClick={resumeSavedGame}
                >
                  Tiếp tục (Ngày {existingSave.ledger.day})
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* 5-LAYER GAME HUD OVERLAY */}
      {phase !== 'title' && (
        <div className="hud-layer">
          {/* LAYER 1 & 2: TOP RESOURCE BAR + MISSION RIBBON + TOAST */}
          <div className="hud-top-area">
            <div className="hud-top-bar">
              <div className="resource-group">
                <div className="res-pill cash-pill" title="Tiền mặt">
                  <span className="res-icon-badge">🪙</span>
                  <span>{fmt(balanceSheet.assets.cash)}</span>
                </div>
                <div className="res-pill" title="Nguyên liệu trong tủ">
                  <span className="res-icon-badge">🥖</span>
                  <span>{inventoryUnits}</span>
                  <span className="res-sub">phần</span>
                </div>
                <div className="res-pill" title="Vốn chủ sở hữu">
                  <span className="res-icon-badge">⚖️</span>
                  <span>{fmt(balanceSheet.equity.total)}</span>
                </div>
                <div className="res-pill" title="Thời tiết hôm nay">
                  <span className="res-icon-badge">{currentWeather.emoji}</span>
                  <span className="res-sub">{currentWeather.label}</span>
                </div>
              </div>

              <div className="hud-icon-tools">
                <button
                  id="btn-camera-angle"
                  type="button"
                  className="hud-sq-btn warm"
                  title="Đổi góc camera 3D"
                  onClick={() => {
                    soundFX.playPop();
                    worldRef.current?.cycleCameraPreset();
                  }}
                >
                  <Camera size={19} />
                </button>
                <button
                  type="button"
                  className="hud-sq-btn warm"
                  title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                  onClick={toggleSound}
                >
                  {soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
                </button>
                <button
                  id="btn-reset-game"
                  type="button"
                  className="hud-sq-btn"
                  title="Chơi lại từ đầu"
                  onClick={startNewGame}
                >
                  <RotateCcw size={18} />
                </button>
              </div>
            </div>

            <div className="mission-ribbon">
              <div className="day-progress-bar">
                <span>
                  {questInfo.chapterLabel} · NGÀY {ledger.day}
                </span>
                <div className="day-track">
                  <div
                    className="day-fill"
                    style={{ width: `${questInfo.progressPct}%` }}
                  />
                </div>
                <span>{questInfo.progressPct}%</span>
              </div>

              <button
                id="btn-quest-go"
                type="button"
                className="quest-chip"
                onClick={() => {
                  soundFX.playPop();
                  if (phase === 'ch2_quiz') {
                    setActiveModal('quiz');
                  } else if (questInfo.target) {
                    worldRef.current?.walkToStation(questInfo.target);
                  }
                }}
              >
                <span>{questInfo.label}</span>
                <span className="quest-go-pill">ĐI TỚI →</span>
              </button>

              {toastMsg && (
                <div className="game-toast" role="status">
                  <span>{toastMsg}</span>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT-SIDE FLOATING GAME BADGES */}
          <div className="hud-right-float">
            {lastAha && (
              <button
                id="btn-side-aha"
                type="button"
                className="float-side-btn"
                onClick={() => {
                  soundFX.playPop();
                  setHasUnreadAha(false);
                  setActiveModal('aha');
                }}
              >
                {hasUnreadAha && <span className="notify-dot">!</span>}
                <Lightbulb size={22} />
                <span>AHA!</span>
              </button>
            )}

            {questInfo.target && (
              <button
                type="button"
                className="float-side-btn green"
                onClick={() => {
                  soundFX.playPop();
                  worldRef.current?.walkToStation(questInfo.target!);
                }}
              >
                <Compass size={22} />
                <span>DẪN LỐI</span>
              </button>
            )}
          </div>

          {/* BOTTOM-LEFT VIRTUAL JOYSTICK */}
          <div className="joystick-wrap">
            <VirtualJoystick vectorRef={joystickRef} />
            <span className="joystick-hint">WASD / Kéo</span>
          </div>

          {/* BOTTOM STACK: CONTEXTUAL CARD + 5-BUTTON DOCK */}
          <div className="hud-bottom-area">
            {renderContextCard()}

            <nav className="bottom-dock" aria-label="Thanh điều hướng game">
              <button
                id="dock-balance"
                type="button"
                className="dock-btn"
                onClick={() => {
                  soundFX.playPop();
                  setHasNewReport(false);
                  setActiveModal('balance');
                }}
              >
                {hasNewReport && <span className="notify-dot">!</span>}
                <Scale size={21} />
                <span>ĐĨA CÂN</span>
              </button>

              <button
                id="dock-income"
                type="button"
                className="dock-btn"
                onClick={() => {
                  soundFX.playPop();
                  setHasNewReport(false);
                  setActiveModal('income');
                }}
              >
                <ReceiptText size={21} />
                <span>LÃI LỖ</span>
              </button>

              <button
                id="dock-home-cart"
                type="button"
                className="dock-btn home-btn"
                onClick={() => {
                  soundFX.playPop();
                  worldRef.current?.walkToStation('cart');
                }}
              >
                <span style={{ fontSize: '1.35rem', lineHeight: 1 }}>🥖</span>
                <span>XE BÁNH</span>
              </button>

              <button
                id="dock-glossary"
                type="button"
                className="dock-btn"
                onClick={() => {
                  soundFX.playPop();
                  setActiveModal('glossary');
                }}
              >
                <BookOpen size={21} />
                <span>
                  SỔ TAY ({ledger.unlockedConcepts.length}/
                  {ACCOUNTING_GLOSSARY.length})
                </span>
              </button>

              <button
                id="dock-journal"
                type="button"
                className="dock-btn"
                onClick={() => {
                  soundFX.playPop();
                  setActiveModal('journal');
                }}
              >
                <ScrollText size={21} />
                <span>SỔ KÉP</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* ==================== GAME MODALS ==================== */}
      {activeModal === 'balance' && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>⚖️ Đĩa Cân Tài Chính (Bảng Cân Đối)</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setActiveModal(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-content">
              <BalanceScalePanel
                balanceSheet={balanceSheet}
                inventoryUnits={inventoryUnits}
                pulseKey={pulseKey}
                changedKeys={changedKeys}
              />
            </div>
          </div>
        </div>
      )}

      {activeModal === 'income' && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🧾 Phiếu Lãi Lỗ (KQKD)</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setActiveModal(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-content">
              <IncomeStatementPanel
                incomeStatement={incomeStatement}
                inventoryValue={balanceSheet.assets.inventory}
                inventoryUnits={inventoryUnits}
                day={ledger.day}
              />
            </div>
          </div>
        </div>
      )}

      {activeModal === 'aha' && lastAha && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 460 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>💡 Khoảnh Khắc Aha!</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setActiveModal(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-content">
              <h4
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.2rem',
                }}
              >
                {lastAha.title}
              </h4>
              <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
                {lastAha.body}
              </p>
              <div className="context-actions" style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className="gbtn gbtn-orange gbtn-full"
                  onClick={() => setActiveModal('balance')}
                >
                  Xem Đĩa Cân
                </button>
                <button
                  type="button"
                  className="gbtn gbtn-green gbtn-full"
                  onClick={() => setActiveModal(null)}
                >
                  Hiểu rồi!
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'quiz' && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🦉 Đố Nhanh Chương 2</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setActiveModal(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-content">
              <p style={{ margin: 0, fontWeight: 600 }}>
                Sáng nay bạn mua{' '}
                <strong>{fmt(boughtQtyDay1 * unitCost)}</strong> nguyên liệu,
                sao trên Phiếu Lãi Lỗ mục <em>Giá vốn (COGS)</em> chỉ trừ{' '}
                <strong>{fmt(incomeStatement.cogs)}</strong>?
              </p>

              <div className="quiz-options">
                {quizOptions.map((opt, idx) => {
                  const isPicked = quizPicked === idx;
                  const cls =
                    isPicked && opt.isCorrect
                      ? 'correct'
                      : isPicked && !opt.isCorrect
                        ? 'wrong'
                        : '';
                  return (
                    <button
                      key={idx}
                      id={`btn-quiz-opt-${idx}`}
                      type="button"
                      className={`quiz-option ${cls}`}
                      onClick={() => {
                        setQuizPicked(idx);
                        if (opt.isCorrect) soundFX.playSuccess();
                        else soundFX.playPop();
                      }}
                    >
                      {opt.text}
                    </button>
                  );
                })}
              </div>

              {quizPicked !== null && !quizOptions[quizPicked].isCorrect && (
                <p
                  style={{
                    margin: 0,
                    color: 'var(--chili-red)',
                    fontSize: '0.86rem',
                    fontWeight: 600,
                  }}
                >
                  Chưa đúng lắm — hãy nhớ phần nguyên liệu còn trong tủ vẫn là
                  Tài sản và thử chọn lại nhé!
                </p>
              )}

              {quizPicked !== null && quizOptions[quizPicked].isCorrect && (
                <button
                  id="btn-finish-ch2"
                  type="button"
                  className="gbtn gbtn-green gbtn-full"
                  onClick={() => {
                    soundFX.playSuccess();
                    setPhase('free_roam');
                    setJustCompletedCh2(true);
                    setActiveModal('summary');
                  }}
                >
                  <CheckCircle2 size={18} />
                  Chuẩn bài! Nhận huy hiệu &amp; mở Chế độ Tự Do
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {activeModal === 'summary' && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {justCompletedCh2
                  ? '🏆 Hoàn Thành Chương 1 & 2!'
                  : `🏆 Chốt Sổ Ngày ${ledger.day}`}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setActiveModal(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-content">
              {justCompletedCh2 && (
                <div className="badge-celebration">
                  <div className="badge-celebration-icon">🏅</div>
                  <div>
                    <h4>Huy hiệu Chủ Quầy Khởi Nghiệp (Ch. 1–2)</h4>
                    <p>
                      Mở khóa {ledger.unlockedConcepts.length}/
                      {ACCOUNTING_GLOSSARY.length} thẻ Sổ Tay · Vốn của bạn tăng
                      từ 500k → <strong>{fmt(balanceSheet.equity.total)}</strong>!
                    </p>
                  </div>
                </div>
              )}

              <IncomeStatementPanel
                incomeStatement={incomeStatement}
                inventoryValue={balanceSheet.assets.inventory}
                inventoryUnits={inventoryUnits}
                day={ledger.day}
              />

              <div className="inventory-note-box">
                📊 Tổng đã bán: <strong>{totalLoavesSold} ổ</strong> · Nợ mẹ còn:{' '}
                <strong>{fmt(balanceSheet.liabilities.notesPayable)}</strong> ·
                Vốn ròng: <strong>{fmt(balanceSheet.equity.total)}</strong>
              </div>
            </div>
            <div className="modal-footer">
              <button
                id="btn-next-day-3d"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={handleAdvanceNextDay}
              >
                Kết chuyển lãi → Sang Ngày {ledger.day + 1}
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      <GlossaryAndJournalModal
        mode={
          activeModal === 'glossary' || activeModal === 'journal'
            ? activeModal
            : null
        }
        onClose={() => setActiveModal(null)}
        unlockedConcepts={ledger.unlockedConcepts}
        journal={ledger.journal}
      />

      <span style={{ display: 'none' }}>{Object.keys(STATIONS).length}</span>
    </div>
  );
}

export default App;
