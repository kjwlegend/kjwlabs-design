import React from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { COPY, Lang } from '../i18n';

interface CommunityModalProps {
  lang: Lang;
  onClose: () => void;
  onToast: (msg: string) => void;
}

/** Deterministic crisp decorative QR matrix so every ticket card works 100% offline */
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
          fill={pt.x >= 9 && pt.x <= 11 && pt.y >= 9 && pt.y <= 11 ? accent : '#15161a'}
        />
      ))}
    </svg>
  );
};

export const CommunityModal: React.FC<CommunityModalProps> = ({ lang, onClose, onToast }) => {
  const c = COPY[lang].community;

  const copyText = async (val: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      /* ignore */
    }
    onToast(msg);
  };

  return (
    <div className="mh-modal-backdrop" onClick={onClose}>
      <div
        className="mh-modal-sheet mh-grid-surface"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button type="button" className="mh-modal-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>

        <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, letterSpacing: '0.18em', color: 'var(--orange-deep)' }}>
          {c.kicker}
        </div>
        <h2 style={{ margin: '8px 0 6px', fontSize: 22, fontWeight: 600 }}>{c.title}</h2>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>{c.subtitle}</p>

        <div className="tickets-grid">
          {/* WeChat Ticket */}
          <div className="ticket-card" style={{ '--ticket-accent': '#16a34a' } as React.CSSProperties}>
            <div className="ticket-head">
              <div>
                <div style={{ fontSize: 17, fontWeight: 600 }}>WeChat</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{c.wechatSub}</div>
              </div>
              <span className="ticket-stamp">ADMIT ONE</span>
            </div>
            <div className="ticket-qr-wrap">
              <ProceduralQR seed={11} accent="#16a34a" />
            </div>
            <div style={{ fontSize: 11, color: 'var(--faint)', textAlign: 'center', fontFamily: 'var(--mono)' }}>
              {c.wechatExpiry}
            </div>
            <div className="ticket-perforation" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--faint)', marginBottom: 10 }}>
              <span>MotionHarness</span>
              <span style={{ color: '#16a34a' }}>WECHAT</span>
            </div>
            <button
              type="button"
              className="ticket-btn-primary"
              onClick={() => copyText('MotionHarness-WeChat-Beta', `${c.wechatPrimary} ✓`)}
            >
              {c.wechatPrimary}
            </button>
            <button
              type="button"
              className="ticket-btn-secondary"
              onClick={() => copyText('MotionHarness', 'MotionHarness ✓')}
            >
              {c.wechatSecondary}
            </button>
          </div>

          {/* QQ Ticket */}
          <div className="ticket-card" style={{ '--ticket-accent': '#0ea5e9' } as React.CSSProperties}>
            <div className="ticket-head">
              <div>
                <div style={{ fontSize: 17, fontWeight: 600 }}>QQ</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{c.qqSub}</div>
              </div>
              <span className="ticket-stamp">ADMIT ONE</span>
            </div>
            <div className="ticket-qr-wrap">
              <ProceduralQR seed={27} accent="#0ea5e9" />
            </div>
            <div style={{ fontSize: 11, color: 'var(--faint)', textAlign: 'center' }}>{c.qqHint}</div>
            <div className="ticket-perforation" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--faint)', marginBottom: 10 }}>
              <span>MotionHarness</span>
              <span style={{ color: '#0ea5e9' }}>QQ</span>
            </div>
            <button
              type="button"
              className="ticket-btn-primary"
              onClick={() => copyText('1009882353', 'QQ: 1009882353 ✓')}
            >
              {c.qqPrimary}
            </button>
            <button
              type="button"
              className="ticket-btn-secondary"
              onClick={() => copyText('MotionHarness-QQ-1009882353', `${c.qqSecondary} ✓`)}
            >
              {c.qqSecondary}
            </button>
          </div>

          {/* Discord Ticket */}
          <div className="ticket-card" style={{ '--ticket-accent': '#6366f1' } as React.CSSProperties}>
            <div className="ticket-head">
              <div>
                <div style={{ fontSize: 17, fontWeight: 600 }}>Discord</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{c.discordSub}</div>
              </div>
              <span className="ticket-stamp">ADMIT ONE</span>
            </div>
            <div className="ticket-qr-wrap">
              <ProceduralQR seed={43} accent="#6366f1" />
            </div>
            <div style={{ fontSize: 11, color: 'var(--faint)', textAlign: 'center' }}>{c.discordHint}</div>
            <div className="ticket-perforation" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--faint)', marginBottom: 10 }}>
              <span>MotionHarness</span>
              <span style={{ color: '#6366f1' }}>DISCORD</span>
            </div>
            <button
              type="button"
              className="ticket-btn-primary"
              onClick={() => copyText('https://discord.gg/motionharness', 'Discord Invite ✓')}
            >
              <span>{c.discordPrimary}</span>
              <ArrowUpRight size={13} />
            </button>
            <button
              type="button"
              className="ticket-btn-secondary"
              onClick={() => copyText('https://discord.gg/motionharness', 'https://discord.gg/motionharness ✓')}
            >
              {c.discordSecondary}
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
          <div>{c.footerNote}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginTop: 12 }}>
            <span>
              {c.opsLabel} <strong style={{ color: 'var(--ink)', fontFamily: 'var(--mono)' }}>MotionHarness</strong>
            </span>
            <button
              type="button"
              className="ticket-btn-secondary"
              style={{ width: 'auto', padding: '0 12px', height: 28 }}
              onClick={() => copyText('MotionHarness', 'MotionHarness ✓')}
            >
              {c.copyWx}
            </button>
            <span style={{ marginLeft: 8 }}>
              {c.qqLabel} <strong style={{ color: 'var(--ink)', fontFamily: 'var(--mono)' }}>1009882353</strong>
            </span>
            <button
              type="button"
              className="ticket-btn-secondary"
              style={{ width: 'auto', padding: '0 12px', height: 28 }}
              onClick={() => copyText('1009882353', '1009882353 ✓')}
            >
              {c.copyQq}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
