import {
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Coins,
  Lightbulb,
  ReceiptText,
  RotateCcw,
  Scale,
  ScrollText,
  Settings,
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
  const [cardDismissed, setCardDismissed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSellingRush, setIsSellingRush] = useState(false);
  const [carryingBag, setCarryingBag] = useState(false);

  const [buyQty, setBuyQty] = useState<number>(60);
  const [boughtQtyDay1, setBoughtQtyDay1] = useState<number>(0);
  const [totalLoavesSold, setTotalLoavesSold] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<number>(
    GAME_CONFIG.economy.defaultSellingPrice,
  );
  const [repayAmount, setRepayAmount] = useState<number>(100);
  const [justCompletedCh2, setJustCompletedCh2] = useState<boolean>(false);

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

  const weatherShortTag = useMemo(() => {
    const pct = Math.round((currentWeather.demandMultiplier - 1) * 100);
    if (pct > 0) return `+${pct}% khách`;
    if (pct < 0) return `${pct}% khách`;
    return 'Khách đều';
  }, [currentWeather]);

  const balanceSheet = useMemo(() => getBalanceSheet(ledger), [ledger]);
  const incomeStatement = useMemo(() => getIncomeStatement(ledger), [ledger]);
  const inventoryUnits = useMemo(() => getTotalInventoryUnits(ledger), [ledger]);
  const demandPreview = useMemo(
    () => estimateDemand(sellingPrice, currentWeather),
    [sellingPrice, currentWeather],
  );

  useEffect(() => {
    document.title = `${GAME_CONFIG.title} · 3D`;
  }, []);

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
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeModal) setActiveModal(null);
        else if (settingsOpen) setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, settingsOpen]);

  const reserveCash =
    phase === 'ch1_buy_stock' || phase === 'ch1_open_sales' ? rentPerDay : 0;
  const maxBuyQty = Math.min(
    80,
    Math.floor(Math.max(0, ledger.balances.cash - reserveCash) / unitCost),
  );
  const clampedBuyQty = Math.min(buyQty, Math.max(0, maxBuyQty));

  const needsEmergencyLoan =
    phase === 'free_roam' &&
    inventoryUnits === 0 &&
    ledger.balances.cash < unitCost * 5;

  const questInfo = useMemo<{
    target: StationId | null;
    label: string;
    progressPct: number;
  }>(() => {
    switch (phase) {
      case 'ch1_invest':
        return {
          target: 'cart',
          label: 'Bỏ 500k vốn vào Xe Bánh',
          progressPct: 15,
        };
      case 'ch1_loan':
        return {
          target: 'mom',
          label: 'Qua Nhà Mẹ vay 500k',
          progressPct: 35,
        };
      case 'ch1_buy_stock':
        return {
          target: 'baker',
          label: 'Qua Lò Bác Tư nhập bánh',
          progressPct: 55,
        };
      case 'ch1_open_sales':
        return {
          target: 'cart',
          label: 'Về Xe Bánh mở bán ngay',
          progressPct: 75,
        };
      case 'ch2_pay_opex':
        return {
          target: 'landlady',
          label: 'Qua Cô Chủ Hẻm trả 50k',
          progressPct: 90,
        };
      case 'ch2_quiz':
        return {
          target: 'cart',
          label: 'Đố nhanh nhận huy hiệu Ch. 1–2',
          progressPct: 95,
        };
      default:
        if (needsEmergencyLoan) {
          return {
            target: 'mom',
            label: 'Hết vốn! Qua Nhà Mẹ vay 300k',
            progressPct: 100,
          };
        }
        return {
          target: inventoryUnits < 15 ? 'baker' : 'cart',
          label:
            inventoryUnits < 15
              ? 'Tủ sắp hết · Qua Lò Bác Tư nhập'
              : 'Về Xe Bánh mở bán ngày mới',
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
    setSettingsOpen(false);
    setCardDismissed(false);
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
    setCardDismissed(false);
  };

  const handleNearbyChange = useCallback((st: StationId | null) => {
    setNearbyStation(st);
    setCardDismissed(false);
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
    setCardDismissed(false);
    setSettingsOpen(false);
    void st;
  }, []);

  // ==================== ACTIONS ====================
  const handleCh1Invest = () => {
    const amount = GAME_CONFIG.economy.startingOwnerCapital;
    let next = investOwnerCapital(ledger, amount);
    next = unlockConcepts(next, ['assets', 'balance-sheet']);
    setLedger(next);
    soundFX.playCoin();
    worldRef.current?.spawnFloatingPop('cart', `+${fmt(amount)}`, 'coin');
    showToast(`🪙 Đã góp ${fmt(amount)} vốn!`);
    pushAha(
      `Tiền mặt +${fmt(amount)} = Vốn ban đầu +${fmt(amount)}`,
      'Hai bên Đĩa Cân luôn bằng nhau. Giờ qua Nhà Mẹ vay thêm vốn!',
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
    showToast(`🤝 Đã vay mẹ ${fmt(amount)}!`);
    pushAha(
      `Tiền mặt +${fmt(amount)} = Nợ vay +${fmt(amount)}`,
      'Cầm 1.000k: một nửa của bạn, một nửa nợ mẹ.',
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
    showToast(`🤝 Đã vay nóng mẹ ${fmt(amount)}!`);
    pushAha(
      `Vay bổ sung +${fmt(amount)}`,
      'Tiền mặt và Nợ vay cùng tăng thêm 300k.',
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
    showToast(`🥖 Đã nhập ${qtyToBuy} phần (${fmt(totalCost)})!`);
    pushAha(
      `Tiền mặt -${fmt(totalCost)} → Tồn kho +${fmt(totalCost)}`,
      'Chưa hề lỗ! Tiền chỉ đổi thành bánh & pate trong tủ.',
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
    setSettingsOpen(false);
    soundFX.playPop();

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
        showToast(`🎉 Bán ${sim.totalSold} ổ · Thu ${fmt(revenue)}!`);
        pushAha(
          `Bán ${sim.totalSold} ổ · Thu ${fmt(revenue)} · Giá vốn ${fmt(cogs)}`,
          'Sang Chương 2! Qua Cô Chủ Hẻm trả 50k tiền chỗ.',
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
          `✅ Bán ${sim.totalSold} ổ · Lãi ${pnl.netProfit >= 0 ? '+' : ''}${fmt(pnl.netProfit)}`,
        );
        pushAha(
          `Ngày ${nextLedger.day}: Bán ${sim.totalSold} ổ · Lãi ${pnl.netProfit >= 0 ? '+' : ''}${fmt(pnl.netProfit)}`,
          'Mở Phiếu Lãi Lỗ hoặc sang ngày mới nhé!',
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
    showToast(`🧾 Đã trả 50k · Lãi ròng ${net >= 0 ? '+' : ''}${fmt(net)}!`);
    pushAha(
      `Lãi ròng ${net >= 0 ? '+' : ''}${fmt(net)} → Vốn chủ sở hữu`,
      'Hoàn thành câu đố nhanh để nhận huy hiệu Chương 1–2!',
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
        ? '🎉 Đã trả sạch nợ mẹ!'
        : `💸 Trả mẹ ${fmt(safeAmt)} · Còn nợ ${fmt(next.balances.notesPayable)}`,
    );
    pushAha(
      `Trả nợ mẹ ${fmt(safeAmt)}`,
      next.balances.notesPayable === 0
        ? 'Bạn đã trả sạch nợ cho mẹ!'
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
    showToast(`☀️ Sang Ngày ${closed.day}!`);
    pushAha(
      `Ngày ${closed.day} · Lãi cũ → Lãi giữ lại`,
      'Thời tiết mới đã cập nhật!',
      ['retainedEarnings', 'netProfit'],
    );
  };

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

  // Whether the contextual station card is visibly expanded right now
  const isContextCardOpen =
    phase !== 'title' && (isSellingRush || (nearbyStation !== null && !cardDismissed));

  // Render ultra-clean, zero-duplication contextual card
  const renderContextCard = () => {
    if (phase === 'title') return null;

    if (isSellingRush) {
      return (
        <div className="context-card">
          <div className="context-head" style={{ paddingRight: 0 }}>
            <div className="portrait-frame">
              <img src={portraitPlayer} alt="Chủ xe bánh mì" />
            </div>
            <div>
              <div className="context-speaker">Đang mở bán</div>
              <h3 className="context-title">Khách đang xếp hàng mua bánh...</h3>
              <p className="context-dialogue">
                Giá <strong>{fmt(sellingPrice)}/ổ</strong> · {currentWeather.emoji}{' '}
                {currentWeather.label}
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (!nearbyStation) return null;

    if (cardDismissed) {
      const st = STATIONS[nearbyStation];
      return (
        <button
          type="button"
          className="reopen-card-pill"
          onClick={() => {
            soundFX.playPop();
            setCardDismissed(false);
          }}
        >
          <span>{st.badgeIcon}</span>
          <span>Mở {st.name}</span>
        </button>
      );
    }

    const closeBtn = (
      <button
        type="button"
        className="context-dismiss-btn"
        aria-label="Thu gọn thẻ để đi dạo"
        onClick={() => {
          soundFX.playPop();
          setCardDismissed(true);
        }}
      >
        <X size={15} />
      </button>
    );

    // 1. MOM'S HOUSE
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
            <div className="context-head-copy">
              <div className="context-speaker">🏠 Nhà Mẹ</div>
              <h3 className="context-title">
                {canLoan
                  ? 'Vay mẹ 500k làm vốn'
                  : needsEmergencyLoan
                    ? 'Mẹ cho vay nóng 300k'
                    : ledger.balances.notesPayable > 0
                      ? `Nợ mẹ còn ${fmt(ledger.balances.notesPayable)}`
                      : 'Đã trả sạch nợ mẹ!'}
              </h3>
              <p className="context-dialogue">
                {canLoan
                  ? '“Ký giấy vay 500k, bán có lời trả mẹ nha con!”'
                  : needsEmergencyLoan
                    ? '“Cầm tạm 300k nhập bánh tiếp nha con!”'
                    : ledger.balances.notesPayable > 0
                      ? '“Dư tiền mặt thì trả dần cho mẹ cũng được.”'
                      : '“Giỏi quá, tự đứng vững rồi đó con!”'}
              </p>
            </div>
            {closeBtn}
          </div>

          {canLoan && (
            <div className="context-actions">
              <button
                id="btn-ch1-loan"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={handleCh1Loan}
              >
                <Coins size={17} />
                Ký giấy vay {fmt(GAME_CONFIG.economy.startingMomLoan)}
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
                <Coins size={17} />
                Vay nóng 300k
              </button>
            </div>
          )}

          {canRepay && !needsEmergencyLoan && maxRepay >= 50 && (
            <>
              <div className="context-controls">
                <div className="slider-row">
                  <span>Trả bớt nợ</span>
                  <span className="slider-val">
                    {fmt(Math.max(50, effectiveRepay))}
                  </span>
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

    // 2. BÁC TƯ'S BAKERY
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
              <img src={portraitBaker} alt="Bác Tư" />
            </div>
            <div className="context-head-copy">
              <div className="context-speaker">🥐 Lò Bác Tư · {fmt(unitCost)}/phần</div>
              <h3 className="context-title">Nhập bánh mì &amp; nhân</h3>
              <p className="context-dialogue">
                {canBuyNow && maxBuyQty >= 5
                  ? '“Bánh nóng giòn rụm! Cháu lấy bao nhiêu phần?”'
                  : canBuyNow
                    ? '“Không đủ tiền mặt nhập thêm (cần chừa 50k tiền chỗ).”'
                    : '“Gom đủ vốn rồi quay lại lấy bánh nhé cháu!”'}
              </p>
            </div>
            {closeBtn}
          </div>

          {canBuyNow && maxBuyQty >= 5 && (
            <>
              <div className="context-controls">
                <div className="slider-row">
                  <span>Số lượng</span>
                  <span className="slider-val">
                    {qtyToUse} phần · {fmt(qtyToUse * unitCost)}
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
                  <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}
        </div>
      );
    }

    // 3. LANDLADY
    if (nearbyStation === 'landlady') {
      const needsOpex = phase === 'ch2_pay_opex';
      return (
        <div className="context-card">
          <div className="context-head">
            <div className="portrait-frame">
              <img src={portraitLandlady} alt="Cô Chủ Hẻm" />
            </div>
            <div className="context-head-copy">
              <div className="context-speaker">📋 Cô Chủ Hẻm</div>
              <h3 className="context-title">
                {needsOpex ? 'Trả 50k tiền chỗ & than' : 'Phí góc vỉa hè'}
              </h3>
              <p className="context-dialogue">
                {needsOpex
                  ? `“Bán được ${soldDay1} ổ đắt ghê! Gửi cô 50k chỗ đứng nhé.”`
                  : '“Từ Ngày 2 cô tự gạch 50k mỗi khi cháu bán xong!”'}
              </p>
            </div>
            {closeBtn}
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
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
      );
    }

    // 4. BÁNH MÌ CART (ZERO DUPLICATION!)
    const canSell =
      (phase === 'ch1_open_sales' || phase === 'free_roam') &&
      inventoryUnits > 0;

    return (
      <div className="context-card">
        <div className="context-head">
          <div className="portrait-frame">
            <img src={portraitPlayer} alt="Chủ xe bánh mì" />
          </div>
          <div className="context-head-copy">
            <div className="context-speaker">
              🥖 Xe Bánh · {currentWeather.emoji} {weatherShortTag}
            </div>
            <h3 className="context-title">
              {phase === 'ch1_invest'
                ? 'Đập heo đất lấy 500k!'
                : phase === 'ch2_quiz'
                  ? 'Đố nhanh Ch. 1–2!'
                  : canSell
                    ? 'Đặt giá & mở tủ kính'
                    : phase === 'ch1_loan'
                      ? 'Thiếu vốn nhập hàng'
                      : phase === 'ch1_buy_stock' || inventoryUnits === 0
                        ? 'Tủ đang trống'
                        : 'Chờ trả 50k chỗ ngồi'}
            </h3>
            {!canSell && (
              <p className="context-dialogue">
                {phase === 'ch1_invest'
                  ? 'Bỏ 500k tiền tiết kiệm vào hộp tiền xe bánh.'
                  : phase === 'ch1_loan'
                    ? 'Qua Nhà Mẹ bên trái vay thêm 500k nhé!'
                    : phase === 'ch1_buy_stock' || inventoryUnits === 0
                      ? 'Lên Lò Bác Tư nhập nguyên liệu trước.'
                      : phase === 'ch2_pay_opex'
                        ? `Vừa bán ${soldDay1} ổ (${fmt(incomeStatement.salesRevenue)}). Qua Cô Chủ Hẻm trả 50k!`
                        : 'Trả lời 1 câu để nhận huy hiệu Chương 1–2.'}
              </p>
            )}
          </div>
          {closeBtn}
        </div>

        {phase === 'ch1_invest' && (
          <div className="context-actions">
            <button
              id="btn-ch1-invest"
              type="button"
              className="gbtn gbtn-green gbtn-full"
              onClick={handleCh1Invest}
            >
              <Coins size={17} />
              Bỏ {fmt(GAME_CONFIG.economy.startingOwnerCapital)} vào hộp tiền
            </button>
          </div>
        )}

        {canSell && (
          <>
            <div className="context-controls">
              <div className="slider-row">
                <span>
                  Giá {fmt(sellingPrice)}/ổ · Lãi +{fmt(sellingPrice - unitCost)}
                </span>
                <span className="slider-val">
                  ~{demandPreview.min}–{demandPreview.max} ổ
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
                <Store size={17} />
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
              <Award size={17} />
              Mở câu đố nhanh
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

      {/* TITLE SCREEN OVERLAY */}
      {phase === 'title' && (
        <div className="title-overlay">
          <section className="title-banner-card">
            <div className="title-avatar-hero">
              <img src={portraitPlayer} alt="Chủ xe bánh mì" />
            </div>
            <span className="title-pill-badge">
              <Sparkles size={13} />
              3D · KẾ TOÁN VỈA HÈ
            </span>
            <h1 className="title-game-name">{GAME_CONFIG.title}</h1>
            <p className="title-game-sub">
              Điều khiển nhân vật 3D đi vay mẹ, nhập bánh, đón khách &amp; làm
              chủ 3 bảng tài chính.
            </p>
            <div className="context-actions" style={{ width: '100%' }}>
              <button
                id="btn-start-new"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={startNewGame}
              >
                CHƠI NGAY!
                <ArrowRight size={18} />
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

      {/* CLEAN 2-ROW HEADER + HUD */}
      {phase !== 'title' && (
        <div className="hud-layer">
          <div className="hud-top-area">
            {/* ROW 1: 3 COMPACT RESOURCES + 1 SETTINGS GEAR */}
            <div className="hud-top-bar">
              <div className="resource-group">
                <div className="res-pill cash-pill" title="Tiền mặt">
                  <span className="res-icon-badge">🪙</span>
                  <span>{fmt(balanceSheet.assets.cash)}</span>
                </div>
                <div className="res-pill" title="Số phần trong tủ">
                  <span className="res-icon-badge">🥖</span>
                  <span>{inventoryUnits}</span>
                </div>
                <div className="res-pill" title="Vốn chủ sở hữu">
                  <span className="res-icon-badge">⚖️</span>
                  <span>{fmt(balanceSheet.equity.total)}</span>
                </div>
              </div>

              <button
                id="btn-settings-menu"
                type="button"
                className="hud-sq-btn"
                aria-label="Cài đặt"
                onClick={() => {
                  soundFX.playPop();
                  setSettingsOpen((o) => !o);
                }}
              >
                <Settings size={19} />
              </button>

              {settingsOpen && (
                <div className="settings-popover" role="menu">
                  <button
                    id="btn-camera-angle"
                    type="button"
                    className="settings-item"
                    onClick={() => {
                      soundFX.playPop();
                      worldRef.current?.cycleCameraPreset();
                      setSettingsOpen(false);
                    }}
                  >
                    <Camera size={16} />
                    <span>Đổi góc camera 3D</span>
                  </button>
                  <button
                    type="button"
                    className="settings-item"
                    onClick={() => {
                      toggleSound();
                      setSettingsOpen(false);
                    }}
                  >
                    {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                    <span>Âm thanh: {soundEnabled ? 'Bật' : 'Tắt'}</span>
                  </button>
                  <button
                    id="btn-reset-game"
                    type="button"
                    className="settings-item danger"
                    onClick={startNewGame}
                  >
                    <RotateCcw size={16} />
                    <span>Chơi lại từ đầu</span>
                  </button>
                </div>
              )}
            </div>

            {/* ROW 2: UNIFIED SINGLE-LINE MISSION BAR */}
            <div className="mission-bar-wrap">
              <button
                id="btn-quest-go"
                type="button"
                className="unified-quest-bar"
                onClick={() => {
                  soundFX.playPop();
                  setSettingsOpen(false);
                  if (phase === 'ch2_quiz') {
                    setActiveModal('quiz');
                  } else if (questInfo.target) {
                    worldRef.current?.walkToStation(questInfo.target);
                  }
                }}
              >
                <span className="quest-day-tag">
                  {currentWeather.emoji} N.{ledger.day}
                </span>
                <span className="quest-text">{questInfo.label}</span>
                <span className="quest-go-pill">Đi →</span>
                <span className="quest-progress-track">
                  <span
                    className="quest-progress-fill"
                    style={{ width: `${questInfo.progressPct}%` }}
                  />
                </span>
              </button>

              {toastMsg && (
                <div className="game-toast" role="status">
                  {toastMsg}
                </div>
              )}
            </div>
          </div>

          {/* SINGLE COMPACT AHA BADGE TUCKED UNDER HEADER */}
          {lastAha && (
            <div className="hud-aha-anchor">
              <button
                id="btn-side-aha"
                type="button"
                className="float-aha-btn"
                onClick={() => {
                  soundFX.playPop();
                  setHasUnreadAha(false);
                  setActiveModal('aha');
                }}
              >
                {hasUnreadAha && <span className="notify-dot">!</span>}
                <Lightbulb size={18} />
                <span>AHA!</span>
              </button>
            </div>
          )}

          {/* JOYSTICK: AUTO-HIDES WHEN CONTEXT CARD IS OPEN SO IT NEVER OVERLAPS */}
          <div
            className={`joystick-wrap ${isContextCardOpen ? 'hidden-for-card' : ''}`}
          >
            <VirtualJoystick vectorRef={joystickRef} />
            <span className="joystick-hint">Kéo đi</span>
          </div>

          {/* BOTTOM STACK: COMPACT CARD + 5 UNIFORM DOCK BUTTONS */}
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
                <Scale size={19} />
                <span>Đĩa Cân</span>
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
                <ReceiptText size={19} />
                <span>Lãi Lỗ</span>
              </button>

              <button
                id="dock-home-cart"
                type="button"
                className="dock-btn home-btn"
                onClick={() => {
                  soundFX.playPop();
                  setCardDismissed(false);
                  worldRef.current?.walkToStation('cart');
                }}
              >
                <span style={{ fontSize: '1.25rem', lineHeight: 1 }}>🥖</span>
                <span>Xe Bánh</span>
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
                <span className="dock-count-badge">
                  {ledger.unlockedConcepts.length}
                </span>
                <BookOpen size={19} />
                <span>Sổ Tay</span>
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
                <ScrollText size={19} />
                <span>Sổ Kép</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* ==================== MODALS ==================== */}
      {activeModal === 'balance' && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>⚖️ Đĩa Cân (Bảng Cân Đối)</h3>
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
              <h3>🧾 Phiếu Lãi Lỗ</h3>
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
            style={{ maxWidth: 440 }}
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
                  fontSize: '1.15rem',
                }}
              >
                {lastAha.title}
              </h4>
              <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
                {lastAha.body}
              </p>
              <div className="context-actions" style={{ marginTop: 4 }}>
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
                Sáng nay mua{' '}
                <strong>{fmt(boughtQtyDay1 * unitCost)}</strong> nguyên liệu,
                sao mục <em>Giá vốn (COGS)</em> chỉ trừ{' '}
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
                    fontSize: '0.84rem',
                    fontWeight: 600,
                  }}
                >
                  Chưa đúng — hàng còn trong tủ vẫn là Tài sản, chọn lại nhé!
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
                  Nhận huy hiệu &amp; mở Chế độ Tự Do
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
                    <h4>Huy hiệu Chủ Quầy Khởi Nghiệp</h4>
                    <p>
                      Mở khóa {ledger.unlockedConcepts.length}/
                      {ACCOUNTING_GLOSSARY.length} thẻ · Vốn tăng từ 500k →{' '}
                      <strong>{fmt(balanceSheet.equity.total)}</strong>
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
                Đã bán: <strong>{totalLoavesSold} ổ</strong> · Nợ mẹ:{' '}
                <strong>{fmt(balanceSheet.liabilities.notesPayable)}</strong> ·
                Vốn: <strong>{fmt(balanceSheet.equity.total)}</strong>
              </div>
            </div>
            <div className="modal-footer">
              <button
                id="btn-next-day-3d"
                type="button"
                className="gbtn gbtn-green gbtn-full"
                onClick={handleAdvanceNextDay}
              >
                Sang Ngày {ledger.day + 1}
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
