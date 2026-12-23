import io from "socket.io-client";
import { getSocketApiUrl } from "@/config";

let socket: SocketIOClient.Socket | null = null;

export function initializeSocket(token: string): SocketIOClient.Socket {
  const activeFlag = (socket as unknown as { active?: boolean } | null)?.active;
  if (socket && (socket.connected || activeFlag)) {
    return socket;
  }

  if (socket) {
    socket.removeAllListeners();
    (socket as unknown as { io?: { removeAllListeners?: () => void } }).io?.removeAllListeners?.();
    socket.disconnect();
    socket = null;
  }

  const apiUrl = getSocketApiUrl();
  if (!apiUrl) {
    console.error("Chat API URL not defined");
    throw new Error("Chat API URL not defined");
  }

  socket = io(apiUrl, {
    withCredentials: true,
    auth: token && token !== "cookie-session" ? { token } : undefined,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
    randomizationFactor: 0.5,
    timeout: 20000,
    upgrade: true,
  } as unknown as SocketIOClient.ConnectOpts);

  if (!socket) {
    throw new Error("Error configuring socket connection");
  }

  return socket;
}

export function getSocket(): SocketIOClient.Socket | null {
  return socket;
}

export function setSocket(newSocket: SocketIOClient.Socket | null): void {
  socket = newSocket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.removeAllListeners();
    (socket as unknown as { io?: { removeAllListeners?: () => void } }).io?.removeAllListeners?.();
    socket.disconnect();
    setSocket(null);
  }
}

export function isSocketConnected(): boolean {
  return Boolean(socket && socket.connected && socket.id);
}
