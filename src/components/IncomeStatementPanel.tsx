import { GAME_CONFIG } from '../config/gameConfig';
import type { IncomeStatement } from '../engine/accounting';

interface IncomeStatementPanelProps {
  incomeStatement: IncomeStatement;
  inventoryValue: number;
  inventoryUnits: number;
  day: number;
}

export function IncomeStatementPanel({
  incomeStatement,
  inventoryValue,
  inventoryUnits,
  day,
}: IncomeStatementPanelProps) {
  const fmt = GAME_CONFIG.currency.format;
  const rev = incomeStatement.totalRevenue;

  const cogsPct = rev > 0 ? Math.min(100, (incomeStatement.cogs / rev) * 100) : 0;
  const opexPct =
    rev > 0
      ? Math.min(100 - cogsPct, (incomeStatement.totalExpenses / rev) * 100)
      : 0;
  const netPct = rev > 0 ? Math.max(0, 100 - cogsPct - opexPct) : 0;

  return (
    <div className="studio-body">
      <div className="receipt-sheet">
        <div className="receipt-header">
          <h3>Phiếu Lãi Lỗ · Ngày {day}</h3>
          <p>{GAME_CONFIG.title}</p>
        </div>

        <div className="pnl-row">
          <span>Doanh thu</span>
          <span className="bs-amount">{fmt(incomeStatement.salesRevenue)}</span>
        </div>

        <div className="pnl-row">
          <span>(−) Giá vốn (COGS)</span>
          <span className="bs-amount negative">
            {incomeStatement.cogs > 0 ? `-${fmt(incomeStatement.cogs)}` : '0k'}
          </span>
        </div>

        <div className="pnl-row subtotal">
          <span>
            (=) Lãi gộp{' '}
            {rev > 0 && (
              <small style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
                ({incomeStatement.grossMarginPct}%)
              </small>
            )}
          </span>
          <span className="bs-amount">{fmt(incomeStatement.grossProfit)}</span>
        </div>

        <div className="pnl-row">
          <span>(−) Chi phí vận hành</span>
          <span className="bs-amount negative">
            {incomeStatement.totalExpenses > 0
              ? `-${fmt(incomeStatement.totalExpenses)}`
              : '0k'}
          </span>
        </div>

        <div
          className={`pnl-row net ${incomeStatement.netProfit < 0 ? 'loss' : ''}`}
        >
          <span>
            (=) Lãi ròng{' '}
            {rev > 0 && <small>({incomeStatement.netMarginPct}%)</small>}
          </span>
          <span className="bs-amount">
            {incomeStatement.netProfit > 0 ? '+' : ''}
            {fmt(incomeStatement.netProfit)}
          </span>
        </div>

        {rev > 0 && (
          <div className="margin-bar-wrap">
            <div className="margin-bar" aria-label="Cơ cấu doanh thu">
              <div className="margin-seg-cogs" style={{ width: `${cogsPct}%` }} />
              <div className="margin-seg-opex" style={{ width: `${opexPct}%` }} />
              <div className="margin-seg-net" style={{ width: `${netPct}%` }} />
            </div>
            <div className="margin-legend">
              <span>
                <i className="legend-dot" style={{ background: '#d9823b' }} />
                Giá vốn ({Math.round(cogsPct)}%)
              </span>
              <span>
                <i className="legend-dot" style={{ background: '#c7513d' }} />
                Chi phí ({Math.round(opexPct)}%)
              </span>
              <span>
                <i className="legend-dot" style={{ background: '#2f8b57' }} />
                Lãi ròng ({Math.round(netPct)}%)
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="inventory-note-box">
        Tủ mát còn <strong>{inventoryUnits} phần ({fmt(inventoryValue)})</strong>{' '}
        → vẫn nằm bên <strong>Tài sản</strong>, không trừ vào lãi hôm nay.
      </div>
    </div>
  );
}
