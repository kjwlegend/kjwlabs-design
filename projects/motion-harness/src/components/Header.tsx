import React from 'react';
import { ArrowUpRight, Globe, Users } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { COPY, Lang } from '../i18n';

interface HeaderProps {
  lang: Lang;
  onToggleLang: () => void;
  showTourNav: boolean;
  activeChapter: number;
  onSelectChapter: (idx: number) => void;
  onOpenCommunity: () => void;
  onOpenGuide: () => void;
  onScrollTop: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  showTourNav,
  activeChapter,
  onSelectChapter,
  onOpenCommunity,
  onOpenGuide,
  onScrollTop,
}) => {
  const copy = COPY[lang];

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <button type="button" className="site-brand-link" onClick={onScrollTop}>
          <BrandMark theme="light" size="md" />
        </button>

        {/* Contextual 7-Chapter Tour Navigation Bar */}
        <nav
          className={`header-tour-nav ${showTourNav ? 'is-visible' : ''}`}
          aria-label="Feature chapters"
        >
          {copy.chapters.map((ch, idx) => (
            <React.Fragment key={ch.id}>
              {idx === 4 && <span className="header-tour-divider">PRO</span>}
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
          <button type="button" className="nav-text-btn" onClick={onOpenGuide}>
            <span>{copy.nav.guide}</span>
            <ArrowUpRight size={13} />
          </button>
          <button type="button" className="nav-text-btn" onClick={onOpenCommunity}>
            <span>{copy.nav.account}</span>
            <ArrowUpRight size={13} />
          </button>
          <button type="button" className="nav-lang-btn" onClick={onToggleLang}>
            <Globe size={14} />
            <span>{lang === 'zh-CN' ? 'EN' : '中文'}</span>
          </button>
          <button type="button" className="nav-cta-btn" onClick={onOpenCommunity}>
            <Users size={15} />
            <span>{copy.nav.joinBeta}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
