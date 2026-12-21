"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import { toast } from "sonner";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui";
import { uploadMyProfileAvatar } from "@/services/auth/auth-operations";
import { resolveBackendAvatarUrl } from "@/lib/avatars";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { setUser } from "@/lib/redux/slices/user-slice";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/config";
import {
  AlertCircle,
  Camera,
  ImagePlus,
  Loader2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MiB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image."));
    img.src = src;
  });
}

async function renderCroppedSquareBlob(
  imageSrc: string,
  cropArea: Area,
  size = 512,
): Promise<{ blob: Blob; fileName: string }> {
  const image = await loadImage(imageSrc);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context is unavailable.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    cropArea.x,
    cropArea.y,
    cropArea.width,
    cropArea.height,
    0,
    0,
    size,
    size,
  );

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.9),
  );
  if (webpBlob && webpBlob.type === "image/webp") {
    return { blob: webpBlob, fileName: "avatar.webp" };
  }

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!pngBlob) {
    throw new Error("Failed to encode cropped image.");
  }
  return { blob: pngBlob, fileName: "avatar.png" };
}

interface AvatarCropDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AvatarCropDialog({
  open,
  onOpenChange,
}: AvatarCropDialogProps) {
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const currentUser = useAppSelector((state) => state.user.user);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const resetState = useCallback(() => {
    setImageSrc((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  useEffect(() => {
    if (!open) {
      resetState();
    }
  }, [open, resetState]);

  const updatePreview = useCallback(async (src: string, area: Area) => {
    try {
      const { blob } = await renderCroppedSquareBlob(src, area, 128);
      const nextUrl = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch {
      // Ignore transient preview errors
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setErrorMsg("Please select a valid JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setErrorMsg("Image exceeds the 5 MiB size limit.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setImageSrc((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };

  const onCropComplete = useCallback(
    (_croppedArea: Area, pixels: Area) => {
      setCroppedAreaPixels(pixels);
      if (imageSrc) {
        void updatePreview(imageSrc, pixels);
      }
    },
    [imageSrc, updatePreview],
  );

  const handleSavePhoto = async () => {
    if (!imageSrc || !croppedAreaPixels || uploading) return;
    setErrorMsg(null);
    try {
      setUploading(true);
      const { blob, fileName } = await renderCroppedSquareBlob(
        imageSrc,
        croppedAreaPixels,
        512,
      );
      const { user: updated } = await uploadMyProfileAvatar(blob, fileName);
      if (currentUser) {
        dispatch(
          setUser({
            ...currentUser,
            avatarId: updated.avatarId || currentUser.avatarId,
            avatarUrl: resolveBackendAvatarUrl(
              updated.avatarUrl,
              updated.avatarId,
            ),
          }),
        );
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.chats.all }),
        qc.invalidateQueries({ queryKey: ["messages"] }),
      ]);
      toast.success("Profile photo updated.");
      onOpenChange(false);
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to upload profile photo. Please try another image.";
      setErrorMsg(message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!uploading) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-primary" />
            Update Profile Photo
          </DialogTitle>
          <DialogDescription>
            Choose a JPG, PNG, or WebP image (max 5 MiB), drag to reposition,
            and zoom to frame your square profile photo.
          </DialogDescription>
        </DialogHeader>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          className="hidden"
          onChange={handleFileChange}
          data-testid="avatar-file-input"
        />

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!imageSrc ? (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center space-y-3 bg-muted/20">
            <ImagePlus className="h-10 w-10 text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-sm font-medium">Select a photo from device</p>
              <p className="text-xs text-muted-foreground">
                JPG, PNG, or WebP up to 5 MiB · Optimized to 512×512 WebP
              </p>
            </div>
            <Button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              data-testid="choose-photo-btn"
            >
              Choose Image
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative h-64 sm:h-72 w-full overflow-hidden rounded-xl bg-black">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="rect"
                showGrid
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <ZoomOut className="h-4 w-4 text-muted-foreground shrink-0" />
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  aria-label="Zoom"
                  onChange={(e) => setZoom(Number(e.target.value))}
                  disabled={uploading}
                  className="w-full accent-primary cursor-pointer"
                />
                <ZoomIn className="h-4 w-4 text-muted-foreground shrink-0" />
              </div>

              {previewUrl && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-muted-foreground">
                    Preview:
                  </span>
                  <div className="h-12 w-12 rounded-full overflow-hidden border bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Cropped preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-start">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                <ImagePlus className="h-4 w-4 mr-1.5" />
                Choose Another Image
              </Button>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void handleSavePhoto()}
            disabled={!imageSrc || !croppedAreaPixels || uploading}
            data-testid="save-avatar-btn"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Photo"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
