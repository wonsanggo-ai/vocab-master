import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, ShieldCheck, Undo2, X } from 'lucide-react';

interface MaskRect {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  w: number; // normalized 0..1
  h: number; // normalized 0..1
}

interface ImageAnonymizerModalProps {
  imageDataUrl: string;
  fileName: string;
  onCancel: () => void;
  onConfirm: (resultDataUrl: string, anonymized: boolean) => void;
}

export const ImageAnonymizerModal: React.FC<ImageAnonymizerModalProps> = ({
  imageDataUrl,
  fileName,
  onCancel,
  onConfirm,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [rects, setRects] = useState<MaskRect[]>([]);
  const [draftRect, setDraftRect] = useState<MaskRect | null>(null);
  const [maskStyle, setMaskStyle] = useState<'solid' | 'labeled'>('labeled');
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setImgLoaded(true);
    };
    img.src = imageDataUrl;
  }, [imageDataUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !imgLoaded) return;

    const maxDisplayWidth = 880;
    const scale = Math.min(1, maxDisplayWidth / img.naturalWidth);
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const drawBox = (r: MaskRect, isDraft = false) => {
      const rx = r.x * w;
      const ry = r.y * h;
      const rw = r.w * w;
      const rh = r.h * h;

      ctx.save();
      if (isDraft) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      } else {
        ctx.fillStyle = maskStyle === 'solid' ? '#0F172A' : '#1B365D';
        ctx.fillRect(rx, ry, rw, rh);
        if (maskStyle === 'labeled' && rw >= 48 && rh >= 18) {
          ctx.fillStyle = '#E2E8F0';
          const fontSize = Math.max(11, Math.min(18, Math.floor(rh * 0.45)));
          ctx.font = `700 ${fontSize}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('익명 처리', rx + rw / 2, ry + rh / 2);
        }
      }
      ctx.restore();
    };

    rects.forEach((r) => drawBox(r, false));
    if (draftRect) drawBox(draftRect, true);
  }, [imgLoaded, rects, draftRect, maskStyle]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const bounds = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (e.clientY - bounds.top) / bounds.height));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    dragStartRef.current = pt;
    setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return;
    const pt = getNormalizedPoint(e);
    const start = dragStartRef.current;
    setDraftRect({
      x: Math.min(start.x, pt.x),
      y: Math.min(start.y, pt.y),
      w: Math.abs(pt.x - start.x),
      h: Math.abs(pt.y - start.y),
    });
  };

  const handlePointerUp = () => {
    if (!dragStartRef.current) return;
    if (draftRect && draftRect.w > 0.008 && draftRect.h > 0.008) {
      setRects((prev) => [...prev, draftRect]);
    }
    dragStartRef.current = null;
    setDraftRect(null);
  };

  const exportMaskedImage = (applyMasks: boolean) => {
    const img = imgRef.current;
    if (!img) {
      onConfirm(imageDataUrl, false);
      return;
    }

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const outW = Math.round(img.naturalWidth * scale);
    const outH = Math.round(img.naturalHeight * scale);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) {
      onConfirm(imageDataUrl, false);
      return;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, 0, 0, outW, outH);

    if (applyMasks && rects.length > 0) {
      rects.forEach((r) => {
        const rx = r.x * outW;
        const ry = r.y * outH;
        const rw = r.w * outW;
        const rh = r.h * outH;
        ctx.fillStyle = maskStyle === 'solid' ? '#0F172A' : '#1B365D';
        ctx.fillRect(rx, ry, rw, rh);
        if (maskStyle === 'labeled' && rw >= 60 && rh >= 22) {
          ctx.fillStyle = '#E2E8F0';
          const fontSize = Math.max(13, Math.min(24, Math.floor(rh * 0.45)));
          ctx.font = `700 ${fontSize}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('익명 처리', rx + rw / 2, ry + rh / 2);
        }
      });
    }

    const compressed = outCanvas.toDataURL('image/jpeg', 0.84);
    onConfirm(compressed, applyMasks && rects.length > 0);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#1B365D] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
              <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0" />
              학생 답안 익명화 (이름 · 학번 가리기)
            </div>
            <p className="text-xs text-sky-100 truncate mt-0.5">
              {fileName} — 학생 이름·학번·반 영역을 마우스나 터치로 드래그해 가려 주세요.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-white/15 text-white shrink-0"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMaskStyle('labeled')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                maskStyle === 'labeled'
                  ? 'bg-[#1B365D] text-white border-[#1B365D]'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
              }`}
            >
              익명 라벨 가리기
            </button>
            <button
              type="button"
              onClick={() => setMaskStyle('solid')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                maskStyle === 'solid'
                  ? 'bg-[#1B365D] text-white border-[#1B365D]'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
              }`}
            >
              검은색 가리기
            </button>
            <span className="text-xs text-slate-500 ml-1">
              가림 영역: <strong className="text-slate-800">{rects.length}개</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={rects.length === 0}
              onClick={() => setRects((prev) => prev.slice(0, -1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              실행 취소
            </button>
            <button
              type="button"
              disabled={rects.length === 0}
              onClick={() => setRects([])}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-40"
            >
              <Eraser className="w-3.5 h-3.5" />
              모두 지우기
            </button>
          </div>
        </div>

        {/* Canvas Area */}
        <div className="flex-1 overflow-auto bg-slate-200/70 p-4 flex items-start justify-center">
          {imgLoaded ? (
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="max-w-full h-auto rounded-lg shadow-lg border border-slate-300 cursor-crosshair touch-none bg-white"
            />
          ) : (
            <div className="py-16 text-sm text-slate-500">이미지를 불러오는 중...</div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">
            가림 영역은 이미지에 영구적으로 합성되어 저장되므로 원본 학생 이름이 복원되지 않습니다.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportMaskedImage(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              가리기 없이 사용
            </button>
            <button
              type="button"
              onClick={() => exportMaskedImage(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs"
            >
              <Check className="w-4 h-4" />
              {rects.length > 0 ? `익명화 적용 후 저장 (${rects.length}곳)` : '이미지 저장'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
