import { BookOpen, Lock, ScrollText, X } from 'lucide-react';
import { ACCOUNTING_GLOSSARY, GAME_CONFIG } from '../config/gameConfig';
import { ACCOUNTS, type JournalEntry } from '../engine/accounting';

interface ModalProps {
  mode: 'glossary' | 'journal' | null;
  onClose: () => void;
  unlockedConcepts: string[];
  journal: JournalEntry[];
}

export function GlossaryAndJournalModal({
  mode,
  onClose,
  unlockedConcepts,
  journal,
}: ModalProps) {
  if (!mode) return null;
  const fmt = GAME_CONFIG.currency.format;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {mode === 'glossary' ? (
              <>
                <BookOpen size={20} color="#fff" />
                Sổ Tay Kế Toán ({unlockedConcepts.length}/
                {ACCOUNTING_GLOSSARY.length})
              </>
            ) : (
              <>
                <ScrollText size={20} color="#fff" />
                Sổ Nhật Ký Kép ({journal.length})
              </>
            )}
          </h3>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-content">
          {mode === 'glossary' ? (
            ACCOUNTING_GLOSSARY.map((item) => {
              const unlocked = unlockedConcepts.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`glossary-item ${unlocked ? '' : 'locked'}`}
                >
                  <div className="glossary-top">
                    <span className="glossary-term">
                      {unlocked ? item.term : 'Khái niệm chưa mở khóa'}
                    </span>
                    <span className="glossary-en">
                      {unlocked ? (
                        `Ch.${item.chapter} · ${item.englishTerm}`
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Lock size={12} /> Chương {item.chapter}
                        </span>
                      )}
                    </span>
                  </div>
                  {unlocked ? (
                    <>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>
                        {item.shortExplain}
                      </p>
                      <div className="glossary-example">
                        🥖 Ví dụ xe bánh mì: {item.banhMiExample}
                      </div>
                    </>
                  ) : (
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.84rem',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      Chơi tiếp cốt truyện để tự trải nghiệm và mở khóa thẻ này!
                    </p>
                  )}
                </div>
              );
            })
          ) : journal.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', margin: 0 }}>
              Chưa có giao dịch nào được ghi sổ. Hãy thực hiện bước đầu tiên ở xe
              bánh mì!
            </p>
          ) : (
            [...journal].reverse().map((entry) => (
              <div key={entry.id} className="journal-entry-card">
                <div className="journal-entry-head">
                  <span>
                    Ngày {entry.day} · {entry.title}
                  </span>
                  <span
                    style={{
                      fontSize: '0.76rem',
                      color: 'var(--ink-muted)',
                      fontWeight: 500,
                    }}
                  >
                    #{entry.id}
                  </span>
                </div>
                <p
                  style={{
                    margin: '0 0 8px',
                    fontSize: '0.82rem',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {entry.description}
                </p>
                <div className="journal-lines">
                  {entry.lines.map((line, idx) => (
                    <div
                      key={`${entry.id}-${idx}`}
                      className={`journal-line ${line.side}`}
                    >
                      <span>
                        {line.side === 'debit' ? 'Nợ (Dr)' : 'Có (Cr)'}{' '}
                        {ACCOUNTS[line.account].label}
                      </span>
                      <strong>{fmt(line.amount)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
