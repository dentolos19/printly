import { DownloadIcon, FileAudioIcon, FileIcon, FileTextIcon } from "lucide-react";

import { Button } from "#/components/ui/button";

export type FileAttachmentProps = {
  fileName: string;
  fileSize: number;
  fileType: string;
  url: string;
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileAttachment({ fileName, fileSize, fileType, url }: FileAttachmentProps) {
  if (fileType.startsWith("image/"))
    return (
      <a
        className="overflow-hidden rounded-2xl border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        href={url}
        rel="noopener noreferrer"
        target="_blank"
      >
        <img alt={fileName} className="max-h-72 w-auto max-w-full object-contain" loading="lazy" src={url} />
      </a>
    );

  if (fileType.startsWith("video/"))
    return (
      <video
        aria-label={fileName}
        className="max-h-72 max-w-full rounded-2xl border"
        controls
        preload="metadata"
        src={url}
      />
    );

  const Icon = fileType.startsWith("audio/")
    ? FileAudioIcon
    : /pdf|text|document/.test(fileType)
      ? FileTextIcon
      : FileIcon;

  return (
    <div className="flex max-w-full items-center gap-3 rounded-2xl border p-2 pl-3">
      <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-medium">{fileName}</p>
        <p className="text-xs text-muted-foreground">{formatFileSize(fileSize)}</p>
      </div>
      <Button asChild className="shrink-0" size="icon" variant="ghost">
        <a aria-label={`Download ${fileName}`} download={fileName} href={url} rel="noopener noreferrer" target="_blank">
          <DownloadIcon />
        </a>
      </Button>
    </div>
  );
}
