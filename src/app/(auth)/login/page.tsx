import { LoginForm } from "@/components";

const Page = (): React.ReactNode => {
  return (
    <div className="relative min-h-screen bg-background flex items-center justify-center px-4 py-8 overflow-hidden">
      {/* Faint Shield Watermark (~6% opacity in top-right) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/insuretalk_logo.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-12 -right-12 w-64 h-64 object-contain opacity-[0.06]"
      />
      <div className="relative z-10 w-full max-w-[412px]">
        <LoginForm />
      </div>
    </div>
  );
};

export default Page;
