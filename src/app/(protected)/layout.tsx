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
import { FloatingInsuranceBackground } from "@/components/FloatingInsuranceBackground";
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
              <div className="relative flex flex-col h-dvh w-full overflow-x-hidden bg-background">
                <FloatingInsuranceBackground />
                <NavMenu />
                <FcmNotificationsManager />
                <main className="relative z-10 flex-1 min-h-0 overflow-x-hidden">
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
