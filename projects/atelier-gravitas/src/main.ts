import './styles/tokens.css';
import './styles/monograph.css';
import './styles/origami.css';
import './styles/craft.css';

import { soundEngine } from './audio/soundEngine';
import { EDITORIAL_DATA } from './content/editorialData';
import { CraftLaboratoryController } from './craft/craftLab';
import { ArchiveExhibitionController } from './folios/archiveExhibition';
import { MonographDeckController } from './folios/monographDeck';
import { GravitasWeightField } from './hero/gravitasWeightField';
import { MarginPenController, playHeroInkReveal } from './hero/marginPen';
import {
  ColophonSealController,
  renderCoverSpread,
  renderThesisSpread,
} from './sections/spreadViews';

class AtelierGravitasMonograph {
  private soundBtn!: HTMLButtonElement;
  private soundLabel!: HTMLElement;

  constructor() {
    this.mountTopbar();
    this.mountSpreads();
  }

  private mountTopbar(): void {
    const bar = document.getElementById('monograph-topbar')!;
    bar.innerHTML = `
      <div class="topbar-inner">
        <button type="button" class="topbar-brand" id="topbar-home-btn" aria-label="${EDITORIAL_DATA.brand.nameEn}">
          <span class="brand-dot" aria-hidden="true"></span>
          <span class="brand-name">${EDITORIAL_DATA.brand.nameEn}</span>
          <span class="brand-issue">${EDITORIAL_DATA.brand.issue}</span>
        </button>

        <nav class="topbar-nav" aria-label="专刊五幕书页导航">
          ${EDITORIAL_DATA.nav
            .map(
              (item, idx) => `
            <button type="button" class="folio-nav-btn ${idx === 0 ? 'is-active is-visited' : ''}" data-folio-idx="${idx}">
              <span class="nav-num">${item.code}</span>
              <span class="nav-label">${item.label}</span>
              <i class="nav-chop-dot" aria-hidden="true"></i>
            </button>`
            )
            .join('')}
        </nav>

        <div class="topbar-actions">
          <span class="folio-counter" id="folio-counter">00 / 04</span>
          <button
            type="button"
            class="sound-switch is-off"
            id="sound-toggle-btn"
            aria-pressed="false"
            title="切换翻页、折纸、蘸水笔与钤印轻音效（默认关闭）"
          >
            <span class="sound-led" aria-hidden="true"></span>
            <span class="sound-text" id="sound-toggle-label">声效: 关</span>
          </button>
        </div>
      </div>
    `;

    this.soundBtn = document.getElementById('sound-toggle-btn') as HTMLButtonElement;
    this.soundLabel = document.getElementById('sound-toggle-label')!;
    this.soundBtn.addEventListener('click', () => {
      void soundEngine.toggle().then(() => this.updateSoundButton());
    });
    soundEngine.subscribe(() => this.updateSoundButton());
    this.updateSoundButton();
  }

  private mountSpreads(): void {
    const f0 = document.getElementById('folio-00')!;
    const f1 = document.getElementById('folio-01')!;
    const f2 = document.getElementById('folio-02')!;
    const f3 = document.getElementById('folio-03')!;
    const f4 = document.getElementById('folio-04')!;

    // 1. Folio 00: Cover (Kinetic GRAVITAS Gravity × Weight + Fixed Margin Pen)
    renderCoverSpread(f0, EDITORIAL_DATA);
    const weightStage = document.getElementById('gravitas-weight-stage')!;
    const weightCanvas = document.getElementById('gravitas-weight-canvas') as HTMLCanvasElement;
    const weightField = new GravitasWeightField(
      weightStage,
      weightCanvas,
      document.getElementById('gravitas-weight-readout'),
      document.getElementById('gravitas-mass-readout')
    );

    const heroHeadline = document.getElementById('hero-headline-zh');
    if (heroHeadline) {
      playHeroInkReveal([heroHeadline]);
    }

    const marginPen = new MarginPenController(
      f0,
      document.getElementById('margin-pen-canvas') as HTMLCanvasElement,
      document.getElementById('margin-nib-cursor')!,
      document.getElementById('margin-pen-toggle') as HTMLButtonElement,
      document.getElementById('margin-pen-clear') as HTMLButtonElement,
      document.getElementById('margin-pen-tools')!,
      f0.querySelectorAll<HTMLButtonElement>('.pen-tone-dot')
    );

    // 2. Folio 01: Thesis ("现在，什么人还会读纸质书？" + Reading Gravity Comparator)
    renderThesisSpread(f1, EDITORIAL_DATA);

    // 3. Folio 02: Archive Spatial Exhibition (Left 3D Origami Index + Right Grand Interactive Desk)
    const archive = new ArchiveExhibitionController(f2, EDITORIAL_DATA.folios.cases);

    // 4. Folio 03: Paper & Ink GPU Bench + Interactive Proof Seal
    f3.innerHTML = `
      <div class="spread-scroll-surface bench-surface">
        <div class="bench-header-row">
          <div>
            <span class="folio-kicker-tag">FOLIO 03 · ${EDITORIAL_DATA.craft.titleEn}</span>
            <h2 class="bench-heading">${EDITORIAL_DATA.craft.titleZh}</h2>
          </div>
          <p class="bench-sub">${EDITORIAL_DATA.craft.subtitle}</p>
        </div>
        <div id="craft-lab-host"></div>
      </div>
    `;
    const craftLab = new CraftLaboratoryController(
      document.getElementById('craft-lab-host')!,
      {
        presets: EDITORIAL_DATA.craft.presets,
        substrates: EDITORIAL_DATA.craft.substrates,
      }
    );

    // 5. Folio 04: Colophon & Interactive Collector's Seal Ritual
    let deck!: MonographDeckController;
    const colophon = new ColophonSealController(f4, EDITORIAL_DATA, () => {
      deck.goTo(0, true);
    });

    // Mount Full-Viewport 3D Spine-Hinged Spatial Deck
    const navBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.folio-nav-btn'));
    const spineDots = Array.from(document.querySelectorAll<HTMLElement>('.spine-dot'));

    deck = new MonographDeckController({
      stageEl: document.getElementById('monograph-stage')!,
      spreadEls: [f0, f1, f2, f3, f4],
      navBtns,
      spineDots,
      prevCurlBtn: document.getElementById('curl-prev-btn') as HTMLButtonElement,
      nextCurlBtn: document.getElementById('curl-next-btn') as HTMLButtonElement,
      prevCurlLabel: document.getElementById('curl-prev-label')!,
      nextCurlLabel: document.getElementById('curl-next-label')!,
      pageCounterEl: document.getElementById('folio-counter')!,
      wheelGaugeEl: document.getElementById('wheel-turn-gauge')!,
      spreadTitles: EDITORIAL_DATA.nav.map((n) => n.label),
      lifecycles: [
        {
          onEnter: () => weightField.setActive(true),
          onSettled: () => weightField.setActive(true),
          onLeave: () => {
            weightField.setActive(false);
            marginPen.setEnabled(false);
          },
          canWheelTurn: () => !marginPen.isEnabled(),
        },
        {},
        {
          onEnter: () => archive.setSpreadActive(true),
          onSettled: () => archive.setSpreadActive(true),
          onLeave: () => archive.setSpreadActive(false),
        },
        {
          onEnter: () => craftLab.setSpreadActive(true),
          onSettled: () => craftLab.setSpreadActive(true),
          onLeave: () => craftLab.setSpreadActive(false),
        },
        {
          onEnter: () => colophon.setSpreadActive(true),
          onSettled: () => colophon.setSpreadActive(true),
          onLeave: () => colophon.setSpreadActive(false),
        },
      ],
      onVisitedChange: (visited) => {
        colophon.updateVisitedCount(visited.size, 5);
      },
    });

    // Click spine dots & Cover CTA to turn pages
    spineDots.forEach((dot, i) => {
      dot.addEventListener('click', () => deck.goTo(i, true));
    });
    document.getElementById('topbar-home-btn')?.addEventListener('click', () => deck.goTo(0, true));
    document.getElementById('cover-open-btn')?.addEventListener('click', () => deck.goTo(1, true));
  }

  private updateSoundButton(): void {
    const enabled = soundEngine.isEnabled();
    this.soundBtn.classList.toggle('is-on', enabled);
    this.soundBtn.classList.toggle('is-off', !enabled);
    this.soundBtn.setAttribute('aria-pressed', String(enabled));
    this.soundLabel.textContent = enabled ? '声效: 开' : '声效: 关';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new AtelierGravitasMonograph();
});
