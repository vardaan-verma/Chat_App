"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { ConnectionRecoveryHookReturn, ConnectionState } from "@/types";
import { getSocket } from "@/features/socket/connection";
import { INITIALIZE_SOCKET } from "@/lib/redux/chatSocketActions";

export function useConnectionRecovery(): ConnectionRecoveryHookReturn {
  const connectionState = useAppSelector(
    (state) => state.connection.connectionState,
  );
  const token = useAppSelector((state) => state.user.token);
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const performConnectionRecovery = useCallback(async () => {
    const socket = getSocket();
    if (socket && !socket.connected) {
      socket.connect();
    } else if (!socket && token) {
      dispatch({ type: INITIALIZE_SOCKET, payload: { token } });
    }
    await queryClient.invalidateQueries();
  }, [dispatch, token, queryClient]);

  return {
    performConnectionRecovery,
    isRecovering: connectionState === ConnectionState.RECONNECTING,
  };
}
