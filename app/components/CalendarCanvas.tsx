'use client';

import { useEffect, useState } from 'react';
import { getStroke } from 'perfect-freehand';

function getSvgPathFromStroke(stroke: number[][]) {
  if (!stroke.length) return '';
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ['M', ...stroke[0], 'Q'] as (string | number)[]
  );
  d.push('Z');
  return d.join(' ');
}

const STYLE = { size: 3.5, thinning: 0.5, smoothing: 0.5, streamline: 0.5 };

interface Props {
  dateLabel: string;
  tool: 'pen' | 'eraser';
  onExportImage?: (dateLabel: string, base64Png: string) => void;
  onEmpty?: (dateLabel: string) => void;
}

export default function CalendarCanvas({ dateLabel, tool, onExportImage, onEmpty }: Props) {
  const [strokes, setStrokes] = useState<number[][][]>([]);
  const [current, setCurrent] = useState<number[][]>([]);
  const [loaded, setLoaded] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const key = `strokes-${dateLabel}`;

  useEffect(() => {
    const saved = localStorage.getItem(key);
    if (saved) setStrokes(JSON.parse(saved));
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(key, JSON.stringify(strokes));
    if (strokes.length === 0) onEmpty?.(dateLabel);
  }, [key, strokes, loaded]);

  const handlePointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== 'pen' && e.pointerType !== 'mouse') return;
    const starting = e.type === 'pointerdown';
    if (!starting && e.buttons !== 1) return;
    if (starting) e.currentTarget.setPointerCapture(e.pointerId);

    const rect = e.currentTarget.getBoundingClientRect();
    setSize({ width: rect.width, height: rect.height });
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (tool === 'eraser') {
      setStrokes((prev) =>
        prev.filter((s) => !s.some(([px, py]) => Math.hypot(px - x, py - y) < 8))
      );
      return;
    }
    const point = [x, y, e.pressure];
    setCurrent((prev) => (starting ? [point] : [...prev, point]));
  };

  const finishStroke = () => {
    if (current.length === 0) return;
    setStrokes((prev) => [...prev, current]);
    setCurrent([]);
  };

  const exportForOCR = (e: React.MouseEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.closest('[data-cell]')!.getBoundingClientRect();
    const width = size.width || box.width;
    const height = size.height || box.height;

    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(2, 2);
    ctx.fillStyle = '#111827';
    strokes.forEach((s) => ctx.fill(new Path2D(getSvgPathFromStroke(getStroke(s, STYLE)))));

    onExportImage?.(dateLabel, canvas.toDataURL('image/png').split(',')[1]);
  };

  const all = current.length ? [...strokes, current] : strokes;

  return (
    <div data-cell className="relative h-full w-full">
      <svg
        onPointerDown={handlePointer}
        onPointerMove={handlePointer}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className="h-full w-full touch-none cursor-crosshair"
      >
        {all.map((s, i) => (
          <path key={i} d={getSvgPathFromStroke(getStroke(s, STYLE))} fill="#111827" />
        ))}
      </svg>

      {strokes.length > 0 && (
        <div className="absolute right-1 top-1 flex gap-1">
          <button onClick={exportForOCR} className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">
            Read
          </button>
          <button onClick={() => setStrokes([])} className="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] text-gray-700">
            Clear
          </button>
        </div>
      )}
    </div>
  );
}