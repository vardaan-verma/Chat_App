"use client";
import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfileForm } from "@/components/profile/profile-form";
import { ClientPaymentHistory } from "@/components/payments/ClientPaymentHistory";

export function ProfileWrapper() {
  const [activeTab, setActiveTab] = useState<"general" | "payments">("general");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "payments") {
      setActiveTab("payments");
    }
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <Tabs
        value={activeTab}
        onValueChange={(v) =>
          setActiveTab(v === "payments" ? "payments" : "general")
        }
        className="w-full space-y-4"
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="payments">Payment History</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card className="w-full px-4">
            <CardHeader>
              <CardTitle>General Information</CardTitle>
              <CardDescription>
                Update your personal information.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <ProfileForm />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <ClientPaymentHistory />
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}
