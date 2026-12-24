'use client';

import { Pencil, Eraser } from 'lucide-react';

interface Props {
  tool: 'pen' | 'eraser';
  setTool: (tool: 'pen' | 'eraser') => void;
}

export default function ToolPalette({ tool, setTool }: Props) {
  const style = (active: boolean) =>
    `rounded-full p-3 transition-all ${
      active ? '-translate-y-2 bg-gray-900 text-white' : 'text-gray-600'
    }`;

  return (
    <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 gap-3 rounded-full border border-gray-200 bg-white/90 px-5 py-2 shadow-xl backdrop-blur">
      <button aria-label="Pen" onClick={() => setTool('pen')} className={style(tool === 'pen')}>
        <Pencil size={24} />
      </button>
      <button aria-label="Eraser" onClick={() => setTool('eraser')} className={style(tool === 'eraser')}>
        <Eraser size={24} />
      </button>
    </div>
  );
}