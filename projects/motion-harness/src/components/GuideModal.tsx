import React from 'react';
import { Copy, Terminal, X } from 'lucide-react';
import { COPY, Lang } from '../i18n';

interface GuideModalProps {
  lang: Lang;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ lang, onClose, onToast }) => {
  const g = COPY[lang].guide;

  const copyCmd = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      /* ignore */
    }
    onToast(`${cmd} ✓`);
  };

  return (
    <div className="mh-modal-backdrop" onClick={onClose}>
      <div
        className="mh-modal-sheet mh-grid-surface"
        style={{ width: 'min(720px, 94vw)' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button type="button" className="mh-modal-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>

        <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, letterSpacing: '0.18em', color: 'var(--orange-deep)' }}>
          {g.kicker}
        </div>
        <h2 style={{ margin: '8px 0 6px', fontSize: 22, fontWeight: 600 }}>{g.title}</h2>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.6 }}>{g.subtitle}</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 22 }}>
          {g.steps.map((st) => (
            <div
              key={st.num}
              style={{
                background: '#fff',
                border: '1px solid var(--hairline-2)',
                borderRadius: 10,
                padding: '14px 16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    fontFamily: 'var(--mono)',
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--orange-deep)',
                    background: 'rgba(255, 106, 26, 0.1)',
                    padding: '2px 7px',
                    borderRadius: 4,
                  }}
                >
                  {st.num}
                </span>
                <strong style={{ fontSize: 14.5 }}>{st.title}</strong>
              </div>
              <p style={{ margin: '8px 0 10px', fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>
                {st.desc}
              </p>
              {st.cmd && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 11px',
                    background: '#17181a',
                    color: '#ffb27a',
                    borderRadius: 6,
                    fontFamily: 'var(--mono)',
                    fontSize: 12,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, overflowX: 'auto' }}>
                    <Terminal size={13} color="#7f8085" />
                    <code>{st.cmd}</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyCmd(st.cmd!)}
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: '#e8e8e6',
                      borderRadius: 4,
                      padding: '4px 8px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11,
                      flexShrink: 0,
                    }}
                  >
                    <Copy size={11} />
                    Copy
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="nav-cta-btn" onClick={onClose}>
            {g.close}
          </button>
        </div>
      </div>
    </div>
  );
};
