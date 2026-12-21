"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/config";
import { setUser } from "@/lib/redux/slices/user-slice";
import { deleteMyProfileAvatar } from "@/services/auth/auth-operations";
import { resolveBackendAvatarUrl } from "@/lib/avatars";
import { Badge, Button, Input, Label, UserAvatar } from "@/components/ui";
import { AvatarCropDialog } from "@/components/profile/AvatarCropDialog";
import { useI18n } from "@/context/I18nProvider";
import { Camera, RotateCcw } from "lucide-react";

export function ProfileForm() {
  const user = useAppSelector((state) => state.user.user);
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const { t } = useI18n();
  const [cropOpen, setCropOpen] = useState(false);
  const [reverting, setReverting] = useState(false);

  if (!user) {
    return (
      <p className="text-sm text-muted-foreground">{t.profile.loading}</p>
    );
  }

  const hasCustomPhoto = Boolean(
    user.avatarUrl && user.avatarUrl.includes("/api/v1/users/"),
  );

  const handleRevertAvatar = async () => {
    try {
      setReverting(true);
      const { user: updated } = await deleteMyProfileAvatar();
      dispatch(
        setUser({
          ...user,
          avatarId: updated.avatarId || user.avatarId,
          avatarUrl: resolveBackendAvatarUrl(null, updated.avatarId),
        }),
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.chats.all }),
        qc.invalidateQueries({ queryKey: ["messages"] }),
      ]);
      toast.success("Reverted to illustrated avatar.");
    } catch {
      toast.error("Failed to reset profile photo.");
    } finally {
      setReverting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar
            avatarId={user.avatarId}
            src={user.avatarUrl}
            role={user.role}
            name={user.name || user.username}
            size="profile"
          />
          <div className="space-y-1">
            <p className="text-lg font-semibold">
              {user.name || user.username}
            </p>
            <p className="text-sm text-muted-foreground">@{user.username}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setCropOpen(true)}
            disabled={reverting}
            data-testid="open-avatar-crop-btn"
          >
            <Camera className="h-4 w-4 mr-1.5" />
            {hasCustomPhoto ? "Change Photo" : "Upload Photo"}
          </Button>
          {hasCustomPhoto && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleRevertAvatar()}
              disabled={reverting}
              data-testid="revert-avatar-btn"
            >
              <RotateCcw className="h-4 w-4 mr-1.5" />
              {reverting ? "Resetting..." : "Use Illustrated Avatar"}
            </Button>
          )}
        </div>
      </div>

      <AvatarCropDialog open={cropOpen} onOpenChange={setCropOpen} />

      <div className="space-y-4">
        <div className="space-y-1">
          <Label>{t.profile.userId}</Label>
          <Input value={user.username || ""} readOnly disabled />
        </div>
        <div className="space-y-1">
          <Label>{t.profile.displayName}</Label>
          <Input value={user.name || user.username || ""} readOnly disabled />
        </div>
        <div className="flex items-center gap-3 pt-2">
          <div>
            <Label className="block mb-1">{t.profile.role}</Label>
            <Badge variant="outline">{user.role}</Badge>
          </div>
          <div>
            <Label className="block mb-1">{t.profile.status}</Label>
            <Badge
              variant={user.status === "ACTIVE" ? "default" : "destructive"}
            >
              {user.status}
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
