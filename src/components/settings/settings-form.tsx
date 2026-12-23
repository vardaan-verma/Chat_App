"use client";

import { motion } from "framer-motion";
import { toast } from "sonner";
import { useSettings } from "@/context/ThemeProvider";
import {
  Button,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import {
  FontSizeSelector,
  SettingsCard,
  SwitchGroup,
  ThemeSelector,
} from "@/components";
import {
  appearanceSwitches,
  notificationSwitches,
  privacySwitches,
} from "@/lib/settings/options";
import { ANDROID_APK_DOWNLOAD_URL, config } from "@/config";
import { Download } from "lucide-react";
import { useI18n } from "@/context/I18nProvider";
import { logoutSession } from "@/services/auth/auth-operations";
import { useRouter } from "next/navigation";

export function SettingsForm() {
  const { setFontSize } = useSettings();
  const { lang, setLang, t } = useI18n();
  const router = useRouter();

  const handleSaveChanges = () => {
    toast.success("Settings saved successfully");
  };

  const handleResetDefaults = () => {
    setFontSize("medium");
    setLang("en");
    toast.success("Settings reset to defaults");
  };

  const handleLogout = async () => {
    try {
      await logoutSession();
    } finally {
      router.replace("/login");
    }
  };

  const footer = (
    <>
      <Button
        variant="outline"
        onClick={handleResetDefaults}
        className="w-full sm:w-auto"
      >
        Reset to Defaults
      </Button>
      <Button onClick={handleSaveChanges} className="w-full sm:w-auto">
        Save Changes
      </Button>
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <Tabs defaultValue="appearance" className="w-full">
        <TabsList className="grid w-full grid-cols-1 sm:grid-cols-3 gap-1">
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
        </TabsList>
        <TabsContent value="appearance">
          <div className="mb-4">
            <SettingsCard
              title={t.settings.languageTitle}
              description={t.settings.languageDesc}
              footer={null}
            >
            <div className="flex gap-3">
              <Button
                type="button"
                variant={lang === "en" ? "default" : "outline"}
                onClick={() => setLang("en")}
              >
                {t.settings.english}
              </Button>
              <Button
                type="button"
                variant={lang === "hi" ? "default" : "outline"}
                onClick={() => setLang("hi")}
              >
                {t.settings.hindi}
              </Button>
            </div>
          </SettingsCard>
          </div>
          <SettingsCard
            title="Appearance"
            description={`Customize how ${config.appName} looks and feels.`}
            footer={footer}
          >
            <ThemeSelector />
            <FontSizeSelector />
            <SwitchGroup switches={appearanceSwitches} />
          </SettingsCard>
        </TabsContent>
        <TabsContent value="notifications">
          <SettingsCard
            title="Notifications"
            description="Configure how you receive notifications."
            footer={footer}
          >
            <SwitchGroup switches={notificationSwitches} />
          </SettingsCard>
        </TabsContent>
        <TabsContent value="privacy">
          <SettingsCard
            title="Privacy"
            description="Manage your privacy settings."
            footer={footer}
          >
            <SwitchGroup switches={privacySwitches} />
          </SettingsCard>
        </TabsContent>
      </Tabs>
      <div className="mt-4">
        <SettingsCard
          title="InsureTalk Android App"
          description="Install the official Android app on your mobile device."
          footer={null}
        >
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <a
              href={ANDROID_APK_DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Download className="h-4 w-4 mr-2" />
              Download Android APK
            </a>
          </Button>
        </SettingsCard>
      </div>
      <Button
        variant="destructive"
        className="w-full mt-4"
        onClick={handleLogout}
      >
        {t.nav.logout}
      </Button>
    </motion.div>
  );
}
