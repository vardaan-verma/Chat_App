import type { Metadata } from "next";
import { config } from "@/config";
import { SettingsForm } from "@/components";
import { PangongPixelFooter } from "@/components/PangongPixelFooter";

export const metadata: Metadata = {
  title: `Settings | ${config.appName}`,
  description: `Customize your ${config.appName} experience`,
};

export default function SettingsPage() {
  return (
    <div className="min-h-full flex flex-col justify-between">
      <div className="w-full flex items-center justify-center py-10 px-4">
        <div className="space-y-6 w-full max-w-4xl">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
            <p className="text-muted-foreground">
              Customize your {config.appName} experience.
            </p>
          </div>
          <SettingsForm />
        </div>
      </div>
      <PangongPixelFooter />
    </div>
  );
}
