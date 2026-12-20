import { CheckCircle2 } from 'lucide-react';
import { GAME_CONFIG } from '../config/gameConfig';
import type { BalanceSheet } from '../engine/accounting';

interface BalanceScalePanelProps {
  balanceSheet: BalanceSheet;
  inventoryUnits: number;
  pulseKey: number;
  changedKeys: string[];
}

export function BalanceScalePanel({
  balanceSheet,
  inventoryUnits,
  pulseKey,
  changedKeys,
}: BalanceScalePanelProps) {
  const fmt = GAME_CONFIG.currency.format;
  const isChanged = (key: string) => changedKeys.includes(key);

  return (
    <div className="studio-body">
      {/* Animated Brass Balance Scale */}
      <div className="scale-stage">
        <svg
          className="scale-svg"
          viewBox="0 0 340 132"
          role="img"
          aria-label="Đĩa cân kế toán: Tài sản luôn bằng Nợ cộng Vốn"
        >
          <rect x="122" y="114" width="96" height="10" rx="5" fill="#6b4423" />
          <rect x="164" y="34" width="12" height="82" rx="4" fill="#8b5a2b" />
          <circle
            cx="170"
            cy="34"
            r="9"
            fill="#d98b2b"
            stroke="#5e3a1a"
            strokeWidth="2.5"
          />

          <g key={pulseKey} className={`scale-beam ${pulseKey > 0 ? 'wobble' : ''}`}>
            <line
              x1="56"
              y1="44"
              x2="284"
              y2="44"
              stroke="#5e3a1a"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle
              cx="170"
              cy="44"
              r="6"
              fill="#fffdf8"
              stroke="#5e3a1a"
              strokeWidth="2.5"
            />

            {/* Left pan: Assets */}
            <line x1="66" y1="44" x2="46" y2="86" stroke="#8b5a2b" strokeWidth="2" />
            <line x1="66" y1="44" x2="86" y2="86" stroke="#8b5a2b" strokeWidth="2" />
            <path
              d="M34 86 Q66 106 98 86 Z"
              fill="#e59a38"
              stroke="#7c4716"
              strokeWidth="2"
            />
            <text
              x="66"
              y="78"
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
              fill="#2a1c14"
            >
              {fmt(balanceSheet.assets.total)}
            </text>
            <text
              x="66"
              y="112"
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#5e4738"
            >
              TÀI SẢN
            </text>

            {/* Right pan: Liabilities + Equity */}
            <line x1="274" y1="44" x2="254" y2="86" stroke="#8b5a2b" strokeWidth="2" />
            <line x1="274" y1="44" x2="294" y2="86" stroke="#8b5a2b" strokeWidth="2" />
            <path
              d="M242 86 Q274 106 306 86 Z"
              fill="#3a9660"
              stroke="#1f5e39"
              strokeWidth="2"
            />
            <text
              x="274"
              y="78"
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
              fill="#2a1c14"
            >
              {fmt(balanceSheet.totalLiabilitiesAndEquity)}
            </text>
            <text
              x="274"
              y="112"
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#5e4738"
            >
              NỢ + VỐN
            </text>
          </g>
        </svg>

        <div className="balance-status-pill">
          <CheckCircle2 size={14} />
          <span>
            {balanceSheet.isBalanced
              ? 'Cân bằng: Tài sản = Nợ + Vốn'
              : 'Đang lệch sổ'}
          </span>
        </div>
      </div>

      {/* Two-column Balance Sheet */}
      <div className="bs-columns">
        <div className="bs-side">
          <div className="bs-side-header">Tài sản</div>
          <div className="bs-rows">
            <div className={`bs-row ${isChanged('cash') ? 'changed' : ''}`}>
              <span>Tiền mặt</span>
              <span className="bs-amount">{fmt(balanceSheet.assets.cash)}</span>
            </div>

            <div className={`bs-row ${isChanged('inventory') ? 'changed' : ''}`}>
              <div>
                <span>Tồn kho</span>
                <span className="bs-row-sub">{inventoryUnits} phần trong tủ</span>
              </div>
              <span className="bs-amount">{fmt(balanceSheet.assets.inventory)}</span>
            </div>
          </div>
          <div className="bs-total">
            <span>Tổng Tài sản</span>
            <span>{fmt(balanceSheet.assets.total)}</span>
          </div>
        </div>

        <div className="bs-side">
          <div className="bs-side-header">Nợ &amp; Vốn</div>
          <div className="bs-rows">
            <div className="bs-section-label">Nợ phải trả</div>
            <div className={`bs-row ${isChanged('notesPayable') ? 'changed' : ''}`}>
              <span>Giấy vay mẹ</span>
              <span className="bs-amount">
                {fmt(balanceSheet.liabilities.notesPayable)}
              </span>
            </div>

            <div className="bs-section-label">Vốn chủ sở hữu</div>
            <div className={`bs-row ${isChanged('ownerCapital') ? 'changed' : ''}`}>
              <span>Vốn ban đầu</span>
              <span className="bs-amount">
                {fmt(balanceSheet.equity.ownerCapital)}
              </span>
            </div>

            {balanceSheet.equity.retainedEarnings !== 0 && (
              <div
                className={`bs-row ${isChanged('retainedEarnings') ? 'changed' : ''}`}
              >
                <span>Lãi giữ lại</span>
                <span
                  className={`bs-amount ${
                    balanceSheet.equity.retainedEarnings >= 0
                      ? 'positive'
                      : 'negative'
                  }`}
                >
                  {fmt(balanceSheet.equity.retainedEarnings)}
                </span>
              </div>
            )}

            <div className={`bs-row ${isChanged('netProfit') ? 'changed' : ''}`}>
              <span>Lãi/Lỗ hôm nay</span>
              <span
                className={`bs-amount ${
                  balanceSheet.equity.currentPeriodEarnings > 0
                    ? 'positive'
                    : balanceSheet.equity.currentPeriodEarnings < 0
                      ? 'negative'
                      : ''
                }`}
              >
                {balanceSheet.equity.currentPeriodEarnings > 0 ? '+' : ''}
                {fmt(balanceSheet.equity.currentPeriodEarnings)}
              </span>
            </div>
          </div>
          <div className="bs-total">
            <span>Tổng Nợ + Vốn</span>
            <span>{fmt(balanceSheet.totalLiabilitiesAndEquity)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
