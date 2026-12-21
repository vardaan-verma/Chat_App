"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CardWrapper, FormError } from "@/components";
import { Button, Input, Label } from "@/components/ui";
import { DEFAULT_LOGIN_REDIRECT } from "@/routes";
import { loginWithUserId } from "@/services/auth/auth-operations";
import { useI18n } from "@/context/I18nProvider";

const LoginForm = (): React.ReactNode => {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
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
    <CardWrapper headerLabel={t.auth.signInTitle}>
      <div className="flex justify-end -mt-2 mb-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setLang(lang === "en" ? "hi" : "en")}
        >
          {lang === "en" ? "हिन्दी" : "English"}
        </Button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="userId">{t.auth.userId}</Label>
          <Input
            id="userId"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder={t.auth.userIdPlaceholder}
            type="text"
            disabled={isPending}
            autoComplete="username"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t.auth.password}</Label>
          <Input
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            type="password"
            disabled={isPending}
            autoComplete="current-password"
            required
          />
        </div>
        <FormError message={error} />
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? t.auth.signingIn : t.auth.signIn}
        </Button>
      </form>
    </CardWrapper>
  );
};

export { LoginForm };
export default LoginForm;
