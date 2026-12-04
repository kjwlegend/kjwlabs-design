import React from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { COPY, Lang } from '../i18n';

interface LabPassModalProps {
  lang: Lang;
  onClose: () => void;
  onToast: (msg: string) => void;
}

/** Deterministic offline procedural QR matrix with Klein Blue central focal square */
const ProceduralQR: React.FC<{ seed: number; accent: string }> = ({ seed, accent }) => {
  const size = 21;
  const cells: { x: number; y: number }[] = [];

  const isFinder = (r: number, c: number) => {
    const inBox = (br: number, bc: number) => r >= br && r < br + 7 && c >= bc && c < bc + 7;
    return inBox(0, 0) || inBox(0, size - 7) || inBox(size - 7, 0);
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) {
        const lr = r >= size - 7 ? r - (size - 7) : r;
        const lc = c >= size - 7 ? c - (size - 7) : c;
        const border = lr === 0 || lr === 6 || lc === 0 || lc === 6;
        const core = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
        if (border || core) cells.push({ x: c, y: r });
      } else {
        const h = Math.sin((r * 31 + c * 17 + seed * 97) * 12.9898) * 43758.5453;
        if (h - Math.floor(h) > 0.48) cells.push({ x: c, y: r });
      }
    }
  }

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#ffffff" />
      {cells.map((pt, i) => (
        <rect
          key={i}
          x={pt.x}
          y={pt.y}
          width={1}
          height={1}
          fill={pt.x >= 9 && pt.x <= 11 && pt.y >= 9 && pt.y <= 11 ? accent : '#14171f'}
        />
      ))}
    </svg>
  );
};

export const LabPassModal: React.FC<LabPassModalProps> = ({ lang, onClose, onToast }) => {
  const p = COPY[lang].labPass;

  const copyText = async (val: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      /* ignore */
    }
    onToast(msg);
  };

  return (
    <div className="kjw-modal-backdrop" onClick={onClose}>
      <div
        className="kjw-modal-sheet kjw-grid-surface"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button type="button" className="kjw-modal-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>

        <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, letterSpacing: '0.18em', color: 'var(--klein-deep)' }}>
          {p.kicker}
        </div>
        <h2 style={{ margin: '8px 0 6px', fontSize: 22, fontWeight: 600 }}>{p.title}</h2>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>{p.subtitle}</p>

        <div className="tickets-grid">
          {/* Card 1: GitHub Repo */}
          <div className="ticket-card" style={{ '--ticket-accent': '#14171f' } as React.CSSProperties}>
            <div className="ticket-head">
              <div>
                <div style={{ fontSize: 17, fontWeight: 600 }}>GitHub</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{p.githubSub}</div>
              </div>
              <span className="ticket-stamp">LAB 07</span>
            </div>
            <div className="ticket-qr-wrap">
              <ProceduralQR seed={13} accent="#2457ff" />
            </div>
            <div style={{ fontSize: 11, color: 'var(--faint)', textAlign: 'center' }}>{p.githubHint}</div>
            <div className="ticket-perforation" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--faint)', marginBottom: 10 }}>
              <span>KJW Labs Design</span>
              <span style={{ color: '#14171f' }}>SOURCE</span>
            </div>
            <button
              type="button"
              className="ticket-btn-primary"
              onClick={() => copyText('github.com/kjwlabs/web-explorations-lab', 'github.com/kjwlabs/web-explorations-lab ✓')}
            >
              {p.githubPrimary}
            </button>
            <button
              type="button"
              className="ticket-btn-secondary"
              onClick={() => copyText('projects/kjw-labs-design/', 'projects/kjw-labs-design/ ✓')}
            >
              {p.githubSecondary}
            </button>
          </div>

          {/* Card 2: Collaboration Email */}
          <div className="ticket-card" style={{ '--ticket-accent': '#2457ff' } as React.CSSProperties}>
            <div className="ticket-head">
              <div>
                <div style={{ fontSize: 17, fontWeight: 600 }}>Studio Mail</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{p.mailSub}</div>
              </div>
              <span className="ticket-stamp">PASS 07</span>
            </div>
            <div className="ticket-qr-wrap">
              <ProceduralQR seed={24} accent="#2457ff" />
            </div>
            <div style={{ fontSize: 11, color: 'var(--faint)', textAlign: 'center' }}>{p.mailHint}</div>
            <div className="ticket-perforation" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--faint)', marginBottom: 10 }}>
              <span>KJW Labs Design</span>
              <span style={{ color: '#2457ff' }}>DIRECT</span>
            </div>
            <button
              type="button"
              className="ticket-btn-primary"
              onClick={() => copyText('hello@kjwlabs.design', 'hello@kjwlabs.design ✓')}
            >
              <span>{p.mailPrimary}</span>
              <ArrowUpRight size={13} />
            </button>
            <button
              type="button"
              className="ticket-btn-secondary"
              onClick={() => copyText('KJW-LAB-07 // Spatial Web & Shader Brief', 'Brief Template ✓')}
            >
              {p.mailSecondary}
            </button>
          </div>

          {/* Card 3: Lab Session Pass */}
          <div className="ticket-card" style={{ '--ticket-accent': '#163ec9' } as React.CSSProperties}>
            <div className="ticket-head">
              <div>
                <div style={{ fontSize: 17, fontWeight: 600 }}>Lab Session</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{p.sessionSub}</div>
              </div>
              <span className="ticket-stamp">ADMIT ONE</span>
            </div>
            <div className="ticket-qr-wrap">
              <ProceduralQR seed={57} accent="#2457ff" />
            </div>
            <div style={{ fontSize: 11, color: 'var(--faint)', textAlign: 'center', fontFamily: 'var(--mono)' }}>
              {p.sessionExpiry}
            </div>
            <div className="ticket-perforation" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--faint)', marginBottom: 10 }}>
              <span>KJW Labs Design</span>
              <span style={{ color: '#163ec9' }}>REVIEW</span>
            </div>
            <button
              type="button"
              className="ticket-btn-primary"
              onClick={() => copyText('KJW-PASS-07-0x2457FF', 'KJW-PASS-07-0x2457FF ✓')}
            >
              {p.sessionPrimary}
            </button>
            <button
              type="button"
              className="ticket-btn-secondary"
              onClick={() => copyText('kjwlabs.com', 'kjwlabs.com ✓')}
            >
              {p.sessionSecondary}
            </button>
          </div>
        </div>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid var(--hairline)',
            fontSize: 12.5,
            color: 'var(--muted)',
          }}
        >
          <div>{p.footerNote}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginTop: 12 }}>
            <span>
              {p.directLabel} <strong style={{ color: 'var(--ink)', fontFamily: 'var(--mono)' }}>hello@kjwlabs.design</strong>
            </span>
            <button
              type="button"
              className="ticket-btn-secondary"
              style={{ width: 'auto', padding: '0 12px', height: 28 }}
              onClick={() => copyText('hello@kjwlabs.design', 'hello@kjwlabs.design ✓')}
            >
              {p.copyAddr}
            </button>
            <span style={{ marginLeft: 8 }}>
              {p.repoLabel} <strong style={{ color: 'var(--ink)', fontFamily: 'var(--mono)' }}>LAB-07-0x2457FF</strong>
            </span>
            <button
              type="button"
              className="ticket-btn-secondary"
              style={{ width: 'auto', padding: '0 12px', height: 28 }}
              onClick={() => copyText('LAB-07-0x2457FF', 'LAB-07-0x2457FF ✓')}
            >
              {p.copyRepo}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
