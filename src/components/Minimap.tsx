import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Compass, Maximize2, Minimize2 } from 'lucide-react';

interface MinimapProps {
  uiScale?: number;
  onAttachCanvas: (canvas: HTMLCanvasElement | null) => void;
  onJump: (normX: number, normY: number) => void;
  onResetCamera: () => void;
}

export function Minimap({ uiScale = 1, onAttachCanvas, onJump, onResetCamera }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const [expanded, setExpanded] = useState(false);

  const w = expanded ? 248 : 162;
  const h = expanded ? 154 : 100;

  useEffect(() => {
    onAttachCanvas(canvasRef.current);
    return () => onAttachCanvas(null);
  }, [onAttachCanvas, expanded]);

  const emitCoords = (e: MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onJump(nx, ny);
  };

  return (
    <div
      style={{ transform: `scale(${uiScale})`, transformOrigin: 'bottom left' }}
      className="rts-hud-bar fixed bottom-2.5 left-2.5 z-20 hidden rounded-lg p-1 sm:block"
    >
      <div className="relative overflow-hidden rounded border border-[#9a7a44]/35">
        <canvas
          ref={canvasRef}
          width={w}
          height={h}
          onMouseDown={(e) => {
            draggingRef.current = true;
            emitCoords(e);
          }}
          onMouseMove={(e) => {
            if (draggingRef.current) emitCoords(e);
          }}
          onMouseUp={() => {
            draggingRef.current = false;
          }}
          onMouseLeave={() => {
            draggingRef.current = false;
          }}
          className="block cursor-crosshair"
        />
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? 'Haritayı küçült' : 'Haritayı büyüt'}
          aria-label={expanded ? 'Haritayı küçült' : 'Haritayı büyüt'}
          className="rts-btn absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded bg-black/70 text-[#e7dcc8] hover:bg-amber-500/80 hover:text-black cursor-pointer"
        >
          {expanded ? <Minimize2 className="h-2.5 w-2.5" /> : <Maximize2 className="h-2.5 w-2.5" />}
        </button>
      </div>

      <div className="mt-0.5 flex items-center justify-between px-0.5 text-[9px] text-[#c7b9a0]">
        <span className="font-semibold tracking-wide uppercase text-[#d8c7a7]">Harita</span>
        <button
          type="button"
          onClick={onResetCamera}
          title="Kamera açısını sıfırla (C)"
          className="flex items-center gap-0.5 rounded px-1 py-0.5 text-[#c7b9a0] hover:bg-white/10 hover:text-amber-200 cursor-pointer"
        >
          <Compass className="h-2.5 w-2.5 text-amber-300" />
          <span>C</span>
        </button>
      </div>
    </div>
  );
}
