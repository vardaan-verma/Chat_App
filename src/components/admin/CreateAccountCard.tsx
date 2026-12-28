"use client";

import { useState } from "react";
import { ALL_AVATAR_IDS } from "@/lib/avatars";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  UserAvatar,
} from "@/components/ui";
import { Check, UserPlus } from "lucide-react";

export interface RoleOption {
  value: string;
  label: string;
}

interface CreateAccountCardProps {
  title: string;
  description: string;
  roleOptions?: RoleOption[];
  defaultRole?: string;
  submitLabel: string | ((selectedRole: string) => string);
  submitting: boolean;
  onCreate: (payload: {
    role?: string;
    userId?: string;
    displayName?: string;
    avatarId?: string;
  }) => Promise<boolean>;
}

export function CreateAccountCard({
  title,
  description,
  roleOptions,
  defaultRole = "",
  submitLabel,
  submitting,
  onCreate,
}: CreateAccountCardProps) {
  const [role, setRole] = useState(
    roleOptions && roleOptions.length > 0 ? roleOptions[0].value : defaultRole,
  );
  const [userId, setUserId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarId, setAvatarId] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onCreate({
      ...(role ? { role } : {}),
      ...(userId.trim() ? { userId: userId.trim() } : {}),
      ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
      ...(avatarId ? { avatarId } : {}),
    });
    if (ok) {
      setUserId("");
      setDisplayName("");
      setAvatarId("");
    }
  };

  const buttonText =
    typeof submitLabel === "function" ? submitLabel(role) : submitLabel;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <UserPlus className="h-5 w-5" /> {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
        >
          {roleOptions && roleOptions.length > 0 && (
            <div className="space-y-1">
              <Label>Account Role</Label>
              <div className="inline-flex h-10 w-full rounded-md border border-input bg-muted/30 p-1">
                {roleOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={submitting}
                    onClick={() => setRole(opt.value)}
                    className={`flex-1 rounded text-xs font-semibold transition ${
                      role === opt.value
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="create-acct-user-id">User ID (optional)</Label>
            <Input
              id="create-acct-user-id"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="Auto-generate if blank"
              disabled={submitting}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="create-acct-display-name">
              Display Name (optional)
            </Label>
            <Input
              id="create-acct-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Alex"
              disabled={submitting}
            />
          </div>

          <div className="md:col-span-3 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <Label className="text-sm font-semibold">
                  Choose Profile Avatar
                </Label>
                <p className="text-xs text-muted-foreground">
                  Select any of the 20 illustrated avatars, or leave on Auto to
                  assign the next unused avatar.
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1.5 self-start sm:self-auto">
                <UserAvatar
                  avatarId={avatarId || "avatar-01"}
                  name={avatarId || "Auto"}
                  size="sm"
                  className={!avatarId ? "opacity-60" : ""}
                />
                <span className="text-xs font-medium">
                  {avatarId ? `Selected: ${avatarId}` : "Auto-assign"}
                </span>
                {avatarId && (
                  <button
                    type="button"
                    className="text-xs text-primary underline ml-1"
                    onClick={() => setAvatarId("")}
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 max-h-56 overflow-y-auto rounded-md border bg-muted/20 p-3 justify-items-center">
              {ALL_AVATAR_IDS.map((aid) => {
                const isSelected = avatarId === aid;
                return (
                  <button
                    key={aid}
                    type="button"
                    disabled={submitting}
                    aria-label={`Select ${aid}`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      setAvatarId((prev) => (prev === aid ? "" : aid))
                    }
                    className={`relative flex flex-col items-center gap-1 rounded-xl p-1.5 transition ${
                      isSelected
                        ? "ring-2 ring-primary ring-offset-2 bg-primary/10"
                        : "hover:bg-accent/60"
                    }`}
                    title={aid}
                  >
                    <UserAvatar avatarId={aid} name={aid} size="admin" />
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground">
                      {aid.replace("avatar-", "#")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Creating..." : buttonText}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
