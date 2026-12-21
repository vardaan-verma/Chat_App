"use client";
import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { getSocket } from "@/features/socket/connection";
import { emitUserOnline } from "@/features/socket/events";
import { INITIALIZE_SOCKET } from "@/lib/redux/chatSocketActions";
import { queryKeys } from "@/lib/config";

/**
 * Keeps Socket.IO synchronized with browser visibility and network recovery
 * without interrupting healthy connections.
 */
export function useOnlineStatusSync() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const token = useAppSelector((state) => state.user.token);
  const lastActiveRef = useRef<number>(Date.now());
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const performHealthCheck = useCallback(async () => {
    const socket = getSocket();
    if (!socket || !token || !socket.connected) return false;

    return new Promise<boolean>((resolve) => {
      const timeout = setTimeout(() => {
        resolve(false);
      }, 5000);
      socket.emit(
        "ping",
        { timestamp: Date.now() },
        (response?: { timestamp?: number }) => {
          clearTimeout(timeout);
          resolve(Boolean(response && response.timestamp));
        },
      );
    });
  }, [token]);

  const forceReconnection = useCallback(() => {
    if (!token) return;
    const socket = getSocket();
    if (socket && socket.connected) {
      return;
    }

    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    reconnectTimeoutRef.current = setTimeout(() => {
      const current = getSocket();
      if (current) {
        if (!current.connected) {
          current.connect();
        }
      } else {
        dispatch({ type: INITIALIZE_SOCKET, payload: { token } });
      }
    }, 300);
  }, [dispatch, token]);

  const handleVisibilityChange = useCallback(async () => {
    if (document.hidden || !token) return;

    const timeSinceLastActive = Date.now() - lastActiveRef.current;
    lastActiveRef.current = Date.now();

    const socket = getSocket();
    if (!socket || !socket.connected) {
      forceReconnection();
      return;
    }

    if (timeSinceLastActive > 30_000) {
      const isHealthy = await performHealthCheck();
      if (!isHealthy) {
        socket.connect();
      } else {
        emitUserOnline();
      }
    }
  }, [token, performHealthCheck, forceReconnection]);

  const handleOnline = useCallback(() => {
    if (!token) return;
    const socket = getSocket();
    if (!socket || !socket.connected) {
      forceReconnection();
    } else {
      void queryClient.invalidateQueries({ queryKey: queryKeys.chats.all });
    }
  }, [token, forceReconnection, queryClient]);

  useEffect(() => {
    if (!token) return;

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
    };
  }, [token, handleVisibilityChange, handleOnline]);

  return {
    forceReconnection,
    performHealthCheck,
  };
}
