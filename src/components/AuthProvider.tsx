"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { setAuth, clearAuth } from "@/lib/redux/slices/user-slice";
import { TERMINATE_SOCKET } from "@/lib/redux/chatSocketActions";
import { useAppDispatch } from "@/hooks";
import { fetchCurrentUser } from "@/services/auth/auth-operations";
import { resolveBackendAvatarUrl } from "@/lib/avatars";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const loadUser = () => {
      fetchCurrentUser()
        .then(({ user, socketToken }) => {
          if (!active) return;
          dispatch(
            setAuth({
              token: socketToken || "cookie-session",
              user: {
                id: user.id,
                username: user.userId,
                name: user.displayName || user.userId,
                email: "",
                avatarId: user.avatarId || null,
                avatarUrl: resolveBackendAvatarUrl(user.avatarUrl, user.avatarId),
                status: user.status,
                role: user.role,
              },
            }),
          );
          setAuthChecked(true);
        })
        .catch((err: unknown) => {
          if (!active) return;
          const status =
            err && typeof err === "object" && "statusCode" in err
              ? Number((err as { statusCode?: unknown }).statusCode)
              : 0;
          if (status === 401 || status === 403) {
            dispatch({ type: TERMINATE_SOCKET });
            dispatch(clearAuth());
            router.replace("/login");
            return;
          }
          // Transient network/backend restart error: retry automatically
          retryTimer = setTimeout(() => {
            if (active) loadUser();
          }, 2000);
        });
    };

    loadUser();

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [dispatch, router]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
        Verifying session...
      </div>
    );
  }

  return <>{children}</>;
}
