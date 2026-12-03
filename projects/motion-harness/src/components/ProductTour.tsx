import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Pause, Play } from 'lucide-react';
import { COPY, Lang } from '../i18n';
import { Demo01Workspace } from './demos/Demo01Workspace';
import { Demo02Markers } from './demos/Demo02Markers';
import { Demo03Versions } from './demos/Demo03Versions';
import { Demo04Export } from './demos/Demo04Export';
import { Demo05GuiEdit } from './demos/Demo05GuiEdit';
import { Demo06Decoupled } from './demos/Demo06Decoupled';
import { Demo07DaVinci } from './demos/Demo07DaVinci';

interface ProductTourProps {
  lang: Lang;
  sectionRef: React.RefObject<HTMLElement | null>;
  activeChapter: number;
  onSelectChapter: (idx: number) => void;
  onOpenGuide: () => void;
}

const STEP_DURATION_MS = 3800;

export const ProductTour: React.FC<ProductTourProps> = ({
  lang,
  sectionRef,
  activeChapter,
  onSelectChapter,
  onOpenGuide,
}) => {
  const chapters = COPY[lang].chapters;
  const [stepByChapter, setStepByChapter] = useState<number[]>(() => chapters.map(() => 0));
  const [stepProgress, setStepProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [enteringChapter, setEnteringChapter] = useState<number>(0);

  const stepStartRef = useRef(performance.now());
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Trigger scanline title reveal whenever active chapter changes
  useEffect(() => {
    setEnteringChapter(activeChapter);
    stepStartRef.current = performance.now();
    setStepProgress(0);
    const id = window.setTimeout(() => setEnteringChapter(-1), 820);
    return () => clearTimeout(id);
  }, [activeChapter]);

  // Auto-advance step timer for the currently active chapter
  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      if (!pausedRef.current) {
        const elapsed = now - stepStartRef.current;
        const p = Math.min(1, elapsed / STEP_DURATION_MS);
        setStepProgress(p);
        if (elapsed >= STEP_DURATION_MS) {
          stepStartRef.current = now;
          setStepProgress(0);
          setStepByChapter((prev) => {
            const next = [...prev];
            const totalSteps = chapters[activeChapter].steps.length;
            next[activeChapter] = (next[activeChapter] + 1) % totalSteps;
            return next;
          });
        }
      } else {
        stepStartRef.current = now - stepProgress * STEP_DURATION_MS;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeChapter, chapters]);

  const handleSelectStep = (chapterIdx: number, stepIdx: number) => {
    setStepByChapter((prev) => {
      const next = [...prev];
      next[chapterIdx] = stepIdx;
      return next;
    });
    stepStartRef.current = performance.now();
    setStepProgress(0);
  };

  const renderDemo = (chapterIdx: number) => {
    const isCurrent = chapterIdx === activeChapter;
    const curStep = stepByChapter[chapterIdx] ?? 0;
    const prog = isCurrent ? stepProgress : 0;
    const isPaused = paused || !isCurrent;

    switch (chapterIdx) {
      case 0:
        return <Demo01Workspace step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 1:
        return <Demo02Markers step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 2:
        return <Demo03Versions step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 3:
        return <Demo04Export step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 4:
        return <Demo05GuiEdit step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 5:
        return <Demo06Decoupled step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      default:
        return <Demo07DaVinci step={curStep} progress={prog} lang={lang} paused={isPaused} />;
    }
  };

  return (
    <section ref={sectionRef} className="tour-section mh-grid-surface" id="tour">
      <div className="tour-sticky-pin">
        <div
          className="tour-carousel-row"
          style={{ transform: `translate3d(-${activeChapter * 100}%, 0, 0)` }}
        >
          {chapters.map((ch, idx) => {
            const curStep = stepByChapter[idx] ?? 0;
            const isEntering = enteringChapter === idx;
            return (
              <div
                key={ch.id}
                className={`tour-panel ${isEntering ? 'is-entering' : ''}`}
                aria-hidden={idx !== activeChapter}
              >
                {/* Left Editorial Narrative Column */}
                <div className="tour-copy">
                  <div className="tour-kicker">
                    <span className="tour-kicker-dot" />
                    <span className="tour-kicker-num">{ch.num}</span>
                    <span>{ch.navLabel}</span>
                    <span className={`tour-tier-badge ${ch.tier === 'PRO' ? 'pro' : 'standard'}`}>
                      {ch.tier}
                    </span>
                  </div>

                  <div className="tour-title-wrap">
                    <h2 className="tour-title">{ch.title}</h2>
                    <span className="tour-scan-laser" aria-hidden="true" />
                  </div>

                  <p className="tour-desc">{ch.desc}</p>

                  {ch.extraLink && (
                    <button type="button" className="tour-extra-link" onClick={onOpenGuide}>
                      <span>{ch.extraLink}</span>
                      <ArrowUpRight size={14} />
                    </button>
                  )}
                </div>

                {/* Right Interactive Studio Showcase + Step Progress Controls */}
                <div className="tour-demo-col">
                  <div className="demo-stage-viewport">{renderDemo(idx)}</div>

                  <div className="demo-steps-bar">
                    <button
                      type="button"
                      className="demo-play-btn"
                      onClick={() => setPaused((p) => !p)}
                      aria-label={paused ? 'Play demo' : 'Pause demo'}
                    >
                      {paused ? <Play size={13} /> : <Pause size={13} />}
                    </button>

                    <div className="demo-steps-list">
                      {ch.steps.map((st, sIdx) => {
                        const isActiveStep = sIdx === curStep;
                        const fillPct =
                          sIdx < curStep ? 100 : isActiveStep && idx === activeChapter ? stepProgress * 100 : 0;
                        return (
                          <button
                            key={st.num}
                            type="button"
                            className={`demo-step-btn ${isActiveStep ? 'is-active' : ''}`}
                            onClick={() => handleSelectStep(idx, sIdx)}
                          >
                            <span className="demo-step-track">
                              <span className="demo-step-fill" style={{ width: `${fillPct}%` }} />
                            </span>
                            <span className="s-num">{st.num}</span>
                            <span>{st.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom STANDARD .. PRO Progress Rail */}
        <div className="tour-bottom-rail">
          <div className="tour-rail-track">
            <div className="tour-rail-line-bg" />
            <div
              className="tour-rail-line-fill"
              style={{ width: `${(activeChapter / (chapters.length - 1)) * 100}%` }}
            />
            {chapters.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                className={`tour-rail-node ${idx === activeChapter ? 'is-active' : idx < activeChapter ? 'is-passed' : ''} ${idx === 0 || idx === 4 ? 'is-tier-head' : ''}`}
                onClick={() => onSelectChapter(idx)}
                title={`${ch.num} ${ch.navLabel}`}
              >
                <span className="tour-rail-dot" />
                <span className="tour-rail-tier">
                  {idx === 0 ? 'STANDARD' : idx === 4 ? 'PRO' : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
