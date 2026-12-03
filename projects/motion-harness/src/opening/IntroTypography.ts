import {
  clamp,
  createRand,
  createStyleWriter,
  ease,
  invLerp,
  lerp,
  PromptSpec,
  pulseWindow,
  TIMELINE,
} from './timeline';

const EMBED_COLS = 16;
const ID_LEN = 5;
const SCRAMBLE_GLYPHS = '0123456789ABCDEFXZ$#%&*+=<>ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ';

function hash3(a: number, b: number, c: number): number {
  const x = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return x - Math.floor(x);
}

function heatBg(val: number, hot: boolean): string {
  if (val >= 0) {
    return hot
      ? `rgba(255,106,26,${(0.16 + 0.8 * val).toFixed(3)})`
      : `rgba(236,238,242,${(0.1 + 0.82 * val).toFixed(3)})`;
  }
  return `rgba(104,120,150,${(0.14 + 0.6 * -val).toFixed(3)})`;
}

export interface VecRect {
  x: number;
  y: number;
  w: number;
  h: number;
  t0: number;
  ti: number;
  hot: boolean;
  lit: boolean;
}

export interface TextSoundState {
  typed: number;
  settled: number;
  rolling: number;
  count: number;
}

export interface IntroTypographyController {
  layout: (w: number, h: number) => void;
  update: (pageT: number, elapsedSec: number) => void;
  vecRects: () => VecRect[];
  retype: (delaySec?: number, nowSec?: number) => void;
  tokenCount: number;
  textSound: TextSoundState;
  destroy: () => void;
}

interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LayoutMetrics {
  A: RectBox[];
  Cg: RectBox[];
  St: RectBox[];
  Ct: RectBox[];
  Et: RectBox[];
  Dt: { x: number; y: number }[];
  Dr: { x: number; y: number; h: number }[];
  sD: number;
  arW: number;
  vecW: number;
  left: number;
  top: number;
}

export function createIntroTypography(
  sectionEl: HTMLElement,
  stageEl: HTMLElement,
  spec: PromptSpec
): IntroTypographyController {
  sectionEl.classList.add('opening-intro');
  stageEl.replaceChildren();

  const tokens = spec.tokens;
  const hotSet = spec.hot;
  const litSet = spec.lit;
  const chars = [...spec.prompt];
  const charCount = chars.length;
  const charToToken: number[] = [];
  tokens.forEach((tok, idx) => {
    [...tok].forEach(() => charToToken.push(idx));
  });
  const tokenCount = tokens.length;
  const rand = createRand(7);

  const clsOf = (tok: string) => (hotSet.has(tok) ? ' hot' : litSet.has(tok) ? ' lit' : '');
  const mk = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls: string,
    parent: HTMLElement,
    text?: string
  ): HTMLElementTagNameMap[K] => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    parent.appendChild(el);
    return el;
  };

  const charUnits = (tok: string) =>
    [...tok].reduce((acc, ch) => acc + ((ch.codePointAt(0) ?? 0) > 11904 ? 2 : 1), 0);

  const tokenIds = tokens.map(() => String(10000 + ((rand() * 89999) | 0)));

  // Token boxes (.tbox > .frame + .v)
  const tboxes = tokens.map((tok) => {
    const el = mk('div', 'tbox' + clsOf(tok), stageEl);
    const frame = mk('i', 'frame', el);
    const v = mk('span', 'v', el);
    return { el, frame, v, shown: '' };
  });

  // 5 flying ID digits per token (.tdig)
  const tdigs = tokens.map((tok, idx) =>
    [...tokenIds[idx]].map((dig) => mk('div', 'tdig' + clsOf(tok), stageEl, dig))
  );

  // Embedding lookup rows (.erow > .earr + .evec > 16 <i>)
  const erows = tokens.map((tok) => {
    const row = mk('div', 'erow' + clsOf(tok), stageEl);
    const arr = mk('span', 'earr', row, '→');
    const vec = mk('div', 'evec', row);
    const cells = Array.from({ length: EMBED_COLS }, () => {
      const val = clamp(rand.gauss() * 0.45, -0.99, 0.99);
      const cell = mk('i', '', vec, (val < 0 ? '−' : '+') + Math.abs(val).toFixed(2).slice(1));
      cell.style.background = heatBg(val, hotSet.has(tok));
      cell.style.color = val > 0.4 ? 'rgba(12,12,12,.85)' : 'rgba(233,235,239,.8)';
      return cell;
    });
    return { row, arr, cells, cur: -1 };
  });

  const embedHead = mk('div', 'embed-head', stageEl);
  mk('b', '', embedHead, 'EMBEDDING LOOKUP');
  mk('span', '', embedHead, `token_id → E[token_id] ∈ ℝ⁴⁰⁹⁶ · ${spec.embedNote}`);

  // Dual character layers: smooth Sans (.ch) & crisp pixel/mono (.ch.pix)
  const chSans = chars.map((ch) => mk('div', 'ch', stageEl, ch));
  const chPix = chars.map((ch) =>
    mk('div', 'ch pix' + ((ch.codePointAt(0) ?? 0) < 11904 ? ' lat' : ''), stageEl, ch)
  );
  const caretEl = mk('div', 'caret', stageEl);
  const toAgentEl = mk('div', 'to-agent', stageEl, spec.addressee);

  // Hidden offscreen measurement rigs
  const mPara = mk('div', 'measure m-para', sectionEl);
  const mTokens = mk('div', 'measure m-tokens pix', sectionEl);
  chars.forEach((ch) => mk('span', 'm-ch', mPara, ch));
  tokens.forEach((tok) => {
    const mTok = mk('span', 'm-tok', mTokens);
    const gg = mk('span', 'gg', mTok);
    [...tok].forEach((ch) => mk('span', 'g', gg, ch));
    mk('span', 'vv', mTok, '0'.repeat(ID_LEN));
  });

  const setStyle = createStyleWriter();
  let metrics: LayoutMetrics | null = null;
  let fontSize = 48;
  let visibleCols = EMBED_COLS;
  let retypeAt = 1.05;
  let lastElapsed = 0;
  let hidden = false;

  const textSound: TextSoundState = {
    typed: 0,
    settled: 0,
    rolling: 0,
    count: charCount,
  };

  function layout(vw: number, vh: number) {
    fontSize = vw < 600 ? 24 : clamp(Math.floor(Math.min(vw * 0.034, vh * 0.06) / 16) * 16, 32, 48);
    const stageW = Math.min(vw * 0.88, fontSize * 23.5);
    for (const m of [mPara, mTokens]) {
      m.style.width = `${stageW}px`;
      m.style.fontSize = `${fontSize}px`;
      m.style.fontWeight = '500';
    }
    mPara.style.lineHeight = '1.62';
    mTokens.style.lineHeight = '1.4em';
    mTokens.querySelectorAll<HTMLElement>('.m-tok').forEach((el) => {
      el.style.padding = '.18em .32em';
      el.style.margin = '.5em .4em 1.15em 0';
    });

    const relRect = (el: Element, parent: Element): RectBox => {
      const r = el.getBoundingClientRect();
      const pr = parent.getBoundingClientRect();
      return { x: r.left - pr.left, y: r.top - pr.top, w: r.width, h: r.height };
    };

    const paraRects = [...mPara.children].map((el) => relRect(el, mPara));
    const tokRects = [...mTokens.children].map((el) => relRect(el, mTokens));
    const ggRects = [...mTokens.querySelectorAll('.gg')].map((el) => relRect(el, mTokens));
    const glyphEls = [...mTokens.querySelectorAll('.g')];

    const tokBounds = ggRects.map((g) => ({ a: Infinity, b: -Infinity, g }));
    glyphEls.forEach((el, i) => {
      if (!el.textContent?.trim()) return;
      const r = relRect(el, mTokens);
      const b = tokBounds[charToToken[i]];
      if (!b) return;
      b.a = Math.min(b.a, r.x);
      b.b = Math.max(b.b, r.x + r.w);
    });
    tokBounds.forEach((b) => {
      if (!isFinite(b.a)) {
        b.a = b.g.x;
        b.b = b.g.x + b.g.w;
      }
    });

    const glyphWidths = tokBounds.map((b) => b.b - b.a);
    const idWidths = [...mTokens.querySelectorAll('.vv')].map((el) => el.getBoundingClientRect().width);
    const maxTokW = Math.max(...tokRects.map((r) => r.w));
    const tokH = tokRects[0]?.h || fontSize * 1.6;
    const gapX = fontSize * 0.4;
    const gapY = fontSize * 1.05;
    let cols = clamp(Math.floor((stageW + gapX) / (maxTokW + gapX)), 1, tokenCount);
    const rows = Math.ceil(tokenCount / cols);
    cols = Math.ceil(tokenCount / rows);

    const gridW = cols * maxTokW + (cols - 1) * gapX;
    const gridH = rows * tokH + (rows - 1) * gapY;
    const paraH = mPara.getBoundingClientRect().height;
    const stageH = Math.max(paraH, gridH + gapY);

    paraRects.forEach((r) => {
      r.y += (stageH - paraH) / 2;
    });

    const startX = (stageW - gridW) / 2;
    const startY = (stageH - gridH) / 2 - gapY * 0.3;
    const slots: RectBox[] = tokRects.map((_, i) => ({
      x: startX + (i % cols) * (maxTokW + gapX),
      y: startY + Math.floor(i / cols) * (tokH + gapY),
      w: maxTokW,
      h: tokH,
    }));

    const charTargets: RectBox[] = glyphEls.map((el, i) => {
      const r = relRect(el, mTokens);
      const ti = charToToken[i] ?? 0;
      const sl = slots[ti];
      return {
        x: sl.x + (sl.w - glyphWidths[ti]) / 2 + (r.x - tokBounds[ti].a),
        y: sl.y + (r.y - tokRects[ti].y),
        w: r.w,
        h: r.h,
      };
    });

    const padX = fontSize * 0.64;
    const boxTokenRects: RectBox[] = slots.map((sl, i) => ({
      x: sl.x + (sl.w - glyphWidths[i] - padX) / 2,
      y: sl.y,
      w: glyphWidths[i] + padX,
      h: sl.h,
    }));
    const boxIdRects: RectBox[] = slots.map((sl, i) => ({
      x: sl.x + (sl.w - idWidths[i] - padX) / 2,
      y: sl.y,
      w: idWidths[i] + padX,
      h: sl.h,
    }));

    stageEl.style.width = `${stageW}px`;
    stageEl.style.height = `${stageH}px`;
    stageEl.style.fontSize = `${fontSize}px`;
    caretEl.style.height = `${fontSize * 1.05}px`;

    const leftOff = (vw - stageW) / 2;
    const topOff = (vh - stageH) / 2;

    if (paraRects[0]) {
      toAgentEl.style.transform = `translate3d(${paraRects[0].x}px,${paraRects[0].y - fontSize * 0.62}px,0)`;
    }
    tdigs.flat().forEach((el) => {
      el.style.fontSize = `${fontSize}px`;
    });

    // Embedding lookup table geometry
    const rowH = Math.round(clamp(Math.min((vh * 0.64) / tokenCount, fontSize * 1.1), 18, 40));
    const maxIdH = Math.max(...boxIdRects.map((r) => r.h));
    const maxIdW = Math.max(...boxIdRects.map((r) => r.w));
    const idScale = (rowH * 0.78) / maxIdH;
    const idColW = maxIdW * idScale + 14;
    const arrW = Math.max(18, rowH * 0.9);
    const tableMaxW = Math.min(vw * 0.92, 1000);
    visibleCols = vw < 720 ? EMBED_COLS / 2 : EMBED_COLS;
    const cellW = clamp(Math.floor((tableMaxW - idColW - arrW) / visibleCols) - 2, 7, 42);
    const vecW = visibleCols * (cellW + 2);
    const tableLeft = (vw - (idColW + arrW + vecW)) / 2 - leftOff;
    const tableTop = (vh - tokenCount * rowH) / 2 - topOff + 14;

    const Dt = boxIdRects.map((r, i) => ({
      x: tableLeft + idColW - 14 - r.w * idScale,
      y: tableTop + i * rowH + (rowH - r.h * idScale) / 2,
    }));
    const Dr = tokens.map((_, i) => ({
      x: tableLeft + idColW,
      y: tableTop + i * rowH + rowH * 0.11,
      h: rowH * 0.78,
    }));

    erows.forEach((er, i) => {
      er.row.style.transform = `translate3d(${Dr[i].x}px,${Dr[i].y}px,0)`;
      er.row.style.height = `${Dr[i].h}px`;
      er.arr.style.width = `${arrW}px`;
      er.cells.forEach((cell, cIdx) => {
        cell.style.width = `${cellW}px`;
        cell.style.display = cIdx < visibleCols ? '' : 'none';
        cell.style.fontSize = cellW >= 30 ? '10px' : '';
      });
    });

    embedHead.style.transform = `translate3d(${tableLeft}px,${tableTop - 30}px,0)`;
    stageEl.classList.toggle('novals', cellW < 24);

    metrics = {
      A: paraRects,
      Cg: charTargets,
      St: slots,
      Ct: boxTokenRects,
      Et: boxIdRects,
      Dt,
      Dr,
      sD: idScale,
      arW: arrW,
      vecW,
      left: leftOff,
      top: topOff,
    };
  }

  const stagger = (p: number, idx: number, total: number, spread = 0.55) =>
    clamp(p * (1 + spread) - spread * (idx / Math.max(1, total - 1)));

  const dissolveAt = (idx: number) => {
    const [d0, d1] = TIMELINE.dissolve;
    return d0 + ((0.6 * idx) / Math.max(1, tokenCount - 1) / 1.6) * (d1 - d0);
  };

  const lockGlow = (k: number) =>
    `text-shadow:0 0 ${(4 + 10 * k).toFixed(1)}px rgba(255,255,255,${(0.9 * k).toFixed(3)}),0 0 ${(18 * k).toFixed(1)}px rgba(255,255,255,${(0.4 * k).toFixed(3)})`;

  function update(pageT: number, elapsedSec: number) {
    lastElapsed = elapsedSec;
    textSound.rolling = 0;
    textSound.settled = 0;
    textSound.typed = clamp((elapsedSec - retypeAt) * 24, 0, charCount);
    if (!metrics) return;

    const isDone = pageT > TIMELINE.dissolve[1] + 0.4;
    if (isDone !== hidden) {
      hidden = isDone;
      setStyle(sectionEl, 'visibility', isDone ? 'hidden' : 'visible');
    }
    if (isDone) return;

    // If user jumped past t=1 via ?t= or rail click, consider typing already completed
    const typed = pageT > 0.6 ? charCount : textSound.typed;
    const addrIn = pageT > 0.6 ? 1 : ease.out3(invLerp(elapsedSec, retypeAt - 0.75, retypeAt + 0.05));
    const addresseeVis =
      addrIn *
      (1 - invLerp(pageT, TIMELINE.tokens[0] - 0.8, TIMELINE.tokens[0] + 0.4));
    setStyle(toAgentEl, 'opacity', addresseeVis);
    setStyle(
      toAgentEl,
      'filter',
      addresseeVis >= 0.999 || addresseeVis <= 0
        ? ''
        : `blur(${((1 - addrIn) * 10).toFixed(2)}px)`
    );

    const pTokens = invLerp(pageT, TIMELINE.tokens[0], TIMELINE.tokens[1]);
    const pSubIds = invLerp(pageT, lerp(TIMELINE.tokens[0], TIMELINE.tokens[1], 0.55), TIMELINE.tokens[1] + 0.6);
    const pIds = invLerp(pageT, TIMELINE.ids[0], TIMELINE.ids[1]);
    const pGlide = invLerp(pageT, TIMELINE.embed[0], TIMELINE.embed[0] + 3.2);
    const pVecs = invLerp(pageT, TIMELINE.embed[0] + 2.6, TIMELINE.embed[1]);
    const idProgOf = (ti: number) => stagger(pIds, ti, tokenCount, 1.1);
    const frameTick = Math.floor(elapsedSec * 24);
    const digSpread = fontSize * 0.5;

    // 1. Parabolic character flight (Sentence -> Pixel Token Boxes)
    for (let i = 0; i < charCount; i++) {
      const ti = charToToken[i] ?? 0;
      const fly = ease.inOut3(stagger(pTokens, i, charCount, 0.6));
      const a = metrics.A[i];
      const b = metrics.Cg[i];
      if (!a || !b) continue;
      const x = lerp(a.x, b.x, fly);
      const y = lerp(a.y, b.y, fly) - Math.sin(Math.PI * fly) * fontSize * 0.22;
      const h0 = hash3(i, 1, 0);
      const flick = invLerp(fly, 0.3 + h0 * 0.3, 0.45 + h0 * 0.3);
      const isPix = flick <= 0 ? 0 : flick >= 1 ? 1 : +(hash3(i, 2, frameTick) < flick);
      const fadeOutForIds = invLerp(idProgOf(ti), 0, 0.06);
      const vis = clamp(typed - i) * (1 - fadeOutForIds);
      const isHot = hotSet.has(tokens[ti]) && fly > 0.5;

      const pairs: [HTMLElement, number][] = [
        [chSans[i], 1 - isPix],
        [chPix[i], isPix],
      ];
      for (const [el, wgt] of pairs) {
        const op = vis * wgt;
        setStyle(el, 'opacity', op);
        if (op > 0) {
          setStyle(el, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`);
          setStyle(el, 'color', isHot ? '#ffb187' : '');
        }
      }
    }

    // 2. Token Boxes -> Katakana/Hex Scramble -> Launching Digits -> Embedding Column & Chips
    for (let ti = 0; ti < tokenCount; ti++) {
      const tb = tboxes[ti];
      const rTok = metrics.Ct[ti];
      const rId = metrics.Et[ti];
      const rCol = metrics.Dt[ti];
      const slot = metrics.St[ti];

      const boxIn = ease.out3(clamp(stagger(pTokens, ti, tokenCount, 0.5) * 1.3 - 0.3));
      const u = idProgOf(ti);
      const morphW = ease.inOut2(invLerp(u, 0.04, 0.42));
      const glide = ease.inOut3(stagger(pGlide, ti, tokenCount, 0.5));
      const diss = clamp(pageT - dissolveAt(ti));
      const idStr = tokenIds[ti];
      const curW = lerp(rTok.w, rId.w, morphW);
      const cx = slot.x + slot.w * 0.5;
      const cy = rTok.y + rTok.h * 0.5;
      const boxAlpha = boxIn * (1 - diss);

      if (boxAlpha < 0.002) {
        setStyle(tb.el, 'display', 'none');
      } else {
        setStyle(tb.el, 'display', '');
        setStyle(tb.el, 'width', `${curW.toFixed(1)}px`);
        setStyle(tb.el, 'height', `${rTok.h.toFixed(1)}px`);
        setStyle(
          tb.el,
          'transform',
          `translate3d(${lerp(cx - curW / 2, rCol.x, glide).toFixed(1)}px,${lerp(rTok.y, rCol.y, glide).toFixed(1)}px,0) scale(${lerp(lerp(0.9, 1, boxIn), metrics.sD, glide).toFixed(4)})`
        );
        setStyle(tb.el, 'opacity', boxAlpha);
        setStyle(tb.frame, 'opacity', 1 - glide);

        // Box flash when each digit locks in
        let flash = pulseWindow(u, 0.9, 0.95, 0.95, 1.0);
        for (let k = 0; k < ID_LEN; k++) {
          const lockAt = 0.46 + k * 0.1 + 0.07;
          flash = Math.max(flash, 0.45 * pulseWindow(u, lockAt - 0.01, lockAt, lockAt, lockAt + 0.08));
        }
        setStyle(
          tb.frame,
          'boxShadow',
          flash > 0.01
            ? `0 0 ${(18 * flash).toFixed(1)}px rgba(255,255,255,${(0.5 * flash).toFixed(3)}), inset 0 0 ${(12 * flash).toFixed(1)}px rgba(255,255,255,${(0.24 * flash).toFixed(3)})`
            : ''
        );

        let html = '';
        if (u > 0.04) {
          const len = Math.round(lerp(charUnits(tokens[ti]), ID_LEN, morphW));
          for (let k = 0; k < len; k++) {
            const startAt = 0.46 + k * 0.1;
            if (len === ID_LEN && u >= startAt) {
              const locked = u >= startAt + 0.07;
              if (locked) textSound.settled++;
              const glow = locked ? Math.max(0.22, 1 - (u - startAt - 0.07) / 0.18) * (1 - glide) : 0;
              html += locked ? `<b style="${lockGlow(glow)}">${idStr[k]}</b>` : `<b class="dim">${idStr[k]}</b>`;
            } else {
              textSound.rolling++;
              const gChar = SCRAMBLE_GLYPHS[(hash3(ti, k, frameTick) * SCRAMBLE_GLYPHS.length) | 0];
              html += `<i>${gChar}</i>`;
            }
          }
        }
        if (html !== tb.shown) {
          tb.shown = html;
          tb.v.innerHTML = html;
        }
      }

      // 5 small digits sitting below each token box -> launching UPWARD into the box!
      const subAlpha = stagger(pSubIds, ti, tokenCount, 0.6) * (1 - diss);
      const subBaseY = rTok.y + rTok.h + fontSize * 0.42;
      tdigs[ti].forEach((digEl, dIdx) => {
        const launchStart = 0.46 + dIdx * 0.1;
        const launch = ease.inOut3(invLerp(u, launchStart, launchStart + 0.07));
        const op = subAlpha * (1 - invLerp(u, launchStart + 0.049, launchStart + 0.07));
        setStyle(digEl, 'opacity', op);
        if (op <= 0) return;
        const sc = lerp(16 / fontSize, 1, launch);
        const dx = cx + (dIdx - 2) * digSpread * sc;
        const dy = lerp(subBaseY, cy, launch);
        setStyle(
          digEl,
          'transform',
          `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) translate(-50%,-50%) scale(${sc.toFixed(3)})`
        );
      });

      // Embedding vector heat-map waterfall
      const er = erows[ti];
      const rowProg = stagger(pVecs, ti, tokenCount, 0.55);
      if (rowProg <= 0 || diss >= 1) {
        setStyle(er.row, 'display', 'none');
        continue;
      }
      setStyle(er.row, 'display', '');
      setStyle(er.row, 'opacity', clamp(rowProg * 5) * (1 - diss));
      const colLead = clamp((rowProg - 0.12) / 0.88) * visibleCols;
      const squeeze = diss > 0 ? `scale(${(1 - diss * 0.6).toFixed(3)},${(1 - diss * 0.85).toFixed(3)})` : '';
      er.cells.forEach((cell, cIdx) => {
        setStyle(cell, 'opacity', clamp(colLead - cIdx));
        setStyle(cell, 'transform', squeeze);
      });
      const leadIdx = colLead > 0 && colLead < visibleCols ? Math.floor(colLead) : -1;
      if (leadIdx !== er.cur) {
        if (er.cur >= 0) er.cells[er.cur]?.classList.remove('cur');
        if (leadIdx >= 0) er.cells[leadIdx]?.classList.add('cur');
        er.cur = leadIdx;
      }
    }

    // Caret tracking & fade
    const cIdx = Math.min(charCount - 1, Math.floor(typed));
    const cBox = metrics.A[cIdx];
    if (cBox) {
      const after = typed >= charCount || typed > cIdx;
      setStyle(
        caretEl,
        'transform',
        `translate3d(${(cBox.x + (after ? cBox.w : 0) + 3).toFixed(1)}px,${(cBox.y + (cBox.h - fontSize * 1.05) / 2).toFixed(1)}px,0)`
      );
      const caretAlpha =
        invLerp(elapsedSec, retypeAt - 0.3, retypeAt) *
        (1 - invLerp(pageT, 1.0, 3.0)) *
        (Math.sin(elapsedSec * 6) > -0.2 || typed < charCount ? 1 : 0);
      setStyle(caretEl, 'opacity', caretAlpha);
    }

    setStyle(embedHead, 'opacity', pulseWindow(pageT, 16.6, 18.0, 22.6, 24.0));
  }

  function vecRects(): VecRect[] {
    if (!metrics) return [];
    return metrics.Dr.map((row, idx) => ({
      x: metrics!.left + row.x + metrics!.arW,
      y: metrics!.top + row.y,
      w: metrics!.vecW,
      h: row.h,
      t0: dissolveAt(idx),
      ti: idx,
      hot: hotSet.has(tokens[idx]),
      lit: litSet.has(tokens[idx]),
    }));
  }

  return {
    layout,
    update,
    vecRects,
    retype: (delaySec = 0.35, nowSec = lastElapsed) => {
      retypeAt = nowSec + delaySec;
    },
    tokenCount,
    textSound,
    destroy: () => {
      stageEl.replaceChildren();
      mPara.remove();
      mTokens.remove();
    },
  };
}
