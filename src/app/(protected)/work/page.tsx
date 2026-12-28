"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/hooks";
import { EmployeeWorkPortal } from "@/components/work/EmployeeWorkPortal";
import { PangongPixelFooter } from "@/components/PangongPixelFooter";

export default function WorkPortalPage() {
  const user = useAppSelector((state) => state.user.user);
  const router = useRouter();

  useEffect(() => {
    if (user && user.role === "CLIENT") {
      router.replace("/chats");
    }
  }, [user, router]);

  if (!user || user.role === "CLIENT") {
    return (
      <div className="p-6 text-center text-muted-foreground">
        Checking employee access...
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col justify-between">
      <div className="max-w-5xl w-full mx-auto p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Employee Work Portal</h1>
          <p className="text-sm text-muted-foreground">
            Register Online or Offline customer works, select services, and mark completed tasks.
          </p>
        </div>
        <EmployeeWorkPortal />
      </div>
      <PangongPixelFooter />
    </div>
  );
}
