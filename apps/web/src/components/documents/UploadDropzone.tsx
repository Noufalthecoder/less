"use client";

import { FileUp, Loader2, UploadCloud } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export const ACCEPT =
  ".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation";

const EXT = /\.(pdf|docx|pptx)$/i;

export function isSupportedFile(file: File): boolean {
  return EXT.test(file.name);
}

/** Drag-and-drop (or button) upload zone. Calls onFile with the first supported file. */
export function UploadDropzone({
  onFile,
  uploading,
  error,
}: {
  onFile: (file: File) => void;
  uploading: boolean;
  error?: string | null;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);

  const take = (files: FileList | null | undefined) => {
    const file = files?.[0];
    if (!file) return;
    if (!isSupportedFile(file)) {
      setLocalError(`“${file.name}” isn't supported. Use PDF, DOCX or PPTX.`);
      return;
    }
    setLocalError(null);
    onFile(file);
  };

  const shownError = localError ?? error;

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!uploading) take(e.dataTransfer?.files);
        }}
        data-testid="dropzone"
        className={cn(
          "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
          dragging ? "border-lx bg-lx-soft" : "border-border bg-white hover:border-ink/30",
        )}
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-lx-soft text-lx" aria-hidden>
          {uploading ? <Loader2 className="size-5 animate-spin" /> : <UploadCloud className="size-5" />}
        </span>
        <div>
          <p className="text-sm font-medium text-ink">
            {uploading ? "Uploading…" : dragging ? "Drop to upload" : "Drag a document here"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            PDF, DOCX or PPTX · text, tables and page numbers are extracted for citations
          </p>
        </div>
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-lx-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx focus-visible:ring-offset-2 disabled:opacity-50"
        >
          <FileUp className="size-4" aria-hidden /> Choose file
        </button>
        <label htmlFor="doc-file" className="sr-only">
          Document file
        </label>
        <input
          ref={inputRef}
          id="doc-file"
          type="file"
          accept={ACCEPT}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            take(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {shownError && (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {shownError}
        </p>
      )}
    </div>
  );
}
