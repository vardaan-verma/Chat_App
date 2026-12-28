"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormError } from "@/components";
import { Button, Input, Label } from "@/components/ui";
import { DEFAULT_LOGIN_REDIRECT } from "@/routes";
import { loginWithUserId } from "@/services/auth/auth-operations";
import { useI18n } from "@/context/I18nProvider";
import { BadgeCheck, Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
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
          user.role === "SUPER_ADMIN"
            ? "/super-admin"
            : user.role === "ADMIN"
              ? "/admin"
              : DEFAULT_LOGIN_REDIRECT,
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
    <div className="relative overflow-hidden w-full max-w-[430px] rounded-3xl bg-white/85 dark:bg-[#111A2B]/80 backdrop-blur-xl border border-[#D3DDE8]/90 dark:border-white/15 shadow-2xl p-6 sm:p-8 flex flex-col gap-5">
      {/* Subtle Diagonal Glass Reflection */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/25 dark:via-white/5 to-transparent"
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#0F1B2D] dark:text-[#E6EDF7]">
            {t.auth.signIn}
          </h2>
          <p className="text-sm text-[#5B6B80] dark:text-[#9AABC2] mt-0.5">
            {lang === "hi"
              ? "जारी रखने के लिए अपना यूज़र आईडी और पासवर्ड दर्ज करें"
              : "Enter your User ID and password to continue"}
          </p>
        </div>

        {/* Language Segmented Pill */}
        <div
          role="group"
          aria-label="Language"
          className="inline-flex items-center p-1 rounded-full bg-[#E9F0F6] dark:bg-[#1A2538] border border-[#D3DDE8] dark:border-[#23314A] shrink-0"
        >
          <button
            type="button"
            onClick={() => setLang("en")}
            className={cn(
              "px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors",
              lang === "en"
                ? "bg-[#1E3F73] text-white dark:bg-[#4FD1E6] dark:text-[#06202A]"
                : "text-[#5B6B80] dark:text-[#9AABC2]",
            )}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLang("hi")}
            className={cn(
              "px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors",
              lang === "hi"
                ? "bg-[#1E3F73] text-white dark:bg-[#4FD1E6] dark:text-[#06202A]"
                : "text-[#5B6B80] dark:text-[#9AABC2]",
            )}
          >
            हिन्दी
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="relative z-10 space-y-4">
        {/* User ID */}
        <div className="space-y-1.5">
          <Label
            htmlFor="userId"
            className="text-xs font-medium text-[#0F1B2D] dark:text-[#E6EDF7]"
          >
            {t.auth.userId}
          </Label>
          <div className="flex items-center gap-2">
            <div
              aria-hidden="true"
              className="hidden dark:flex w-[52px] h-[52px] shrink-0 rounded-xl bg-gradient-to-br from-[#1E3F73] to-[#133646] border border-[#4FD1E6]/40 items-center justify-center"
            >
              <BadgeCheck className="h-5 w-5 text-[#4FD1E6]" />
            </div>
            <div className="relative flex-1 flex items-center">
              <User className="dark:hidden h-4 w-4 text-[#5B6B80] absolute left-3.5 pointer-events-none" />
              <Input
                id="userId"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder={t.auth.userIdPlaceholder}
                type="text"
                disabled={isPending}
                autoComplete="username"
                className="h-[52px] pl-10 dark:pl-4 rounded-xl bg-white/90 dark:bg-[#162238]/90 border-[#D3DDE8] dark:border-[#23314A] focus-visible:border-[#19C3DC]"
                required
              />
            </div>
          </div>
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <Label
            htmlFor="password"
            className="text-xs font-medium text-[#0F1B2D] dark:text-[#E6EDF7]"
          >
            {t.auth.password}
          </Label>
          <div className="flex items-center gap-2">
            <div
              aria-hidden="true"
              className="hidden dark:flex w-[52px] h-[52px] shrink-0 rounded-xl bg-gradient-to-br from-[#1E3F73] to-[#133646] border border-[#4FD1E6]/40 items-center justify-center"
            >
              <Lock className="h-5 w-5 text-[#4FD1E6]" />
            </div>
            <div className="relative flex-1 flex items-center">
              <Lock className="dark:hidden h-4 w-4 text-[#5B6B80] absolute left-3.5 pointer-events-none" />
              <Input
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  lang === "hi" ? "अपना पासवर्ड दर्ज करें" : "Enter your password"
                }
                type={showPassword ? "text" : "password"}
                disabled={isPending}
                autoComplete="current-password"
                className="h-[52px] pl-10 dark:pl-4 pr-11 rounded-xl bg-white/90 dark:bg-[#162238]/90 border-[#D3DDE8] dark:border-[#23314A] focus-visible:border-[#19C3DC]"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 h-9 w-9 rounded-full flex items-center justify-center text-[#5B6B80] dark:text-[#9AABC2] hover:bg-muted"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <FormError message={error} />

        <Button
          type="submit"
          disabled={isPending}
          className="w-full h-[52px] rounded-full font-semibold bg-[#1E3F73] hover:bg-[#14294F] text-white dark:bg-[#4FD1E6] dark:text-[#06202A] dark:hover:opacity-95"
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

      <footer className="relative z-10 text-center pt-1">
        <p className="text-xs text-[#5B6B80] dark:text-[#9AABC2]">
          {lang === "hi"
            ? "खाते आपके व्यवस्थापक द्वारा बनाए जाते हैं।"
            : "Accounts are created by your administrator."}
        </p>
      </footer>
    </div>
  );
};

export { LoginForm };
export default LoginForm;
