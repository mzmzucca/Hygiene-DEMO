'use client';

import { useEffect, useRef } from 'react';
import type { PointerEvent } from 'react';

type SignaturePadProps = {
  value: string;
  onChange: (value: string) => void;
  label: string;
};

const CANVAS_WIDTH = 900;
const CANVAS_HEIGHT = 220;

export function SignaturePad({
  value,
  onChange,
  label,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const hasDrawnRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context) return;

    context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    hasDrawnRef.current = Boolean(value);

    if (!value) return;

    const image = new Image();
    image.onload = () => {
      context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      context.drawImage(image, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    };
    image.src = value;
  }, [value]);

  function getPosition(
    event: PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) {
    const rect = canvas.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context) return;

    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);

    const position = getPosition(event, canvas);
    context.beginPath();
    context.moveTo(position.x, position.y);
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#0f172a';

    drawingRef.current = true;
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context || !drawingRef.current) return;

    event.preventDefault();
    const position = getPosition(event, canvas);
    context.lineTo(position.x, position.y);
    context.stroke();
    hasDrawnRef.current = true;
  }

  function finishDrawing() {
    const canvas = canvasRef.current;

    if (!canvas || !drawingRef.current) return;

    drawingRef.current = false;

    if (hasDrawnRef.current) {
      onChange(canvas.toDataURL('image/png'));
    }
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context) return;

    drawingRef.current = false;
    hasDrawnRef.current = false;
    context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    onChange('');
  }

  return (
    <div className="rounded-lg border border-slate-300 bg-white overflow-hidden">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        aria-label={label}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrawing}
        onPointerCancel={finishDrawing}
        className="block w-full h-36 sm:h-40 cursor-crosshair touch-none"
        style={{ touchAction: 'none' }}
      />

      <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-3 py-2">
        <span className="text-xs text-slate-500">
          Sign above using your finger, stylus or mouse.
        </span>

        <button
          type="button"
          onClick={clearSignature}
          className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
