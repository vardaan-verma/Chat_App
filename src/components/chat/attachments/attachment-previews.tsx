"use client";

import { useState, useCallback } from "react";
import {
  Crop,
  Download,
  File as FileIcon,
  FileText,
  Film,
  ImageIcon,
  Music,
  X,
} from "lucide-react";
import { ImageCropDownloadDialog } from "./ImageCropDownloadDialog";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { AttachmentResponse } from "@/types";
import {
  FileArchive,
  FileAudio,
  FileImage,
  FileSpreadsheet,
  FileVideo,
} from "lucide-react";
import { FaFilePdf } from "react-icons/fa";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Button,
} from "@/components/ui";

interface AttachmentPreviewProps {
  file: File | AttachmentResponse;
  onRemove?: () => void;
  className?: string;
}

export function AttachmentPreview({
  file,
  onRemove,
  className,
}: AttachmentPreviewProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const isFile = file instanceof File;
  const url = isFile ? URL.createObjectURL(file) : file.url;
  const type = isFile ? file.type : file.type;
  const name = isFile ? file.name : file.name;

  const getIcon = useCallback(() => {
    if (type.startsWith("image/")) return <ImageIcon className="h-6 w-6" />;
    if (type.startsWith("video/")) return <Film className="h-6 w-6" />;
    if (type.startsWith("audio/")) return <Music className="h-6 w-6" />;
    if (type.startsWith("text/")) return <FileText className="h-6 w-6" />;
    return <FileIcon className="h-6 w-6" />;
  }, [type]);

  const handleClick = useCallback(() => {
    if (type.startsWith("image/")) {
      setPreviewOpen(true);
    } else {
      window.open(url, "_blank");
    }
  }, [type, url]);

  return (
    <>
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogTrigger asChild>
          <div
            className={cn(
              "group relative flex items-center gap-2 rounded-md border p-2 hover:bg-muted/50",
              className,
            )}
            onClick={handleClick}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded bg-muted">
              {getIcon()}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="truncate text-sm font-medium">{name}</p>
              <p className="text-xs text-muted-foreground">
                {(file as File).size > 1024 * 1024
                  ? `${((file as File).size / (1024 * 1024)).toFixed(2)} MB`
                  : `${((file as File).size / 1024).toFixed(2)} KB`}
              </p>
            </div>
            {onRemove && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 opacity-0 group-hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove();
                }}
                aria-label={`Remove ${file.name}`}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </DialogTrigger>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{file.name}</DialogTitle>
          </DialogHeader>
          <div className="relative aspect-video w-full overflow-hidden rounded-lg">
            <Image
              src={url || "/placeholder.svg"}
              alt={file.name}
              fill
              className="object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const getFileIcon = (type: string) => {
  if (type.startsWith("image/")) return FileImage;
  if (type.startsWith("video/")) return FileVideo;
  if (type.startsWith("audio/")) return FileAudio;
  if (type.includes("pdf")) return FaFilePdf;
  if (
    type.includes("spreadsheet") ||
    type.includes("excel") ||
    type.includes("csv")
  )
    return FileSpreadsheet;
  if (
    type.includes("archive") ||
    type.includes("zip") ||
    type.includes("tar") ||
    type.includes("rar")
  )
    return FileArchive;
  if (type.includes("text") || type.includes("doc") || type.includes("word"))
    return FileText;
  return FileIcon;
};

interface FilePreviewProps {
  file: AttachmentResponse;
  className?: string;
}

function formatBytes(rawSize: string): string {
  const bytes = Number(rawSize);
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function FilePreview({ file, className }: FilePreviewProps) {
  const [open, setOpen] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const isImage = file.type === "image" || file.type.startsWith("image/");
  const isVideo = file.type === "video" || file.type.startsWith("video/");
  const FileIcon = getFileIcon(file.type);
  const downloadUrl = file.url.replace(/\?preview=1$/, "");
  const sizeLabel = formatBytes(file.size);

  return (
    <div className={cn("rounded-md overflow-hidden p-2 max-w-xs", className)}>
      {isImage ? (
        <div className="space-y-1">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={file.url}
                alt={file.name}
                className="max-h-60 w-auto rounded object-cover cursor-pointer"
              />
            </DialogTrigger>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between pr-6">
                  <span className="truncate">{file.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setOpen(false);
                        setCropOpen(true);
                      }}
                    >
                      <Crop className="h-3.5 w-3.5 mr-1" />
                      Crop
                    </Button>
                    <Button asChild size="sm">
                      <a href={downloadUrl} download={file.name}>
                        <Download className="h-3.5 w-3.5 mr-1" />
                        Download
                      </a>
                    </Button>
                  </div>
                </DialogTitle>
              </DialogHeader>
              <div className="flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={file.url}
                  alt={file.name}
                  className="max-h-[75vh] w-auto rounded object-contain"
                />
              </div>
            </DialogContent>
          </Dialog>
          <div className="flex items-center justify-between text-xs text-muted-foreground gap-2">
            <span className="truncate max-w-[130px]">{file.name}</span>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setCropOpen(true)}
                className="inline-flex items-center gap-1 underline hover:text-foreground"
              >
                <Crop className="h-3 w-3" />
                Crop
              </button>
              <a
                href={downloadUrl}
                download={file.name}
                className="inline-flex items-center gap-1 underline hover:text-foreground"
              >
                <Download className="h-3 w-3" />
                Download
              </a>
            </div>
          </div>
          <ImageCropDownloadDialog
            open={cropOpen}
            onOpenChange={setCropOpen}
            imageUrl={file.url}
            fileName={file.name}
          />
        </div>
      ) : isVideo ? (
        <div className="space-y-1">
          <video
            src={downloadUrl}
            controls
            preload="metadata"
            className="max-h-60 w-full rounded bg-black"
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="truncate max-w-[160px]">
              {file.name}
              {sizeLabel ? ` · ${sizeLabel}` : ""}
            </span>
            <a
              href={downloadUrl}
              download={file.name}
              className="underline ml-2 shrink-0"
            >
              Download
            </a>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 p-1">
          <FileIcon className="h-6 w-6 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {file.type.toUpperCase()}
              {sizeLabel ? ` · ${sizeLabel}` : ""}
            </p>
          </div>
          <a
            href={downloadUrl}
            download={file.name}
            className="text-xs underline text-primary shrink-0 ml-2"
          >
            Download
          </a>
        </div>
      )}
    </div>
  );
}

interface AttachmentPreviewsProps {
  attachments: AttachmentResponse[];
  isOwn: boolean;
}

export function AttachmentPreviews({
  attachments,
  isOwn,
}: AttachmentPreviewsProps) {
  return (
    <div
      className={cn(
        "grid gap-2",
        isOwn ? "justify-items-end" : "justify-items-start",
      )}
    >
      {attachments.map((attachment, index) => (
        <FilePreview
          key={index}
          file={attachment}
          className={cn(isOwn ? "bg-primary/10" : "bg-muted/50", "max-w-full")}
        />
      ))}
    </div>
  );
}
