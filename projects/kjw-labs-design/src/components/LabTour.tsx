import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Pause, Play } from 'lucide-react';
import { COPY, Lang } from '../i18n';
import { Lab01FluidRaymarch } from './labs/Lab01FluidRaymarch';
import { Lab02OpticalRefraction } from './labs/Lab02OpticalRefraction';
import { Lab03EditorialRiso } from './labs/Lab03EditorialRiso';
import { Lab04SpatialOptics } from './labs/Lab04SpatialOptics';
import { Lab05AcousticPDE } from './labs/Lab05AcousticPDE';
import { Lab06BezierMotion } from './labs/Lab06BezierMotion';

interface LabTourProps {
  lang: Lang;
  sectionRef: React.RefObject<HTMLElement | null>;
  activeChapter: number;
  onSelectChapter: (idx: number) => void;
  onOpenSpecs: () => void;
}

const STEP_DURATION_MS = 4200;

export const LabTour: React.FC<LabTourProps> = ({
  lang,
  sectionRef,
  activeChapter,
  onSelectChapter,
  onOpenSpecs,
}) => {
  const chapters = COPY[lang].chapters;
  const [stepByChapter, setStepByChapter] = useState<number[]>(() => chapters.map(() => 0));
  const [stepProgress, setStepProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [enteringChapter, setEnteringChapter] = useState<number>(0);

  const stepStartRef = useRef(performance.now());
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    setEnteringChapter(activeChapter);
    stepStartRef.current = performance.now();
    setStepProgress(0);
    const id = window.setTimeout(() => setEnteringChapter(-1), 820);
    return () => clearTimeout(id);
  }, [activeChapter]);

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

  const renderLab = (chapterIdx: number) => {
    const isCurrent = chapterIdx === activeChapter;
    const curStep = stepByChapter[chapterIdx] ?? 0;
    const prog = isCurrent ? stepProgress : 0;
    const isPaused = paused || !isCurrent;

    switch (chapterIdx) {
      case 0:
        return <Lab01FluidRaymarch step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 1:
        return <Lab02OpticalRefraction step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 2:
        return <Lab03EditorialRiso step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 3:
        return <Lab04SpatialOptics step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      case 4:
        return <Lab05AcousticPDE step={curStep} progress={prog} lang={lang} paused={isPaused} />;
      default:
        return <Lab06BezierMotion step={curStep} progress={prog} lang={lang} paused={isPaused} />;
    }
  };

  return (
    <section ref={sectionRef} className="tour-section kjw-grid-surface" id="tour">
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
                    <span className={`tour-tier-badge ${ch.tier === 'SYSTEMS' ? 'systems' : 'experiments'}`}>
                      {ch.tier}
                    </span>
                  </div>

                  <div className="tour-title-wrap">
                    <h2 className="tour-title">{ch.title}</h2>
                    <span className="tour-scan-laser" aria-hidden="true" />
                  </div>

                  <p className="tour-desc">{ch.desc}</p>

                  <div className="tour-source-badge">
                    <span>LAB LINEAGE</span>
                    <span style={{ color: 'var(--klein-deep)', fontWeight: 600 }}>{ch.sourceProject}</span>
                  </div>

                  {ch.extraLink && (
                    <button type="button" className="tour-extra-link" onClick={onOpenSpecs}>
                      <span>{ch.extraLink}</span>
                      <ArrowUpRight size={14} />
                    </button>
                  )}
                </div>

                {/* Right Interactive Procedural Lab Canvas + Step Progress Bar */}
                <div className="tour-demo-col">
                  <div className="demo-stage-viewport">{renderLab(idx)}</div>

                  <div className="demo-steps-bar">
                    <button
                      type="button"
                      className="demo-play-btn"
                      onClick={() => setPaused((p) => !p)}
                      aria-label={paused ? 'Play lab preset cycle' : 'Pause lab preset cycle'}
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

        {/* Bottom EXPERIMENTS .. SYSTEMS Progress Rail */}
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
                className={`tour-rail-node ${idx === activeChapter ? 'is-active' : idx < activeChapter ? 'is-passed' : ''} ${idx === 0 || idx === 3 ? 'is-tier-head' : ''}`}
                onClick={() => onSelectChapter(idx)}
                title={`${ch.num} ${ch.navLabel}`}
              >
                <span className="tour-rail-dot" />
                <span className="tour-rail-tier">
                  {idx === 0 ? 'EXPERIMENTS' : idx === 3 ? 'SYSTEMS' : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
