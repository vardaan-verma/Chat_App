"use client";

import {
  useAppDispatch,
  useAppSelector,
  useOnlineStatusSync,
} from "@/hooks";
import {
  INITIALIZE_SOCKET,
  TERMINATE_SOCKET,
} from "@/lib/redux/chatSocketActions";
import { useEffect, useRef } from "react";

export function SocketLayout({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.user.token);
  const hasInitialized = useRef(false);

  useOnlineStatusSync();

  useEffect(() => {
    if (token && !hasInitialized.current) {
      hasInitialized.current = true;
      dispatch({ type: INITIALIZE_SOCKET, payload: { token } });
    } else if (!token && hasInitialized.current) {
      hasInitialized.current = false;
      dispatch({ type: TERMINATE_SOCKET });
    }
  }, [token, dispatch]);

  return <>{children}</>;
}
