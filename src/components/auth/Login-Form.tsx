"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormError } from "@/components";
import { InsureTalkWordmark } from "@/components/InsureTalkWordmark";
import { Button, Input, Label } from "@/components/ui";
import { DEFAULT_LOGIN_REDIRECT } from "@/routes";
import { loginWithUserId } from "@/services/auth/auth-operations";
import { useI18n } from "@/context/I18nProvider";
import { Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
import { cn } from "@/lib/utils";

const LoginForm = (): React.ReactNode => {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | undefined>("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const { lang, setLang, t } = useI18n();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmedUserId = userId.trim();
    if (!trimmedUserId || !password) {
      setError(t.auth.missingFields);
      return;
    }

    startTransition(async () => {
      try {
        const { user } = await loginWithUserId({
          userId: trimmedUserId,
          password,
        });

        router.replace(
          user.role === "ADMIN" ? "/admin" : DEFAULT_LOGIN_REDIRECT,
        );
      } catch (err: unknown) {
        const message =
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : t.auth.invalidCredentials;
        setError(message);
      }
    });
  };

  return (
    <div className="flex flex-col items-center gap-6 w-full">
      {/* Top Brand Header */}
      <div className="flex flex-col items-center gap-2 text-center">
        <InsureTalkWordmark size="lg" />
        <p className="text-sm text-muted-foreground">{t.auth.signInTitle}</p>
      </div>

      {/* Rounded Card (24px radius, 1px border) */}
      <div className="w-full rounded-3xl bg-card border border-border p-6 flex flex-col gap-5">
        {/* Language Segmented Pill */}
        <div className="flex justify-end">
          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center p-1 rounded-full bg-muted border border-border"
          >
            <button
              type="button"
              onClick={() => setLang("en")}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                lang === "en"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang("hi")}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                lang === "hi"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              हिन्दी
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="userId" className="text-xs font-medium">
              {t.auth.userId}
            </Label>
            <div className="relative flex items-center">
              <User className="h-4 w-4 text-muted-foreground absolute left-3.5 pointer-events-none" />
              <Input
                id="userId"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder={t.auth.userIdPlaceholder}
                type="text"
                disabled={isPending}
                autoComplete="username"
                className="h-[52px] pl-10 rounded-xl"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-xs font-medium">
              {t.auth.password}
            </Label>
            <div className="relative flex items-center">
              <Lock className="h-4 w-4 text-muted-foreground absolute left-3.5 pointer-events-none" />
              <Input
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                type={showPassword ? "text" : "password"}
                disabled={isPending}
                autoComplete="current-password"
                className="h-[52px] pl-10 pr-11 rounded-xl"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 h-9 w-9 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <FormError message={error} />

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-[52px] rounded-full font-semibold"
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t.auth.signingIn}
              </>
            ) : (
              t.auth.signIn
            )}
          </Button>
        </form>
      </div>

      <p className="text-xs text-muted-foreground text-center">
        {lang === "hi"
          ? "खाते आपके व्यवस्थापक द्वारा बनाए जाते हैं।"
          : "Accounts are created by your administrator."}
      </p>
    </div>
  );
};

export { LoginForm };
export default LoginForm;
