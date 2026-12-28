"use client";

import { ClientMyWorksView } from "@/components/work/ClientMyWorksView";
import { PangongPixelFooter } from "@/components/PangongPixelFooter";

export default function MyWorksPage() {
  return (
    <div className="min-h-full flex flex-col justify-between">
      <div className="max-w-5xl w-full mx-auto p-4 md:p-6 space-y-6">
        <ClientMyWorksView />
      </div>
      <PangongPixelFooter />
    </div>
  );
}
