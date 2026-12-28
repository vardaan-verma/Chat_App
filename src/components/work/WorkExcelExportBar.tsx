"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/services/api-client";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@/components/ui";
import { Calendar, Download, FileSpreadsheet } from "lucide-react";

function getIstYmd(offsetDays = 0): string {
  const ist = new Date(Date.now() + 330 * 60 * 1000 + offsetDays * 86400000);
  return ist.toISOString().slice(0, 10);
}

function getMonthStartIstYmd(): string {
  const today = getIstYmd();
  return `${today.slice(0, 8)}01`;
}

export interface ExportAdminOption {
  id: string;
  label: string;
}

interface WorkExcelExportBarProps {
  endpoint: string;
  title?: string;
  description?: string;
  adminOptions?: ExportAdminOption[];
}

export function WorkExcelExportBar({
  endpoint,
  title = "Export Jobs to Excel (.xlsx)",
  description = "Select a timeline to download all completed online & offline jobs and customer contact summary.",
  adminOptions,
}: WorkExcelExportBarProps) {
  const [startDate, setStartDate] = useState<string>(getIstYmd());
  const [endDate, setEndDate] = useState<string>(getIstYmd());
  const [allDates, setAllDates] = useState(false);
  const [selectedAdminId, setSelectedAdminId] = useState<string>("");
  const [mode, setMode] = useState<"ALL" | "ONLINE" | "OFFLINE">("ALL");
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const params: Record<string, string> = {};
      if (allDates) {
        params.all = "1";
      } else {
        params.startDate = startDate;
        params.endDate = endDate;
      }
      if (mode !== "ALL") {
        params.mode = mode;
      }
      if (selectedAdminId) {
        params.adminId = selectedAdminId;
      }

      const response = await api.get<Blob>(endpoint, {
        params,
        responseType: "blob",
        timeout: 60000,
      });

      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const suffix = allDates
        ? "all-dates"
        : startDate === endDate
          ? startDate
          : `${startDate}_to_${endDate}`;
      a.href = url;
      a.download = `insuretalk-jobs-${suffix}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Excel report downloaded.");
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to export Excel file.";
      toast.error(msg);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <FileSpreadsheet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Quick Timeline Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={!allDates && startDate === getIstYmd() && endDate === getIstYmd() ? "default" : "outline"}
            onClick={() => {
              const t = getIstYmd();
              setAllDates(false);
              setStartDate(t);
              setEndDate(t);
            }}
          >
            Today
          </Button>
          <Button
            type="button"
            size="sm"
            variant={!allDates && startDate === getIstYmd(-6) && endDate === getIstYmd() ? "default" : "outline"}
            onClick={() => {
              setAllDates(false);
              setStartDate(getIstYmd(-6));
              setEndDate(getIstYmd());
            }}
          >
            Last 7 Days
          </Button>
          <Button
            type="button"
            size="sm"
            variant={!allDates && startDate === getMonthStartIstYmd() && endDate === getIstYmd() ? "default" : "outline"}
            onClick={() => {
              setAllDates(false);
              setStartDate(getMonthStartIstYmd());
              setEndDate(getIstYmd());
            }}
          >
            This Month
          </Button>
          <Button
            type="button"
            size="sm"
            variant={allDates ? "default" : "outline"}
            onClick={() => setAllDates(true)}
          >
            All Time
          </Button>
        </div>

        {/* Date Pickers + Filters + Download */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="space-y-1">
            <Label className="text-xs">From Date</Label>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setAllDates(false);
                  setStartDate(e.target.value);
                }}
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">To Date</Label>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setAllDates(false);
                  setEndDate(e.target.value);
                }}
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Job Mode</Label>
            <select
              value={mode}
              onChange={(e) =>
                setMode(e.target.value as "ALL" | "ONLINE" | "OFFLINE")
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="ALL">All (Online + Offline)</option>
              <option value="ONLINE">Online Only</option>
              <option value="OFFLINE">Offline Only</option>
            </select>
          </div>

          {adminOptions && adminOptions.length > 0 && (
            <div className="space-y-1">
              <Label className="text-xs">Admin Scope</Label>
              <select
                value={selectedAdminId}
                onChange={(e) => setSelectedAdminId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">All Admins</option>
                {adminOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={adminOptions && adminOptions.length > 0 ? "" : "lg:col-span-2"}>
            <Button
              type="button"
              onClick={() => void handleDownload()}
              disabled={downloading}
              className="w-full"
            >
              <Download className="h-4 w-4 mr-2" />
              {downloading ? "Generating Excel..." : "Download Excel (.xlsx)"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
