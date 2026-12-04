import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Sun } from 'lucide-react';
import { Lang } from '../../i18n';

interface LabProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

const SOLAR_PRESETS = [
  { alt: 16, mode: 'dawn' as const },
  { alt: 68, mode: 'noon' as const },
  { alt: 11, mode: 'dusk' as const },
];

export const Lab04SpatialOptics: React.FC<LabProps> = ({ step, lang }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [altitude, setAltitude] = useState<number>(SOLAR_PRESETS[0].alt);
  const [skyMode, setSkyMode] = useState<'dawn' | 'noon' | 'dusk'>(SOLAR_PRESETS[0].mode);
  const draggingRef = useRef(false);

  useEffect(() => {
    const p = SOLAR_PRESETS[step % SOLAR_PRESETS.length];
    setAltitude(p.alt);
    setSkyMode(p.mode);
  }, [step]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.clientWidth || 520;
    const H = canvas.clientHeight || 325;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const floorY = H * 0.72;
    const rad = (altitude * Math.PI) / 180;
    // Sun direction vector pointing downward into pavilion from upper-left
    const dirX = Math.cos(rad);
    const dirY = Math.sin(rad);

    // Sky atmosphere gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, floorY);
    if (skyMode === 'dawn') {
      skyGrad.addColorStop(0, '#101933');
      skyGrad.addColorStop(0.65, '#3b579c');
      skyGrad.addColorStop(1, '#d9d3c7');
    } else if (skyMode === 'noon') {
      skyGrad.addColorStop(0, '#18377c');
      skyGrad.addColorStop(0.55, '#4b73cc');
      skyGrad.addColorStop(1, '#dce5f7');
    } else {
      skyGrad.addColorStop(0, '#07090e');
      skyGrad.addColorStop(0.6, '#132459');
      skyGrad.addColorStop(1, '#2457ff');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, floorY);

    // Sun disc in sky
    const sunX = W * 0.16 + (1 - altitude / 85) * W * 0.14;
    const sunY = floorY - Math.tan(rad) * W * 0.32;
    const sunGlow = ctx.createRadialGradient(sunX, Math.max(24, sunY), 2, sunX, Math.max(24, sunY), 96);
    sunGlow.addColorStop(0, '#eef1f6');
    sunGlow.addColorStop(0.2, skyMode === 'dusk' ? 'rgba(92,133,255,0.65)' : 'rgba(235,230,215,0.55)');
    sunGlow.addColorStop(1, 'rgba(36,87,255,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, W, floorY);

    // Architectural pavilion geometry coordinates
    const roofTop = H * 0.34;
    const roofBot = H * 0.41;
    const roofLeft = W * 0.22;
    const roofRight = W * 0.86;
    const wallX = W * 0.72;
    const plinthX = W * 0.49;
    const plinthW = W * 0.08;
    const plinthTop = floorY - H * 0.16;

    // Clerestory Volumetric Sun Shaft entering beneath cantilevered roof
    const beamLeftTopX = roofLeft;
    const beamRightTopX = wallX;
    const tanRay = dirX / Math.max(0.14, dirY);
    const hitFloorLeft = beamLeftTopX + (floorY - roofBot) * tanRay;
    const hitFloorRight = beamRightTopX + (floorY - roofBot) * tanRay;

    ctx.save();
    const beamGrad = ctx.createLinearGradient(roofLeft, roofBot, hitFloorRight, floorY);
    beamGrad.addColorStop(0, skyMode === 'dusk' ? 'rgba(92,133,255,0.28)' : 'rgba(244,246,252,0.26)');
    beamGrad.addColorStop(1, 'rgba(36,87,255,0.02)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(roofLeft, roofBot);
    ctx.lineTo(wallX, roofBot);
    ctx.lineTo(Math.min(wallX, hitFloorRight), floorY);
    ctx.lineTo(Math.min(wallX, hitFloorLeft), floorY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Floor Slab & Threshold Water Basin
    ctx.fillStyle = '#181c26';
    ctx.fillRect(0, floorY, W, H - floorY);

    // Water basin reflection on left terrace
    const poolLeft = W * 0.06;
    const poolRight = W * 0.36;
    const waterGrad = ctx.createLinearGradient(poolLeft, floorY, poolRight, floorY + 24);
    waterGrad.addColorStop(0, skyMode === 'dusk' ? '#132869' : '#243c7a');
    waterGrad.addColorStop(1, '#0c111d');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(poolLeft, floorY, poolRight - poolLeft, H * 0.055);
    ctx.strokeStyle = 'rgba(156,184,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(poolLeft, floorY + 1);
    ctx.lineTo(poolRight, floorY + 1);
    ctx.stroke();

    // Sunlit Floor Highlight Patch
    const litStart = Math.max(poolRight, hitFloorLeft);
    const litEnd = Math.min(wallX, hitFloorRight);
    if (litEnd > litStart) {
      ctx.fillStyle = skyMode === 'dusk' ? 'rgba(92,133,255,0.38)' : 'rgba(238,241,246,0.34)';
      ctx.fillRect(litStart, floorY - 2, litEnd - litStart, 4);
    }

    // Cast shadow from central monolith plinth
    const shadowLen = (floorY - plinthTop) * tanRay;
    ctx.fillStyle = 'rgba(7, 9, 14, 0.72)';
    ctx.beginPath();
    ctx.moveTo(plinthX + plinthW, plinthTop);
    ctx.lineTo(plinthX + plinthW + shadowLen, floorY);
    ctx.lineTo(plinthX, floorY);
    ctx.lineTo(plinthX, plinthTop);
    ctx.closePath();
    ctx.fill();

    // Raw concrete cantilever roof + rear wall + central plinth
    ctx.fillStyle = '#252b3b';
    ctx.fillRect(roofLeft, roofTop, roofRight - roofLeft, roofBot - roofTop);
    ctx.fillStyle = '#1c212f';
    ctx.fillRect(wallX, roofBot, W * 0.05, floorY - roofBot);
    ctx.fillStyle = '#2c3448';
    ctx.fillRect(plinthX, plinthTop, plinthW, floorY - plinthTop);

    // Klein Blue focal light strip beneath cantilever
    ctx.fillStyle = '#2457ff';
    ctx.fillRect(roofLeft + 24, roofBot - 2, W * 0.24, 2.5);

    // Architectural section dimension callouts
    ctx.strokeStyle = 'rgba(238,241,246,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W * 0.08, roofTop);
    ctx.lineTo(W * 0.08, floorY);
    ctx.stroke();
    ctx.fillStyle = 'rgba(238,241,246,0.68)';
    ctx.font = '10px "SF Mono", Menlo, monospace';
    ctx.fillText(`ALT ${altitude}°`, W * 0.095, (roofTop + floorY) * 0.5);
  }, [altitude, skyMode]);

  const shadowFactor = (1 / Math.tan((Math.max(8, altitude) * Math.PI) / 180)).toFixed(2);
  const kelvin = skyMode === 'dawn' ? '4200K' : skyMode === 'noon' ? '6100K' : '7800K';

  return (
    <div className="lab-win is-lit">
      <div className="lab-titlebar">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef1f6' }}>
          <Sun size={12} color="#5c85ff" />
          LAB 04 · ARCHITECTURAL SOLAR SECTION
        </span>
        <span>THRESHOLD + RELIGHTING</span>
      </div>

      <div className="lab-body">
        <div className="lab-canvas-stage">
          <div className="lab-canvas-frame">
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setAltitude(Math.round(8 + frac * 74));
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerLeave={() => {
                draggingRef.current = false;
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setAltitude(Math.round(8 + frac * 74));
              }}
              style={{ cursor: 'ew-resize' }}
            />
            <span className="lab-hint-chip">
              {lang === 'zh-CN' ? '拖拽天幕调节太阳高度角' : 'Drag sky horizontally for solar angle'}
            </span>
          </div>
        </div>

        <div className="lab-inspector">
          <div className="lab-inspector-head">
            <span>{lang === 'zh-CN' ? '日照与天光' : 'SOLAR RIG'}</span>
            <button
              type="button"
              onClick={() => {
                setAltitude(16);
                setSkyMode('dawn');
              }}
              style={{ background: 'none', border: 0, padding: 0, color: '#8a93a6', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10 }}
            >
              <RotateCcw size={10} />
              {lang === 'zh-CN' ? '重置' : 'Reset'}
            </button>
          </div>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '太阳高度角' : 'Solar Altitude'}</span>
              <span className="lab-control-val">{altitude}°</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={8}
              max={82}
              value={altitude}
              onChange={(e) => setAltitude(Number(e.target.value))}
            />
          </label>

          <div className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '时段光色' : 'Atmosphere'}</span>
            </div>
            <div className="lab-chip-group">
              {(['dawn', 'noon', 'dusk'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`lab-chip-btn ${skyMode === m ? 'is-active' : ''}`}
                  onClick={() => {
                    setSkyMode(m);
                    setAltitude(m === 'dawn' ? 16 : m === 'noon' ? 68 : 11);
                  }}
                >
                  {lang === 'zh-CN' ? (m === 'dawn' ? '晨光' : m === 'noon' ? '正午' : '暮色') : m.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="lab-telemetry-box">
            <div>SHADOW RATIO: {shadowFactor}× H</div>
            <div>SKY KELVIN: {kelvin}</div>
            <div>SECTION: LIMEN COURTYARD</div>
          </div>
        </div>
      </div>
    </div>
  );
};
