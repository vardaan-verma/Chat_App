"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/config";
import { setUser } from "@/lib/redux/slices/user-slice";
import {
  changeMyPassword,
  deleteMyProfileAvatar,
} from "@/services/auth/auth-operations";
import { resolveBackendAvatarUrl } from "@/lib/avatars";
import { Badge, Button, Input, Label, UserAvatar } from "@/components/ui";
import { AvatarCropDialog } from "@/components/profile/AvatarCropDialog";
import { useI18n } from "@/context/I18nProvider";
import { ANDROID_APK_DOWNLOAD_URL } from "@/config";
import { Camera, Download, KeyRound, Loader2, RotateCcw, Smartphone } from "lucide-react";

export function ProfileForm() {
  const user = useAppSelector((state) => state.user.user);
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const { t } = useI18n();
  const [cropOpen, setCropOpen] = useState(false);
  const [reverting, setReverting] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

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

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("Please fill in all password fields.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      toast.error("New password must be different from current password.");
      return;
    }
    try {
      setChangingPassword(true);
      await changeMyPassword({ currentPassword, newPassword });
      toast.success("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : "Failed to update password.");
      toast.error(msg);
    } finally {
      setChangingPassword(false);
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

      <form
        onSubmit={handleChangePassword}
        className="border-t pt-6 space-y-4"
        data-testid="change-password-form"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" />
          <h3 className="text-base font-semibold">Change Password</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label htmlFor="current-password">Current Password</Label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={changingPassword}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="new-password">New Password</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={changingPassword}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="confirm-password">Confirm New Password</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={changingPassword}
            />
          </div>
        </div>
        <Button
          type="submit"
          size="sm"
          disabled={changingPassword}
          data-testid="change-password-submit"
        >
          {changingPassword ? (
            <>
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              Updating...
            </>
          ) : (
            "Update Password"
          )}
        </Button>
      </form>

      <div className="border-t pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Smartphone className="h-5 w-5 text-primary shrink-0" />
          <div>
            <p className="text-sm font-semibold">InsureTalk Android App</p>
            <p className="text-xs text-muted-foreground">
              Download the latest Android APK directly to your phone.
            </p>
          </div>
        </div>
        <Button asChild size="sm" variant="outline" className="w-fit">
          <a
            href={ANDROID_APK_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Download className="h-4 w-4 mr-1.5" />
            Download APK
          </a>
        </Button>
      </div>
    </div>
  );
}
