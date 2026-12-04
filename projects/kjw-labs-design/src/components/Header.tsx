import React from 'react';
import { ArrowUpRight, Compass, Globe } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { COPY, Lang } from '../i18n';

interface HeaderProps {
  lang: Lang;
  onToggleLang: () => void;
  showTourNav: boolean;
  activeChapter: number;
  onSelectChapter: (idx: number) => void;
  onOpenLabPass: () => void;
  onOpenSpecs: () => void;
  onScrollTop: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  showTourNav,
  activeChapter,
  onSelectChapter,
  onOpenLabPass,
  onOpenSpecs,
  onScrollTop,
}) => {
  const copy = COPY[lang];

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <button type="button" className="site-brand-link" onClick={onScrollTop}>
          <BrandMark theme="light" size="md" />
        </button>

        {/* Contextual 6-Chapter Tour Navigation Bar: EXPERIMENTS 01–03 | SYSTEMS 04–06 */}
        <nav
          className={`header-tour-nav ${showTourNav ? 'is-visible' : ''}`}
          aria-label="Lab chapters"
        >
          <span className="header-tour-divider" style={{ paddingLeft: 0 }}>
            EXPERIMENTS
          </span>
          {copy.chapters.map((ch, idx) => (
            <React.Fragment key={ch.id}>
              {idx === 3 && <span className="header-tour-divider">SYSTEMS</span>}
              <button
                type="button"
                className={`header-tour-btn ${activeChapter === idx ? 'is-active' : ''}`}
                onClick={() => onSelectChapter(idx)}
              >
                <span className="ch-num">{ch.num}</span>
                <span>{ch.navLabel}</span>
              </button>
            </React.Fragment>
          ))}
        </nav>

        <div className="site-nav-right">
          <button type="button" className="nav-text-btn" onClick={onOpenSpecs}>
            <span>{copy.nav.specs}</span>
            <ArrowUpRight size={13} />
          </button>
          <button type="button" className="nav-text-btn" onClick={onOpenLabPass}>
            <span>{copy.nav.matrix}</span>
            <ArrowUpRight size={13} />
          </button>
          <button type="button" className="nav-lang-btn" onClick={onToggleLang}>
            <Globe size={14} />
            <span>{lang === 'zh-CN' ? 'EN' : '中文'}</span>
          </button>
          <button type="button" className="nav-cta-btn" onClick={onOpenLabPass}>
            <Compass size={15} />
            <span>{copy.nav.bookCta}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
