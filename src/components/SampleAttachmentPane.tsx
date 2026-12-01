import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SampleAttachment } from '../types';
import {
  dataUrlToBlobUrl,
  fetchDriveFileDataUrl,
  readFileAsDataUrl,
  uploadFileToDrive,
} from '../utils/standardizationDrive';
import { ImageAnonymizerModal } from './ImageAnonymizerModal';

interface SampleAttachmentPaneProps {
  sampleLabel: string;
  attachment?: SampleAttachment;
  gasUrl?: string;
  onChangeAttachment: (next: SampleAttachment | undefined) => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8MB

export const SampleAttachmentPane: React.FC<SampleAttachmentPaneProps> = ({
  sampleLabel,
  attachment,
  gasUrl,
  onChangeAttachment,
  showToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [driveError, setDriveError] = useState('');
  const [zoom, setZoom] = useState(100);
  const [loadedDataUrl, setLoadedDataUrl] = useState<string | null>(null);

  // Anonymizer modal state
  const [pendingImage, setPendingImage] = useState<{
    dataUrl: string;
    fileName: string;
  } | null>(null);

  const effectiveDataUrl = attachment?.localDataUrl || loadedDataUrl || '';

  // Reset cached Drive data when switching to a different fileId
  useEffect(() => {
    setLoadedDataUrl(null);
    setDriveError('');
    setZoom(100);
  }, [attachment?.driveFileId, attachment?.fileName]);

  // Lazy-fetch private Drive file via Apps Script proxy when needed
  useEffect(() => {
    let cancelled = false;
    if (!attachment?.driveFileId || attachment.localDataUrl || loadedDataUrl || !gasUrl) return;

    setIsLoadingDrive(true);
    setDriveError('');
    void fetchDriveFileDataUrl(gasUrl, attachment.driveFileId).then((res) => {
      if (cancelled) return;
      setIsLoadingDrive(false);
      if (res.ok && res.dataUrl) {
        setLoadedDataUrl(res.dataUrl);
      } else {
        setDriveError(res.error || '드라이브에서 표본 파일을 불러오지 못했습니다.');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [attachment?.driveFileId, attachment?.localDataUrl, loadedDataUrl, gasUrl]);

  // Create safe Blob URL for PDF iframe rendering
  const pdfBlobUrl = useMemo(() => {
    if (attachment?.kind !== 'pdf' || !effectiveDataUrl) return '';
    return dataUrlToBlobUrl(effectiveDataUrl);
  }, [attachment?.kind, effectiveDataUrl]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl && pdfBlobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [pdfBlobUrl]);

  const finalizeAndUpload = async (
    kind: 'image' | 'pdf',
    fileName: string,
    mimeType: string,
    dataUrl: string,
    anonymized: boolean
  ) => {
    const baseAttachment: SampleAttachment = {
      kind,
      fileName,
      mimeType,
      localDataUrl: dataUrl,
      anonymized,
      uploadedAt: new Date().toISOString(),
    };

    if (!gasUrl?.trim()) {
      onChangeAttachment(baseAttachment);
      showToast(
        anonymized
          ? '익명화된 답안 이미지를 로컬에 첨부했습니다. (드라이브 URL 연결 시 자동 동기화)'
          : '표본 답안 파일을 로컬에 첨부했습니다.',
        'success'
      );
      return;
    }

    setIsUploading(true);
    try {
      const res = await uploadFileToDrive(gasUrl, {
        fileName: `${sampleLabel.replace(/\s+/g, '_')}_${fileName}`,
        mimeType,
        dataUrl,
      });
      if (res.ok && res.fileId) {
        onChangeAttachment({
          ...baseAttachment,
          driveFileId: res.fileId,
          driveWebUrl: res.webUrl,
          fileName: res.fileName || fileName,
        });
        showToast('스캔 답안을 학교 구글 드라이브에 안전하게 업로드했습니다.', 'success');
      } else {
        onChangeAttachment(baseAttachment);
        showToast(
          `드라이브 업로드 실패(${res.error || '오류'}) — 로컬 미리보기로 우선 첨부했습니다.`,
          'warning'
        );
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleSelectedFile = async (file: File) => {
    if (file.size > MAX_FILE_BYTES) {
      showToast('파일 크기는 8MB 이하만 업로드할 수 있습니다.', 'warning');
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/');
    if (!isPdf && !isImage) {
      showToast('이미지(JPG, PNG, WebP) 또는 PDF 파일만 업로드할 수 있습니다.', 'warning');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (isImage) {
        // Open anonymizer modal immediately so teacher can mask student name/ID
        setPendingImage({ dataUrl, fileName: file.name });
      } else {
        await finalizeAndUpload('pdf', file.name, 'application/pdf', dataUrl, false);
      }
    } catch {
      showToast('파일을 읽는 중 오류가 발생했습니다.', 'error');
    }
  };

  const handleOpenInNewTab = () => {
    if (!effectiveDataUrl) {
      if (attachment?.driveWebUrl) {
        window.open(attachment.driveWebUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    const blobUrl = dataUrlToBlobUrl(effectiveDataUrl);
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="flex flex-col h-full space-y-2.5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1B365D]">
          {attachment?.kind === 'pdf' ? (
            <FileText className="w-4 h-4 text-rose-600" />
          ) : (
            <ImageIcon className="w-4 h-4 text-[#005596]" />
          )}
          <span>스캔 학생 답안 뷰어 (이미지 · PDF)</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {attachment?.anonymized && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
              <ShieldCheck className="w-3 h-3" /> 익명화됨
            </span>
          )}
          {attachment?.driveFileId ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-extrabold">
              <Cloud className="w-3 h-3" /> 드라이브 동기화됨
            </span>
          ) : attachment ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
              <CloudOff className="w-3 h-3" /> 로컬 첨부
            </span>
          ) : null}
        </div>
      </div>

      {/* Viewer / Dropzone */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleSelectedFile(f);
          e.target.value = '';
        }}
      />

      {!attachment ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void handleSelectedFile(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex-1 min-h-[300px] rounded-2xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center cursor-pointer transition ${
            isDragging
              ? 'border-[#005596] bg-sky-50'
              : 'border-slate-300 bg-white hover:border-[#005596] hover:bg-slate-50'
          }`}
        >
          {isUploading ? (
            <div className="space-y-2 text-[#005596]">
              <Loader2 className="w-8 h-8 animate-spin mx-auto" />
              <div className="text-xs font-bold">학교 구글 드라이브에 업로드 중...</div>
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#005596] flex items-center justify-center mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <div className="text-sm font-extrabold text-[#1B365D]">
                스캔한 학생 답안(이미지 · PDF) 업로드
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
                클릭하거나 파일을 끌어다 놓으세요. (JPG, PNG, WebP, PDF · 최대 8MB)
                <br />
                이미지를 올리면 <strong>이름·학번 가리기(익명화) 도구</strong>가 바로 열립니다.
              </p>
              <div className="mt-3 text-[11px] font-semibold text-slate-500">
                {gasUrl
                  ? '✓ 학교 드라이브 연결됨 — 업로드 시 드라이브에 자동 저장됩니다.'
                  : '※ 드라이브 미연결 상태에서도 이 기기에서 바로 보며 가채점할 수 있습니다.'}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {/* Controls bar */}
          <div className="no-print px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-700 truncate max-w-[180px]" title={attachment.fileName}>
              {attachment.fileName}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {attachment.kind === 'image' && (
                <>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(70, z - 20))}
                    className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600"
                    title="축소"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-bold text-slate-600 w-10 text-center">
                    {zoom}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(220, z + 20))}
                    className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600"
                    title="확대"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  {effectiveDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingImage({
                          dataUrl: effectiveDataUrl,
                          fileName: attachment.fileName,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-emerald-800"
                      title="학생 이름/학번 마스킹 편집"
                    >
                      <ShieldCheck className="w-3 h-3" /> 가리기
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={handleOpenInNewTab}
                className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600"
                title="새 창에서 크게 보기"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700"
              >
                교체
              </button>
              <button
                type="button"
                onClick={() => onChangeAttachment(undefined)}
                className="p-1 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600"
                title="첨부 삭제"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Content area */}
          <div className="flex-1 min-h-[340px] max-h-[540px] overflow-auto bg-slate-100 flex items-start justify-center p-3">
            {isUploading ? (
              <div className="my-auto text-center space-y-2 text-[#005596]">
                <Loader2 className="w-7 h-7 animate-spin mx-auto" />
                <div className="text-xs font-bold">드라이브에 업로드 중...</div>
              </div>
            ) : isLoadingDrive ? (
              <div className="my-auto text-center space-y-2 text-[#005596]">
                <Loader2 className="w-7 h-7 animate-spin mx-auto" />
                <div className="text-xs font-bold">학교 구글 드라이브에서 표본을 불러오는 중...</div>
              </div>
            ) : driveError ? (
              <div className="my-auto text-center space-y-2 p-4">
                <div className="text-xs font-bold text-rose-600">{driveError}</div>
                {attachment.driveWebUrl && (
                  <a
                    href={attachment.driveWebUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#005596] text-white text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> 구글 드라이브에서 직접 열기
                  </a>
                )}
              </div>
            ) : attachment.kind === 'image' && effectiveDataUrl ? (
              <img
                src={effectiveDataUrl}
                alt={attachment.fileName}
                style={{ width: `${zoom}%`, maxWidth: 'none' }}
                className="rounded-lg shadow-sm border border-slate-200 bg-white transition-all"
              />
            ) : attachment.kind === 'pdf' && pdfBlobUrl ? (
              <iframe
                src={pdfBlobUrl}
                title={attachment.fileName}
                className="w-full h-[460px] rounded-lg border border-slate-200 bg-white"
              />
            ) : (
              <div className="my-auto text-center text-xs text-slate-500 p-4 space-y-2">
                <div>드라이브 동기화 URL이 연결되어 있지 않아 원격 파일을 표시할 수 없습니다.</div>
                {attachment.driveWebUrl && (
                  <a
                    href={attachment.driveWebUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#005596] underline font-bold"
                  >
                    구글 드라이브에서 열기
                  </a>
                )}
              </div>
            )}
          </div>

          {attachment.kind === 'pdf' && (
            <div className="no-print px-3 py-1.5 bg-amber-50 border-t border-amber-200 text-[11px] text-amber-900">
              PDF는 바로 미리보기할 수 있습니다. 이름·학번 마스킹이 필요하면 이미지(JPG/PNG)로 스캔하거나 캡처해 올려 주세요.
            </div>
          )}
        </div>
      )}

      {/* Image Anonymizer Modal */}
      {pendingImage && (
        <ImageAnonymizerModal
          imageDataUrl={pendingImage.dataUrl}
          fileName={pendingImage.fileName}
          onCancel={() => setPendingImage(null)}
          onConfirm={(resultDataUrl, anonymized) => {
            const fname = pendingImage.fileName.replace(/\.[^.]+$/, '') + '_anonymized.jpg';
            setPendingImage(null);
            void finalizeAndUpload('image', fname, 'image/jpeg', resultDataUrl, anonymized);
          }}
        />
      )}
    </div>
  );
};
