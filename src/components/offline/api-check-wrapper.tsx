"use client";
import { useRef } from "react";
import { ApiOfflinePage } from "@/components";
import { useConnectionHealthQuery } from "@/hooks";

export function APICheckWrapper({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useConnectionHealthQuery();
  const hasConnectedOnceRef = useRef(false);

  if (data) {
    hasConnectedOnceRef.current = true;
  }

  if (isLoading || hasConnectedOnceRef.current) {
    return <>{children}</>;
  }

  if (data === false) {
    return <ApiOfflinePage />;
  }

  return <>{children}</>;
}
