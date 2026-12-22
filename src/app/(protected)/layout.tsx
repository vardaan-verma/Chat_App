import {
  AuthProvider,
  NavMenu,
  OnlineCheckWrapper,
  QueryProvider,
  SessionProviderWrapper,
  SocketLayout,
  StoreProvider,
} from "@/components";
import { FcmNotificationsManager } from "@/components/FcmNotificationsManager";
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <StoreProvider>
      <SessionProviderWrapper>
        <AuthProvider>
          <QueryProvider>
            <SocketLayout>
              <div className="flex flex-col h-dvh w-full overflow-x-hidden">
                <NavMenu />
                <FcmNotificationsManager />
                <main className="flex-1 min-h-0 overflow-x-hidden">
                  <OnlineCheckWrapper>
                    {children}
                  </OnlineCheckWrapper>
                </main>
              </div>
            </SocketLayout>
          </QueryProvider>
        </AuthProvider>
      </SessionProviderWrapper>
    </StoreProvider>
  );
}
