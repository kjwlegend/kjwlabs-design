import React, { useEffect, useState } from 'react';
import { ArrowDown, Check, Copy, Info, RotateCcw } from 'lucide-react';
import { ConsoleTab, COPY, Lang } from '../i18n';

interface LabConsoleCardProps {
  lang: Lang;
  theme?: 'light' | 'dark';
  tab?: ConsoleTab;
  onTabChange?: (tab: ConsoleTab) => void;
  onReplayOpening?: () => void;
  onEnterLab?: () => void;
  onToast: (msg: string) => void;
}

const TAB_ORDER: ConsoleTab[] = ['explore', 'stack', 'booking'];

export const LabConsoleCard: React.FC<LabConsoleCardProps> = ({
  lang,
  theme = 'light',
  tab: controlledTab,
  onTabChange,
  onReplayOpening,
  onEnterLab,
  onToast,
}) => {
  const c = COPY[lang].console;
  const [innerTab, setInnerTab] = useState<ConsoleTab>('explore');
  const tab = controlledTab ?? innerTab;
  const setTab = (next: ConsoleTab) => {
    if (onTabChange) onTabChange(next);
    else setInnerTab(next);
  };

  const [copied, setCopied] = useState(false);
  const [showInfoTip, setShowInfoTip] = useState(false);
  const [revealFrac, setRevealFrac] = useState(1);

  const triggerReplayTyping = () => {
    if (onReplayOpening) {
      onReplayOpening();
      return;
    }
    setRevealFrac(0);
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1100);
      setRevealFrac(p);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const idx = TAB_ORDER.indexOf(tab);
    if (e.key === 'ArrowRight') setTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length]);
    if (e.key === 'ArrowLeft') setTab(TAB_ORDER[(idx + TAB_ORDER.length - 1) % TAB_ORDER.length]);
  };

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(id);
  }, [copied]);

  const handleCopy = async () => {
    const textToCopy = c.copyTexts[tab];
    try {
      await navigator.clipboard.writeText(textToCopy);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    onToast(c.copied);
  };

  const exploreSegments = [
    { type: 'text', val: c.explorePrefix },
    { type: 'code', val: 'From Axiom to Spatial Craft' },
    { type: 'text', val: c.exploreMid1 },
    { type: 'code', val: '#2457ff Klein Blue' },
    { type: 'text', val: c.exploreMid2 },
    { type: 'code', val: '6 Live Labs (01–06)' },
    { type: 'text', val: c.exploreEnd },
  ];
  const totalChars = exploreSegments.reduce((acc, s) => acc + s.val.length, 0);
  let remaining = Math.round(totalChars * revealFrac);

  return (
    <div className="pp-card" data-theme={theme} tabIndex={0} onKeyDown={handleKeyDown}>
      <span className="pp-corner tl" />
      <span className="pp-corner tr" />
      <span className="pp-corner bl" />
      <span className="pp-corner br" />

      <div className="pp-head">
        <span className="pp-tag">
          <span className="pp-tag-dot" />
          <span>{c.badges[tab]}</span>
        </span>

        <div className="pp-tabs-wrap">
          <div className="pp-tabs" role="tablist">
            {TAB_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`pp-tab-btn ${tab === key ? 'is-active' : ''}`}
                onClick={() => setTab(key)}
              >
                {c.tabs[key]}
              </button>
            ))}
          </div>
          <span className="pp-kbd-hint">{c.switchHint}</span>
        </div>
      </div>

      <div className="pp-body-area">
        {tab === 'explore' && (
          <>
            <div
              className="pp-perm-row"
              onMouseEnter={() => setShowInfoTip(true)}
              onMouseLeave={() => setShowInfoTip(false)}
            >
              <span>{c.infoLabel}</span>
              <button
                type="button"
                className="pp-perm-info-btn"
                onClick={() => setShowInfoTip((v) => !v)}
                aria-label="Architecture info"
              >
                <Info size={13} />
              </button>
              {showInfoTip && <div className="pp-perm-popover">{c.infoTooltip}</div>}
            </div>
            <div className="pp-note">{c.notes.explore}</div>
            <div className="pp-prompt-text">
              {exploreSegments.map((seg, idx) => {
                if (remaining <= 0) return null;
                const slice = seg.val.slice(0, remaining);
                remaining -= slice.length;
                return seg.type === 'code' ? (
                  <code key={idx}>{slice}</code>
                ) : (
                  <React.Fragment key={idx}>{slice}</React.Fragment>
                );
              })}
              <span className="stage-caret" />
            </div>
          </>
        )}

        {tab === 'stack' && (
          <>
            <div className="pp-note">{c.notes.stack}</div>
            <div className="pp-shell-cmd">
              <div>
                <span className="prompt-dollar">$</span>
                {c.stackCmd1}
              </div>
            </div>
            <div className="pp-note" style={{ marginTop: 8 }}>
              {c.stackNote2}
            </div>
            <div className="pp-shell-cmd">
              <div>
                <span className="prompt-dollar">$</span>
                {c.stackCmd2}
              </div>
            </div>
          </>
        )}

        {tab === 'booking' && (
          <>
            <div className="pp-note">{c.notes.booking}</div>
            <div className="pp-shell-cmd">
              <div>
                <span className="prompt-dollar">@</span>
                {c.bookingEmail}
              </div>
            </div>
            <div className="pp-note" style={{ marginTop: 8 }}>
              {c.bookingNote2}
            </div>
            <div className="pp-shell-cmd">
              <div>
                <span className="prompt-dollar">#</span>
                {c.bookingBrief}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="pp-foot">
        <div className="pp-actions">
          <button
            type="button"
            className={`pp-copy-btn ${copied ? 'is-copied' : ''}`}
            onClick={handleCopy}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? c.copied : c.copyLabels[tab]}</span>
          </button>
          <button
            type="button"
            className="pp-replay-btn"
            onClick={triggerReplayTyping}
            title={lang === 'zh-CN' ? '重播开场' : 'Replay opening'}
          >
            <RotateCcw size={14} />
          </button>
        </div>

        {onEnterLab && theme === 'dark' ? (
          <button type="button" className="pp-more-btn" onClick={onEnterLab}>
            <span>{c.enterLab}</span>
            <ArrowDown size={14} />
          </button>
        ) : (
          <div className="pp-os-list" aria-label="Architecture telemetry">
            {c.platformLabels.map((lbl) => (
              <span key={lbl} className="pp-os-item">
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: '50%',
                    background: 'var(--klein)',
                    display: 'inline-block',
                  }}
                />
                {lbl}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
