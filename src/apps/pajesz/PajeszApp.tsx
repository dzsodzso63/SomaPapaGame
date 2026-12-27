import { useCallback, useEffect, useRef, useState } from 'react';
import { drawPajeszScene } from './drawPajeszScene';
import {
  createInitialWorldState,
  DYE_SWATCHES,
  getAverageLengthCm,
  stepPajeszWorld,
  TOOLS,
  washPajesz,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './pajeszMath';
import { pajeszSound } from './soundEffects';
import type {
  GrowthSpeed,
  PajeszWorldState,
  PointerState,
  ToolId,
} from './types';
import './PajeszApp.css';

function getLengthRank(cm: number): string {
  if (cm < 2) return 'Friss borosta';
  if (cm < 6) return 'Klasszikus pajesz';
  if (cm < 12) return 'Büszke oldalvágány';
  if (cm < 20) return 'Mega-pajesz';
  return 'Rekorder bozont!';
}

export function PajeszApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [activeTool, setActiveTool] = useState<ToolId>('razor');
  const [selectedSwatchId, setSelectedSwatchId] = useState<string>('pink');
  const [growthSpeed, setGrowthSpeed] = useState<GrowthSpeed>('normal');
  const [muted, setMuted] = useState<boolean>(false);
  const [lengthCm, setLengthCm] = useState<number>(3.2);

  const activeToolRef = useRef<ToolId>(activeTool);
  const growthSpeedRef = useRef<GrowthSpeed>(growthSpeed);
  const swatchRef = useRef(
    DYE_SWATCHES.find((s) => s.id === selectedSwatchId) ?? DYE_SWATCHES[0],
  );

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  useEffect(() => {
    growthSpeedRef.current = growthSpeed;
  }, [growthSpeed]);

  useEffect(() => {
    swatchRef.current =
      DYE_SWATCHES.find((s) => s.id === selectedSwatchId) ?? DYE_SWATCHES[0];
  }, [selectedSwatchId]);

  useEffect(() => {
    pajeszSound.setMuted(muted);
  }, [muted]);

  const worldRef = useRef<PajeszWorldState>(createInitialWorldState());
  const pointerRef = useRef<PointerState>({
    x: WORLD_WIDTH * 0.5,
    y: WORLD_HEIGHT * 0.5,
    prevX: WORLD_WIDTH * 0.5,
    prevY: WORLD_HEIGHT * 0.5,
    isDown: false,
    inside: false,
  });

  // Fő animációs ciklus
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const swatch = swatchRef.current;
      const tool = activeToolRef.current;

      const action = stepPajeszWorld(
        worldRef.current,
        dt,
        growthSpeedRef.current,
        tool,
        pointerRef.current,
        swatch.color,
        Boolean(swatch.isRainbow),
      );

      // Hanghatások az interakciókhoz
      if (action.cutCount > 0) {
        pajeszSound.playSnip(tool === 'razor');
      } else if (action.combed) {
        pajeszSound.playCombSwish();
      } else if (action.curled || action.straightened) {
        pajeszSound.playSizzle();
      } else if (action.drying) {
        pajeszSound.playDryerWhoosh();
      } else if (action.dyed || action.gelled || action.serumed) {
        pajeszSound.playSparkle();
      }

      pointerRef.current.prevX = pointerRef.current.x;
      pointerRef.current.prevY = pointerRef.current.y;

      drawPajeszScene(
        ctx,
        worldRef.current,
        pointerRef.current,
        tool,
        swatch.color,
        Boolean(swatch.isRainbow),
      );

      hudTimer += dt;
      if (hudTimer >= 0.15) {
        hudTimer = 0;
        setLengthCm(getAverageLengthCm(worldRef.current.strands));
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const updatePointerPos = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const x = ((clientX - rect.left) / rect.width) * WORLD_WIDTH;
      const y = ((clientY - rect.top) / rect.height) * WORLD_HEIGHT;

      pointerRef.current.x = x;
      pointerRef.current.y = y;
      pointerRef.current.inside = true;
    },
    [],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      updatePointerPos(e.clientX, e.clientY);
      pointerRef.current.prevX = pointerRef.current.x;
      pointerRef.current.prevY = pointerRef.current.y;
      pointerRef.current.isDown = true;
    },
    [updatePointerPos],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      updatePointerPos(e.clientX, e.clientY);
    },
    [updatePointerPos],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      pointerRef.current.isDown = false;
    },
    [],
  );

  const handlePointerLeave = useCallback(() => {
    pointerRef.current.inside = false;
    pointerRef.current.isDown = false;
  }, []);

  const handleWash = useCallback(() => {
    washPajesz(worldRef.current);
    pajeszSound.playWashSplash();
  }, []);

  const handleReset = useCallback(() => {
    worldRef.current = createInitialWorldState();
    setLengthCm(getAverageLengthCm(worldRef.current.strands));
    pajeszSound.playWashSplash();
  }, []);

  const currentToolInfo =
    TOOLS.find((t) => t.id === activeTool) ?? TOOLS[0];

  return (
    <section className="pajesz">
      <div className="pajesz__card">
        {/* Felső állapotsor */}
        <div className="pajesz__hud">
          <div className="pajesz__stats">
            <span className="pajesz__badge">
              📏 Pajesz: <strong>{lengthCm.toFixed(1)} cm</strong>
            </span>
            <span className="pajesz__rank">{getLengthRank(lengthCm)}</span>
          </div>

          <div className="pajesz__actions">
            <div
              className="pajesz__speed-group"
              role="group"
              aria-label="Növekedési sebesség"
            >
              {(
                [
                  { id: 'pause', label: '⏸️ Szünet' },
                  { id: 'normal', label: '🌱 Normál' },
                  { id: 'fast', label: '⚡ Gyors' },
                  { id: 'turbo', label: '🚀 Turbó' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`pajesz__speed-btn ${
                    growthSpeed === item.id ? 'pajesz__speed-btn--active' : ''
                  }`}
                  onClick={() => setGrowthSpeed(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="pajesz__action-btn"
              onClick={handleWash}
              title="Festék, zselé és göndörség lemosása"
            >
              🚿 Mosás
            </button>

            <button
              type="button"
              className="pajesz__action-btn"
              onClick={handleReset}
              title="Pajesz alaphelyzetbe állítása"
            >
              🔄 Újra
            </button>

            <button
              type="button"
              className="pajesz__action-btn"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Hang bekapcsolása' : 'Hang némítása'}
              title={muted ? 'Hang bekapcsolása' : 'Hang némítása'}
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </div>

        {/* Játékvászon */}
        <div className="pajesz__stage-wrap">
          <canvas
            ref={canvasRef}
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
            className="pajesz__canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerLeave}
          />
        </div>

        {/* Aktív eszköz tipp */}
        <div className="pajesz__hint">
          <span>
            <strong>
              {currentToolInfo.icon} {currentToolInfo.name}:
            </strong>{' '}
            {currentToolInfo.hint}
          </span>
        </div>

        {/* Színválasztó sáv (csak ha a Színező aktív) */}
        {activeTool === 'dye' && (
          <div className="pajesz__palette" role="group" aria-label="Hajszínek">
            {DYE_SWATCHES.map((swatch) => (
              <button
                key={swatch.id}
                type="button"
                className={`pajesz__swatch ${
                  selectedSwatchId === swatch.id ? 'pajesz__swatch--active' : ''
                } ${swatch.isRainbow ? 'pajesz__swatch--rainbow' : ''}`}
                style={
                  swatch.isRainbow ? undefined : { backgroundColor: swatch.color }
                }
                onClick={() => setSelectedSwatchId(swatch.id)}
                title={swatch.name}
                aria-label={swatch.name}
              />
            ))}
          </div>
        )}

        {/* Eszköztár */}
        <div className="pajesz__toolbar" role="group" aria-label="Fodrász eszközök">
          {TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className={`pajesz__tool-btn ${
                activeTool === tool.id ? 'pajesz__tool-btn--active' : ''
              }`}
              onClick={() => setActiveTool(tool.id)}
            >
              <span className="pajesz__tool-icon">{tool.icon}</span>
              <span className="pajesz__tool-name">{tool.name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
