"use client";

import { useAppSelector } from "@/hooks";
import { Badge, Input, Label, UserAvatar } from "@/components/ui";
import { useI18n } from "@/context/I18nProvider";

export function ProfileForm() {
  const user = useAppSelector((state) => state.user.user);
  const { t } = useI18n();

  if (!user) {
    return (
      <p className="text-sm text-muted-foreground">{t.profile.loading}</p>
    );
  }

  return (
    <div className="space-y-6">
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
