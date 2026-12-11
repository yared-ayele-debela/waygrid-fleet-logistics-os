import { useRef, useState } from 'react';
import { FileText, Trash2, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface UploadedFileItem {
  id: string;
  name: string;
  sizeKb: number;
  type: string;
  uploadedAt: string;
  file?: File;
}

export interface FileUploadProps {
  files: UploadedFileItem[];
  onAddFiles: (newFiles: UploadedFileItem[]) => void;
  onRemoveFile?: (id: string) => void;
  accept?: string;
  maxSizeMb?: number;
  multiple?: boolean;
  disabled?: boolean;
  label?: string;
  helperText?: string;
  className?: string;
}

export function FileUpload({
  files,
  onAddFiles,
  onRemoveFile,
  accept = '.pdf,.png,.jpg,.jpeg,.csv',
  maxSizeMb = 10,
  multiple = true,
  disabled = false,
  label = 'Upload documents',
  helperText = 'PDF, PNG, JPG or CSV up to 10 MB',
  className,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    const accepted: UploadedFileItem[] = [];
    for (const file of Array.from(fileList)) {
      if (file.size > maxSizeMb * 1024 * 1024) {
        setError(`"${file.name}" exceeds the ${maxSizeMb} MB limit.`);
        continue;
      }
      accepted.push({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        type: file.type || 'application/octet-stream',
        uploadedAt: new Date().toISOString(),
        file,
      });
    }

    if (accepted.length > 0) {
      onAddFiles(accepted);
    }
  };

  return (
    <div className={cn('space-y-3', className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => {
          if (!disabled) inputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) processFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-7 text-center transition-colors',
          disabled
            ? 'border-border bg-subtle/40 opacity-60 cursor-not-allowed'
            : dragging
              ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/30 cursor-pointer'
              : 'border-border bg-subtle/50 hover:border-brand-400 cursor-pointer',
        )}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
          <UploadCloud className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-3 text-sm font-semibold text-ink">{label}</p>
        <p className="mt-1 text-xs text-muted">
          Drag &amp; drop files here, or <span className="text-brand-600 underline">browse</span>
        </p>
        <p className="mt-1 text-[11px] text-muted">{helperText}</p>
        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          disabled={disabled}
          accept={accept}
          onChange={(e) => {
            processFiles(e.target.files);
            e.target.value = '';
          }}
          className="sr-only"
          aria-label={label}
        />
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">{file.name}</p>
                  <p className="text-[11px] text-muted">{file.sizeKb} KB</p>
                </div>
              </div>
              {onRemoveFile && (
                <button
                  type="button"
                  onClick={() => onRemoveFile(file.id)}
                  aria-label={`Remove ${file.name}`}
                  className="rounded-lg p-1 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
