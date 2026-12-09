import React, { useRef, useState } from 'react';
import { FileText, Image as ImageIcon, Sparkles, UploadCloud, X } from 'lucide-react';

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function ReportUploadBox({ uploading, uploadError, onSubmitFile, onResetError }) {
  const [dragOver, setDragOver] = useState(false);
  const [stagedFile, setStagedFile] = useState(null); // { name, size, mimeType, isImage, previewUrl, payload, sourceTypeLabel }
  const fileInputRef = useRef(null);

  function processSelectedFile(file) {
    if (!file) return;
    onResetError?.();

    const isImage =
      file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isBinary = isImage || isPdf;

    const reader = new FileReader();
    reader.onload = () => {
      if (isBinary) {
        const dataUrl = String(reader.result || '');
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : '';
        const mimeMatch = dataUrl.match(/^data:([^;]+);/i);
        const mimeType = file.type || mimeMatch?.[1] || (isPdf ? 'application/pdf' : 'image/png');
        setStagedFile({
          name: file.name,
          size: file.size,
          mimeType,
          isImage,
          previewUrl: isImage ? dataUrl : '',
          sourceTypeLabel: isPdf ? 'Uploaded PDF' : 'Uploaded Image',
          payload: { fileDataBase64: base64, mimeType, filename: file.name },
        });
      } else {
        setStagedFile({
          name: file.name,
          size: file.size,
          mimeType: file.type || 'text/plain',
          isImage: false,
          previewUrl: '',
          sourceTypeLabel: 'Uploaded File',
          payload: { content: String(reader.result || ''), filename: file.name },
        });
      }
    };
    if (isBinary) {
      reader.readAsDataURL(file);
    } else {
      reader.readAsText(file);
    }
  }

  function handleInputChange(e) {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
    e.target.value = '';
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  }

  async function handleSubmit() {
    if (!stagedFile || uploading) return;
    const ok = await onSubmitFile(stagedFile.payload, stagedFile.sourceTypeLabel);
    if (ok) {
      setStagedFile(null);
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json"
        onChange={handleInputChange}
        className="hidden"
        aria-label="Upload medical report document or image"
      />

      {!stagedFile ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
            dragOver
              ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/30'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 hover:border-teal-600 dark:hover:border-teal-500'
          }`}
        >
          <div className="mx-auto w-10 h-10 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center mb-2.5">
            <UploadCloud className="w-5 h-5 text-teal-700 dark:text-teal-400" />
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            Drop your medical report image or PDF here, or <span className="text-teal-700 dark:text-teal-400 underline">browse file</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Supports PNG, JPG, WEBP images, PDF documents, and TXT / CSV / JSON files
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/20 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {stagedFile.isImage && stagedFile.previewUrl ? (
                <img
                  src={stagedFile.previewUrl}
                  alt={`Preview of ${stagedFile.name}`}
                  className="w-16 h-16 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                  {stagedFile.isImage ? (
                    <ImageIcon className="w-6 h-6 text-teal-700 dark:text-teal-400" />
                  ) : (
                    <FileText className="w-6 h-6 text-teal-700 dark:text-teal-400" />
                  )}
                </div>
              )}

              <div className="min-w-0">
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  Ready for AI Analysis
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {stagedFile.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {formatFileSize(stagedFile.size)} · {stagedFile.sourceTypeLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStagedFile(null)}
              aria-label="Remove selected report"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Change File
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white transition-colors disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {uploading ? 'Analyzing Report with AI...' : 'Submit for AI Analysis'}
            </button>
          </div>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200"
        >
          {uploadError}
        </div>
      )}
    </div>
  );
}
