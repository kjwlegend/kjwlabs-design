import React, { useEffect, useRef } from 'react';

export type SceneStyle = 'pixel' | 'hologram' | 'papercut';
export type ActorKind = 'girl' | 'cat';

export interface PixelCityCanvasProps {
  styleMode?: SceneStyle;
  actor?: ActorKind;
  actorScale?: number; // 1.0 = default
  actorX?: number; // 0..1 normalized horizontal position (defaults to animated walk)
  animateWalk?: boolean;
  showSelection?: boolean;
  showMorphOutline?: boolean;
  showCars?: boolean;
  showHud?: boolean;
  hudScore?: string;
  tintHex?: string;
  timeOffset?: number;
  paused?: boolean;
  className?: string;
}

const SHOPS = [
  { x: 10, w: 46, h: 42, roof: '#4e2a4f', wall: '#281d38', sign: '夜猫咖啡', signBg: '#1c1229', signCol: '#ff9d52' },
  { x: 60, w: 40, h: 48, roof: '#344169', wall: '#1f2848', sign: '阿明面馆', signBg: '#131d38', signCol: '#ffd966' },
  { x: 106, w: 46, h: 44, roof: '#59335e', wall: '#2a1c3f', sign: '拾音唱片', signBg: '#2b1335', signCol: '#ff71c8' },
  { x: 170, w: 58, h: 46, roof: '#1d6f74', wall: '#18374a', sign: '便利店', signBg: '#0f2c33', signCol: '#69f7b8' },
  { x: 236, w: 36, h: 58, roof: '#6b335c', wall: '#311a3e', sign: '长乐旅社', signBg: '#33112d', signCol: '#ff8a47', vertical: true },
  { x: 280, w: 48, h: 40, roof: '#2d4d73', wall: '#1a2c47', sign: '阿强修车', signBg: '#102138', signCol: '#7cc7ff' },
];

const TOWERS = [
  { x: 16, w: 22, h: 98, col: '#18244d' },
  { x: 46, w: 28, h: 112, col: '#1c2a5a' },
  { x: 96, w: 18, h: 132, col: '#2b2458', spire: true }, // Retro pearl tower
  { x: 128, w: 26, h: 108, col: '#192a5e' },
  { x: 162, w: 24, h: 138, col: '#1d326b', antenna: true },
  { x: 192, w: 32, h: 122, col: '#19295c' },
  { x: 230, w: 24, h: 104, col: '#1f2854' },
  { x: 264, w: 30, h: 116, col: '#17234a' },
  { x: 302, w: 24, h: 92, col: '#152044' },
];

function drawGirlSprite(ctx: CanvasRenderingContext2D, cx: number, bottomY: number, scale: number, walkPhase: number, mode: SceneStyle) {
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);
  const bob = Math.abs(Math.sin(walkPhase * 2)) * -1.8;
  const legL = Math.sin(walkPhase * 2) * 2.4;
  const legR = -legL;
  ctx.translate(0, bob);

  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = mode === 'hologram' ? 'rgba(90, 232, 255, 0.85)' : col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // Shadow
  ctx.fillStyle = mode === 'papercut' ? 'rgba(65,36,24,0.22)' : 'rgba(0,0,0,0.42)';
  ctx.fillRect(-7, -1, 14, 3);

  // Legs & boots
  px(-4, -8 + legL * 0.4, 3, 6, '#36263d');
  px(1, -8 + legR * 0.4, 3, 6, '#36263d');
  px(-5, -3 + legL * 0.4, 4, 2, '#ff6a1a');
  px(1, -3 + legR * 0.4, 4, 2, '#ff6a1a');

  // Skirt / Jacket
  px(-6, -15, 12, 7, '#e2464b'); // red jacket
  px(-3, -14, 6, 6, '#f6efe4'); // white inner shirt
  px(-6, -10, 12, 3, '#2b3252'); // navy skirt
  // Backpack / scarf accent
  px(4, -14, 3, 5, '#ff9a3d');

  // Head & hair
  px(-5, -24, 10, 9, '#ffd7bd'); // face
  px(-6, -26, 12, 4, '#5a2d24'); // hair top
  px(-6, -24, 2, 8, '#5a2d24'); // left locks
  px(4, -24, 2, 7, '#5a2d24'); // right locks
  px(-3, -20, 2, 2, '#1e192b'); // left eye
  px(1, -20, 2, 2, '#1e192b'); // right eye
  px(-2, -17, 4, 1, '#f28b82'); // blush/smile

  // Holding tiny glowing pixel box / camera
  px(3, -12, 5, 4, '#fff4e0');
  px(5, -11, 2, 2, '#ff6a1a');

  if (mode === 'hologram') {
    ctx.strokeStyle = '#6cf4ff';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-7, -27, 14, 27);
  }
  ctx.restore();
}

function drawOrangeCatSprite(ctx: CanvasRenderingContext2D, cx: number, bottomY: number, scale: number, walkPhase: number, mode: SceneStyle) {
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);
  const bob = Math.abs(Math.sin(walkPhase * 2.2)) * -1.4;
  const paw = Math.sin(walkPhase * 2.2) * 2;
  const tailWag = Math.sin(walkPhase * 3.1) * 2.5;
  ctx.translate(0, bob);

  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = mode === 'hologram' ? 'rgba(255, 168, 76, 0.9)' : col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // Shadow
  ctx.fillStyle = mode === 'papercut' ? 'rgba(65,36,24,0.22)' : 'rgba(0,0,0,0.42)';
  ctx.fillRect(-9, -1, 18, 3);

  // Swishing orange tail
  px(-11, -13 + tailWag * 0.5, 4, 3, '#f3842d');
  px(-13, -16 + tailWag, 3, 4, '#ffb259');

  // Paws
  px(-7, -5 + paw * 0.4, 3, 4, '#fff5e4');
  px(-2, -5 - paw * 0.4, 3, 4, '#fff5e4');
  px(4, -5 + paw * 0.4, 3, 4, '#fff5e4');

  // Chubby orange cat body + tabby stripes
  px(-8, -14, 15, 9, '#f58c32');
  px(-6, -10, 11, 5, '#ffe5be'); // cream belly
  px(-5, -14, 2, 3, '#c85b12'); // stripes
  px(-1, -14, 2, 3, '#c85b12');
  px(3, -14, 2, 3, '#c85b12');

  // Cat head + pointy ears
  px(1, -22, 11, 9, '#f79438');
  px(1, -25, 3, 3, '#f79438'); // left ear
  px(9, -25, 3, 3, '#f79438'); // right ear
  px(2, -24, 1, 2, '#ffb6a3'); // inner ear
  px(10, -24, 1, 2, '#ffb6a3');
  px(3, -19, 2, 2, '#1a1a24'); // eye L
  px(8, -19, 2, 2, '#1a1a24'); // eye R
  px(6, -17, 2, 1, '#ff7373'); // pink nose
  px(4, -16, 5, 2, '#fff5e4'); // muzzle

  ctx.restore();
}

export const PixelCityCanvas: React.FC<PixelCityCanvasProps> = ({
  styleMode = 'pixel',
  actor = 'girl',
  actorScale = 1,
  actorX,
  animateWalk = true,
  showSelection = false,
  showMorphOutline = false,
  showCars = true,
  showHud = true,
  hudScore = '002707',
  tintHex,
  timeOffset = 0,
  paused = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 336;
    const H = 189;
    canvas.width = W;
    canvas.height = H;

    let rafId = 0;
    const startTs = performance.now();

    const draw = (now: number) => {
      const t = paused ? timeOffset : (now - startTs) / 1000 + timeOffset;
      ctx.imageSmoothingEnabled = false;

      if (styleMode === 'papercut') {
        // Warm layered paper-cut diorama
        const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
        skyGrad.addColorStop(0, '#f4e3c7');
        skyGrad.addColorStop(0.65, '#f0c69f');
        skyGrad.addColorStop(1, '#d89b79');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, W, H);

        // Paper sun/moon cut-out
        ctx.save();
        ctx.shadowColor = 'rgba(92, 42, 20, 0.25)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        ctx.fillStyle = '#fff6e4';
        ctx.beginPath();
        ctx.arc(276, 44, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Back paper skyline
        ctx.save();
        ctx.shadowColor = 'rgba(72, 32, 16, 0.24)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = -2;
        for (const tw of TOWERS) {
          ctx.fillStyle = '#c88062';
          ctx.fillRect(tw.x, 144 - tw.h * 0.72, tw.w, tw.h * 0.72);
        }
        ctx.restore();

        // Front paper shops
        ctx.save();
        ctx.shadowColor = 'rgba(60, 26, 12, 0.28)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetY = -3;
        for (const sh of SHOPS) {
          ctx.fillStyle = '#e7a97b';
          ctx.fillRect(sh.x, 148 - sh.h, sh.w, sh.h);
          ctx.fillStyle = '#a84b36';
          ctx.fillRect(sh.x - 2, 148 - sh.h - 4, sh.w + 4, 6);
          ctx.fillStyle = '#fff5e0';
          ctx.fillRect(sh.x + 6, 148 - sh.h + 16, sh.w - 12, 14);
        }
        ctx.restore();

        // Paper ground street
        ctx.fillStyle = '#5c3c34';
        ctx.fillRect(0, 146, W, H - 146);
        ctx.fillStyle = '#80574a';
        ctx.fillRect(0, 146, W, 5);
      } else if (styleMode === 'hologram') {
        // Futuristic 3D Wireframe Hologram
        ctx.fillStyle = '#061124';
        ctx.fillRect(0, 0, W, H);

        // Perspective grid floor
        ctx.strokeStyle = 'rgba(64, 224, 255, 0.24)';
        ctx.lineWidth = 0.8;
        for (let gy = 144; gy < H; gy += 7) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(W, gy);
          ctx.stroke();
        }
        for (let gx = -120; gx <= W + 120; gx += 26) {
          ctx.beginPath();
          ctx.moveTo(W / 2 + (gx - W / 2) * 0.35, 144);
          ctx.lineTo(gx, H);
          ctx.stroke();
        }

        // Wireframe towers
        ctx.strokeStyle = 'rgba(72, 212, 255, 0.55)';
        ctx.fillStyle = 'rgba(26, 130, 195, 0.14)';
        for (const tw of TOWERS) {
          const top = 144 - tw.h * 0.85;
          ctx.fillRect(tw.x, top, tw.w, tw.h * 0.85);
          ctx.strokeRect(tw.x + 0.5, top + 0.5, tw.w, tw.h * 0.85);
        }

        // Wireframe shops
        ctx.strokeStyle = 'rgba(255, 132, 62, 0.72)';
        ctx.fillStyle = 'rgba(255, 106, 26, 0.08)';
        for (const sh of SHOPS) {
          const top = 146 - sh.h;
          ctx.fillRect(sh.x, top, sh.w, sh.h);
          ctx.strokeRect(sh.x + 0.5, top + 0.5, sh.w, sh.h);
        }

        // Scanline sweep
        const scanY = (t * 48) % H;
        const sg = ctx.createLinearGradient(0, scanY - 12, 0, scanY + 12);
        sg.addColorStop(0, 'rgba(92,240,255,0)');
        sg.addColorStop(0.5, 'rgba(92,240,255,0.28)');
        sg.addColorStop(1, 'rgba(92,240,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, scanY - 12, W, 24);
      } else {
        // Default signature Pixel Night City ("STAGE 01 / ORANGE DISTRICT")
        const skyGrad = ctx.createLinearGradient(0, 0, 0, 148);
        skyGrad.addColorStop(0, '#0c1535');
        skyGrad.addColorStop(0.6, '#142352');
        skyGrad.addColorStop(1, '#262b63');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, W, H);

        // Twinkling pixel stars
        for (let i = 0; i < 28; i++) {
          const sx = (i * 53 + 17) % W;
          const sy = (i * 29 + 11) % 72;
          const alpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + i));
          ctx.fillStyle = `rgba(255, 246, 214, ${alpha.toFixed(2)})`;
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }

        // Glowing crescent moon
        ctx.save();
        ctx.shadowColor = 'rgba(255, 224, 130, 0.65)';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffe58f';
        ctx.beginPath();
        ctx.arc(278, 42, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#101c42';
        ctx.beginPath();
        ctx.arc(284, 39, 11.5, 0, Math.PI * 2);
        ctx.fill();

        // Distant skyline towers + lit pixel windows
        for (let idx = 0; idx < TOWERS.length; idx++) {
          const tw = TOWERS[idx];
          const top = 146 - tw.h;
          ctx.fillStyle = tw.col;
          ctx.fillRect(tw.x, top, tw.w, tw.h);

          if (tw.spire) {
            // Iconic pearl sphere accent
            ctx.fillStyle = '#92488e';
            ctx.fillRect(tw.x + 7, top - 16, 4, 18);
            ctx.fillStyle = '#d168b5';
            ctx.beginPath();
            ctx.arc(tw.x + 9, top + 12, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(tw.x + 9, top + 34, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          if (tw.antenna) {
            ctx.fillStyle = '#538cff';
            ctx.fillRect(tw.x + tw.w / 2 - 1, top - 14, 2, 14);
          }

          // Lit pixel windows
          for (let wy = top + 8; wy < 110; wy += 7) {
            for (let wx = tw.x + 3; wx < tw.x + tw.w - 4; wx += 5) {
              if ((wx * 7 + wy * 3 + idx) % 5 !== 0) {
                ctx.fillStyle = (wx + wy) % 3 === 0 ? '#55c6ff' : '#ffd573';
                ctx.fillRect(wx, wy, 2.5, 3.5);
              }
            }
          }
        }

        // Foreground neon shops
        for (const sh of SHOPS) {
          const top = 146 - sh.h;
          ctx.fillStyle = sh.wall;
          ctx.fillRect(sh.x, top, sh.w, sh.h);
          ctx.fillStyle = sh.roof;
          ctx.fillRect(sh.x - 1, top - 3, sh.w + 2, 5);

          // Glowing shop windows
          ctx.fillStyle = '#ffcf7d';
          ctx.fillRect(sh.x + 5, 146 - 18, sh.w - 10, 14);
          ctx.fillStyle = '#2c223c';
          ctx.fillRect(sh.x + sh.w / 2 - 1, 146 - 18, 2, 14);

          // Neon sign board
          ctx.fillStyle = sh.signBg;
          ctx.fillRect(sh.x + 3, top + 5, sh.w - 6, 13);
          ctx.strokeStyle = sh.signCol;
          ctx.lineWidth = 0.8;
          ctx.strokeRect(sh.x + 3.5, top + 5.5, sh.w - 7, 12);

          ctx.fillStyle = sh.signCol;
          ctx.font = 'bold 7px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(sh.sign, sh.x + sh.w / 2, top + 14);
        }

        // Wet sidewalk & asphalt road with neon reflections
        ctx.fillStyle = '#25263d';
        ctx.fillRect(0, 146, W, 10);
        ctx.fillStyle = '#14172b';
        ctx.fillRect(0, 156, W, H - 156);
        // Dashed lane markings
        ctx.fillStyle = 'rgba(255, 224, 156, 0.25)';
        for (let dx = 12; dx < W; dx += 28) {
          ctx.fillRect(dx, 171, 14, 2);
        }
        // Subtle neon puddle shimmer
        ctx.fillStyle = 'rgba(105, 247, 184, 0.12)';
        ctx.fillRect(172, 158, 52, 6);
        ctx.fillStyle = 'rgba(255, 113, 200, 0.12)';
        ctx.fillRect(108, 160, 42, 5);
      }

      // Optional tint overlay (used in GUI Inspector demo)
      if (tintHex) {
        ctx.fillStyle = tintHex;
        ctx.globalAlpha = 0.16;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      // Compute actor position
      const walkX =
        actorX !== undefined
          ? actorX * W
          : animateWalk
          ? 88 + ((t * 24) % 168)
          : W * 0.52;
      const actorBottomY = 158;

      // Draw actor
      if (actor === 'cat') {
        drawOrangeCatSprite(ctx, walkX, actorBottomY, actorScale * 1.15, t * 2.6, styleMode);
      } else {
        drawGirlSprite(ctx, walkX, actorBottomY, actorScale * 1.12, t * 2.4, styleMode);
      }

      // Animated morph outline glow (Chapter 02 step 4)
      if (showMorphOutline) {
        const pulse = 0.65 + 0.35 * Math.sin(t * 7);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 130, 46, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 2]);
        ctx.strokeRect(
          walkX - 15 * actorScale,
          actorBottomY - 32 * actorScale,
          30 * actorScale,
          34 * actorScale
        );
        ctx.restore();
      }

      // Orange Studio selection bounding box with 4 square handles
      if (showSelection) {
        const bw = 26 * actorScale;
        const bh = 34 * actorScale;
        const bx = walkX - bw / 2;
        const by = actorBottomY - bh;
        ctx.strokeStyle = '#ff852e';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bh);
        const corners = [
          [bx, by],
          [bx + bw, by],
          [bx, by + bh],
          [bx + bw, by + bh],
        ];
        for (const [cx, cy] of corners) {
          ctx.fillStyle = '#fff';
          ctx.fillRect(cx - 2.5, cy - 2.5, 5, 5);
          ctx.strokeStyle = '#ff6a1a';
          ctx.strokeRect(cx - 2.5, cy - 2.5, 5, 5);
        }
      }

      // Passing foreground pixel cars
      if (showCars && styleMode !== 'papercut') {
        const car1X = ((t * 42) % (W + 80)) - 40;
        const car2X = W + 40 - ((t * 55 + 140) % (W + 80));

        // Purple car moving right
        ctx.fillStyle = styleMode === 'hologram' ? 'rgba(130,220,255,0.4)' : '#6e4ec9';
        ctx.fillRect(car1X, 162, 34, 10);
        ctx.fillRect(car1X + 6, 156, 20, 7);
        ctx.fillStyle = '#9ce6ff';
        ctx.fillRect(car1X + 8, 157, 16, 4);
        ctx.fillStyle = '#ffe58f';
        ctx.fillRect(car1X + 32, 165, 3, 3);
        ctx.fillStyle = '#181822';
        ctx.fillRect(car1X + 5, 170, 6, 4);
        ctx.fillRect(car1X + 23, 170, 6, 4);

        // Magenta car moving left
        ctx.fillStyle = styleMode === 'hologram' ? 'rgba(255,120,200,0.4)' : '#b83c91';
        ctx.fillRect(car2X, 168, 32, 9);
        ctx.fillRect(car2X + 6, 163, 18, 6);
        ctx.fillStyle = '#ffd1f3';
        ctx.fillRect(car2X + 8, 164, 14, 4);
        ctx.fillStyle = '#ff5a5a';
        ctx.fillRect(car2X, 171, 3, 3);
        ctx.fillStyle = '#181822';
        ctx.fillRect(car2X + 4, 175, 6, 4);
        ctx.fillRect(car2X + 21, 175, 6, 4);
      }

      // Retro game HUD overlay
      if (showHud) {
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = styleMode === 'papercut' ? '#5c3c34' : '#f0ddb7';
        ctx.fillText('STAGE 01 / ORANGE DISTRICT', 12, 17);
        ctx.textAlign = 'right';
        ctx.fillText(`SCORE ${hudScore}`, W - 12, 17);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ff8a3d';
        ctx.fillText('♥ ♥ ♥', 12, 28);
      }

      if (!paused) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [styleMode, actor, actorScale, actorX, animateWalk, showSelection, showMorphOutline, showCars, showHud, hudScore, tintHex, timeOffset, paused]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        imageRendering: 'pixelated',
        objectFit: 'cover',
      }}
    />
  );
};
