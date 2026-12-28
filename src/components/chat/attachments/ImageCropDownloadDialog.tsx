"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Crop, Download, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui";

interface ImageCropDownloadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string;
  fileName: string;
  mode?: "download" | "attach";
  onCropComplete?: (croppedFile: File) => void;
}

interface NormRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

type HandleType = "tl" | "tr" | "bl" | "br" | "move" | null;

export function ImageCropDownloadDialog({
  open,
  onOpenChange,
  imageUrl,
  fileName,
  mode = "download",
  onCropComplete,
}: ImageCropDownloadDialogProps) {
  const [crop, setCrop] = useState<NormRect>({
    left: 0.08,
    top: 0.08,
    right: 0.92,
    bottom: 0.92,
  });
  const [downloading, setDownloading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const activeHandle = useRef<HandleType>(null);
  const lastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (open) {
      setCrop({ left: 0.08, top: 0.08, right: 0.92, bottom: 0.92 });
    }
  }, [open]);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    handle: HandleType,
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeHandle.current = handle;
    lastPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeHandle.current || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - lastPos.current.x) / rect.width;
    const dy = (e.clientY - lastPos.current.y) / rect.height;
    lastPos.current = { x: e.clientX, y: e.clientY };

    const minSize = 0.08;
    setCrop((prev) => {
      let { left, top, right, bottom } = prev;
      switch (activeHandle.current) {
        case "tl":
          left = Math.max(0, Math.min(left + dx, right - minSize));
          top = Math.max(0, Math.min(top + dy, bottom - minSize));
          break;
        case "tr":
          right = Math.min(1, Math.max(right + dx, left + minSize));
          top = Math.max(0, Math.min(top + dy, bottom - minSize));
          break;
        case "bl":
          left = Math.max(0, Math.min(left + dx, right - minSize));
          bottom = Math.min(1, Math.max(bottom + dy, top + minSize));
          break;
        case "br":
          right = Math.min(1, Math.max(right + dx, left + minSize));
          bottom = Math.min(1, Math.max(bottom + dy, top + minSize));
          break;
        case "move": {
          const w = right - left;
          const h = bottom - top;
          left = Math.max(0, Math.min(left + dx, 1 - w));
          top = Math.max(0, Math.min(top + dy, 1 - h));
          right = left + w;
          bottom = top + h;
          break;
        }
      }
      return { left, top, right, bottom };
    });
  };

  const handlePointerUp = () => {
    activeHandle.current = null;
  };

  const handleDownloadCropped = async () => {
    const image = imgRef.current;
    if (!image || !image.naturalWidth || !image.naturalHeight) {
      toast.error("Image is not loaded yet.");
      return;
    }
    setDownloading(true);
    try {
      const sx = Math.round(crop.left * image.naturalWidth);
      const sy = Math.round(crop.top * image.naturalHeight);
      const sw = Math.max(
        1,
        Math.round((crop.right - crop.left) * image.naturalWidth),
      );
      const sh = Math.max(
        1,
        Math.round((crop.bottom - crop.top) * image.naturalHeight),
      );

      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);

      const isJpeg = /\.(jpe?g)$/i.test(fileName);
      const mime = isJpeg ? "image/jpeg" : "image/png";
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, 0.92),
      );
      if (!blob) throw new Error("Failed to export cropped image");

      if (mode === "attach" && onCropComplete) {
        const safeName = fileName || (isJpeg ? "pasted.jpg" : "pasted.png");
        const croppedFile = new File([blob], safeName, { type: mime });
        onCropComplete(croppedFile);
        onOpenChange(false);
        toast.success("Cropped image attached.");
        return;
      }

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `cropped_${fileName}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);

      toast.success("Cropped image downloaded.");
      onOpenChange(false);
    } catch {
      toast.error("Could not crop image.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crop className="h-4 w-4" />
            {mode === "attach"
              ? "Crop Pasted Image Before Attaching"
              : "Crop & Download Image"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center justify-center gap-3">
          <div
            ref={boxRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative inline-block w-fit max-w-full select-none overflow-hidden rounded-lg bg-black touch-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={imageUrl}
              crossOrigin="use-credentials"
              alt={fileName}
              className="block max-h-[60vh] max-w-full w-auto h-auto pointer-events-none"
            />

            {/* Dimmed outside + movable crop window */}
            <div
              onPointerDown={(e) => handlePointerDown(e, "move")}
              style={{
                left: `${crop.left * 100}%`,
                top: `${crop.top * 100}%`,
                width: `${(crop.right - crop.left) * 100}%`,
                height: `${(crop.bottom - crop.top) * 100}%`,
                boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.55)",
              }}
              className="absolute border-2 border-white cursor-move"
            >
              <div
                onPointerDown={(e) => handlePointerDown(e, "tl")}
                className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-cyan-400 border-2 border-white cursor-nwse-resize"
              />
              <div
                onPointerDown={(e) => handlePointerDown(e, "tr")}
                className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-cyan-400 border-2 border-white cursor-nesw-resize"
              />
              <div
                onPointerDown={(e) => handlePointerDown(e, "bl")}
                className="absolute -left-2 -bottom-2 h-4 w-4 rounded-full bg-cyan-400 border-2 border-white cursor-nesw-resize"
              />
              <div
                onPointerDown={(e) => handlePointerDown(e, "br")}
                className="absolute -right-2 -bottom-2 h-4 w-4 rounded-full bg-cyan-400 border-2 border-white cursor-nwse-resize"
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Drag any corner freely to adjust width and height (no aspect ratio lock).
          </p>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setCrop({ left: 0, top: 0, right: 1, bottom: 1 })
            }
          >
            <RotateCcw className="h-4 w-4 mr-1.5" />
            Full Image
          </Button>
          <Button
            type="button"
            onClick={handleDownloadCropped}
            disabled={downloading}
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : mode === "attach" ? (
              <Check className="h-4 w-4 mr-1.5" />
            ) : (
              <Download className="h-4 w-4 mr-1.5" />
            )}
            {mode === "attach" ? "Attach Cropped Image" : "Download Cropped Image"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
