"use client";

import { FormEvent, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/config";
import { AdminClientUser, listClients } from "@/services/admin/admin-operations";
import {
  activateAdminQrCode,
  approveClientPayment,
  archiveAdminQrCode,
  assignClientPayment,
  cancelClientPayment,
  correctApprovedPayment,
  deactivateAdminQrCode,
  deleteAdminQrCode,
  formatInr,
  listAdminPaymentAudit,
  listAdminPayments,
  listAdminQrCodes,
  PaymentQRCode,
  PaymentRecord,
  PaymentStatus,
  resolveQrImageUrl,
  updateAdminQrUpiLink,
  uploadAdminQrCode,
} from "@/services/payment/payment-operations";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Skeleton,
  Textarea,
  UserAvatar,
} from "@/components/ui";
import { MetallicPaymentCard } from "./MetallicPaymentCard";
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  History,
  IndianRupee,
  PowerOff,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";

const MAX_QR_BYTES = 5 * 1024 * 1024;
const VALID_AMOUNT_REGEX = /^\d+(?:\.\d{1,2})?$/;

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null && "response" in err) {
    const resp = (err as { response?: { data?: { message?: string } } })
      .response;
    if (resp?.data?.message) return resp.data.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function paymentStatusBadge(status: PaymentStatus) {
  if (status === "PAID") {
    return (
      <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">
        Paid
      </Badge>
    );
  }
  if (status === "PENDING") {
    return (
      <Badge className="bg-amber-500 hover:bg-amber-500 text-white">
        Pending
      </Badge>
    );
  }
  return <Badge variant="secondary">Cancelled</Badge>;
}

export function AdminPaymentManager() {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // QR Upload State
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [qrLabel, setQrLabel] = useState("");
  const [qrUpiLink, setQrUpiLink] = useState("");
  const [activateOnUpload, setActivateOnUpload] = useState(true);
  const [uploadingQr, setUploadingQr] = useState(false);

  // Edit UPI Link State
  const [editingUpiQrId, setEditingUpiQrId] = useState<string | null>(null);
  const [editingUpiValue, setEditingUpiValue] = useState("");

  // QR Action / Preview Dialogs
  const [previewQr, setPreviewQr] = useState<PaymentQRCode | null>(null);
  const [confirmDeactivateQr, setConfirmDeactivateQr] = useState<{
    qr: PaymentQRCode;
    mode: "deactivate" | "archive";
  } | null>(null);
  const [qrBusyId, setQrBusyId] = useState<string | null>(null);

  // Assign Payment State
  const [clientFilter, setClientFilter] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [remarksInput, setRemarksInput] = useState("");
  const [assigningPayment, setAssigningPayment] = useState(false);

  // Payment List Filter / Pagination State
  const [statusFilter, setStatusFilter] = useState<"ALL" | PaymentStatus>(
    "ALL",
  );
  const [searchInput, setSearchInput] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [paymentsPage, setPaymentsPage] = useState(1);

  // Payment Action Dialogs
  const [approveTarget, setApproveTarget] = useState<PaymentRecord | null>(
    null,
  );
  const [cancelTarget, setCancelTarget] = useState<PaymentRecord | null>(null);
  const [correctTarget, setCorrectTarget] = useState<PaymentRecord | null>(
    null,
  );
  const [correctionReason, setCorrectionReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  // Audit Log State
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [auditPage, setAuditPage] = useState(1);

  const invalidatePaymentQueries = async () => {
    await qc.invalidateQueries({ queryKey: queryKeys.payments.all });
  };

  // Queries
  const qrQuery = useQuery({
    queryKey: queryKeys.payments.adminQrs,
    queryFn: listAdminQrCodes,
  });

  const clientsQuery = useQuery({
    queryKey: ["admin", "clients-for-payments"],
    queryFn: () => listClients(),
  });

  const listFilters = useMemo<Record<string, string | number>>(() => {
    const params: Record<string, string | number> = {
      status: statusFilter,
      page: paymentsPage,
      limit: 15,
    };
    if (searchInput.trim()) params.search = searchInput.trim();
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    return params;
  }, [statusFilter, searchInput, fromDate, toDate, paymentsPage]);

  const paymentsQuery = useQuery({
    queryKey: queryKeys.payments.adminList(listFilters),
    queryFn: () =>
      listAdminPayments({
        status: statusFilter,
        search: searchInput.trim() || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page: paymentsPage,
        limit: 15,
      }),
  });

  const auditQuery = useQuery({
    queryKey: queryKeys.payments.adminAudit(auditPage),
    queryFn: () => listAdminPaymentAudit(auditPage, 15),
    enabled: showAuditLog,
  });

  const qrCodes = qrQuery.data?.qrCodes ?? [];
  const activeQr = qrCodes.find((q) => q.isActive) ?? null;

  const activeClients = useMemo(
    () =>
      (clientsQuery.data?.users ?? []).filter(
        (u: AdminClientUser) => u.role === "CLIENT" && u.status === "ACTIVE",
      ),
    [clientsQuery.data?.users],
  );

  const filteredAssignClients = useMemo(() => {
    const q = clientFilter.trim().toLowerCase();
    if (!q) return activeClients;
    return activeClients.filter(
      (c) =>
        c.userId.toLowerCase().includes(q) ||
        (c.displayName ?? "").toLowerCase().includes(q),
    );
  }, [activeClients, clientFilter]);

  const selectedClient = useMemo(
    () => activeClients.find((c) => c.id === selectedClientId) ?? null,
    [activeClients, selectedClientId],
  );

  const parsedAmountValid =
    VALID_AMOUNT_REGEX.test(amountInput.trim()) &&
    Number(amountInput.trim()) > 0;

  // Handlers
  const handleUploadQr = async (e: FormEvent) => {
    e.preventDefault();
    if (!qrFile) {
      toast.error("Please choose a QR image file (PNG, JPEG, or WEBP).");
      return;
    }
    if (qrFile.size > MAX_QR_BYTES) {
      toast.error("QR image must be 5 MiB or smaller.");
      return;
    }
    if (!qrLabel.trim()) {
      toast.error("Please enter a label for this QR code.");
      return;
    }
    try {
      setUploadingQr(true);
      await uploadAdminQrCode({
        file: qrFile,
        label: qrLabel.trim(),
        upiLink: qrUpiLink.trim() || undefined,
        activate: activateOnUpload,
      });
      toast.success("Payment QR code uploaded.");
      setQrFile(null);
      setQrLabel("");
      setQrUpiLink("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to upload QR code."));
    } finally {
      setUploadingQr(false);
    }
  };

  const handleActivateQr = async (qr: PaymentQRCode) => {
    try {
      setQrBusyId(qr.id);
      await activateAdminQrCode(qr.id);
      toast.success(`"${qr.label}" is now the globally active QR code.`);
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to activate QR code."));
    } finally {
      setQrBusyId(null);
    }
  };

  const handleConfirmDeactivateOrArchive = async () => {
    if (!confirmDeactivateQr) return;
    const { qr, mode } = confirmDeactivateQr;
    try {
      setQrBusyId(qr.id);
      if (mode === "deactivate") {
        await deactivateAdminQrCode(qr.id, true);
        toast.success(`"${qr.label}" deactivated.`);
      } else {
        await archiveAdminQrCode(qr.id, true);
        toast.success(`"${qr.label}" archived.`);
      }
      setConfirmDeactivateQr(null);
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update QR status."));
    } finally {
      setQrBusyId(null);
    }
  };

  const handleArchiveInactiveQr = async (qr: PaymentQRCode) => {
    if (qr.isActive) {
      setConfirmDeactivateQr({ qr, mode: "archive" });
      return;
    }
    try {
      setQrBusyId(qr.id);
      await archiveAdminQrCode(qr.id, false);
      toast.success(`"${qr.label}" archived.`);
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to archive QR code."));
    } finally {
      setQrBusyId(null);
    }
  };

  const handleDeleteQr = async (qr: PaymentQRCode) => {
    try {
      setQrBusyId(qr.id);
      await deleteAdminQrCode(qr.id);
      toast.success(`"${qr.label}" deleted.`);
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to delete QR code."));
    } finally {
      setQrBusyId(null);
    }
  };

  const handleAssignPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedClient) {
      toast.error("Select an active client first.");
      return;
    }
    if (!parsedAmountValid) {
      toast.error("Enter a valid positive INR amount (up to 2 decimal places).");
      return;
    }
    try {
      setAssigningPayment(true);
      const res = await assignClientPayment({
        clientId: selectedClient.id,
        amount: amountInput.trim(),
        remarks: remarksInput.trim() || undefined,
      });
      toast.success(
        res.replacedPaymentId
          ? `Replaced pending request with ${formatInr(res.payment.amountInr)} for ${selectedClient.userId}.`
          : `Assigned ${formatInr(res.payment.amountInr)} to ${selectedClient.userId}.`,
      );
      setAmountInput("");
      setRemarksInput("");
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to assign payment."));
    } finally {
      setAssigningPayment(false);
    }
  };

  const handleApprovePayment = async () => {
    if (!approveTarget) return;
    try {
      setActionBusy(true);
      await approveClientPayment(approveTarget.id);
      toast.success(
        `Approved ${formatInr(approveTarget.amountInr)} for ${approveTarget.clientUserId}.`,
      );
      setApproveTarget(null);
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to approve payment."));
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelPayment = async () => {
    if (!cancelTarget) return;
    try {
      setActionBusy(true);
      await cancelClientPayment(cancelTarget.id);
      toast.success(
        `Cancelled pending payment for ${cancelTarget.clientUserId}.`,
      );
      setCancelTarget(null);
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to cancel payment."));
    } finally {
      setActionBusy(false);
    }
  };

  const handleCorrectPayment = async () => {
    if (!correctTarget) return;
    if (correctionReason.trim().length < 3) {
      toast.error("Enter a correction reason (at least 3 characters).");
      return;
    }
    try {
      setActionBusy(true);
      await correctApprovedPayment(correctTarget.id, correctionReason.trim());
      toast.success("Paid record marked as cancelled via audit correction.");
      setCorrectTarget(null);
      setCorrectionReason("");
      await invalidatePaymentQueries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to correct payment."));
    } finally {
      setActionBusy(false);
    }
  };

  const payments = paymentsQuery.data?.payments ?? [];
  const paymentsPagination = paymentsQuery.data?.pagination;
  const totalPaymentPages = paymentsPagination
    ? Math.max(1, Math.ceil(paymentsPagination.total / paymentsPagination.limit))
    : 1;

  const auditLogs = auditQuery.data?.logs ?? [];
  const auditPagination = auditQuery.data?.pagination;

  return (
    <div className="space-y-6">
      {/* Section 1: QR Code Management */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-primary" />
              Payment QR Codes
            </CardTitle>
            <CardDescription>
              Upload and manage payment QR images. Only one QR code can be
              globally active at a time.
            </CardDescription>
          </div>
          {activeQr ? (
            <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white w-fit">
              Active QR: {activeQr.label}
            </Badge>
          ) : (
            <Badge variant="outline" className="w-fit">
              No Active QR
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Upload QR form */}
          <form
            onSubmit={handleUploadQr}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-lg border bg-muted/20 p-4 items-end"
          >
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="qr-label">QR Label *</Label>
              <Input
                id="qr-label"
                placeholder="e.g. Primary Business UPI"
                value={qrLabel}
                onChange={(e) => setQrLabel(e.target.value)}
                disabled={uploadingQr}
              />
            </div>
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="qr-upi-link">UPI ID (optional)</Label>
              <Input
                id="qr-upi-link"
                placeholder="e.g. business@okicici"
                value={qrUpiLink}
                onChange={(e) => setQrUpiLink(e.target.value)}
                disabled={uploadingQr}
              />
            </div>
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="qr-file">QR Image (max 5 MiB) *</Label>
              <Input
                ref={fileInputRef}
                id="qr-file"
                type="file"
                accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setQrFile(e.target.files?.[0] ?? null)}
                disabled={uploadingQr}
              />
            </div>
            <div className="md:col-span-1 flex items-center gap-1.5 pb-2">
              <input
                id="qr-activate-now"
                type="checkbox"
                checked={activateOnUpload}
                onChange={(e) => setActivateOnUpload(e.target.checked)}
                disabled={uploadingQr}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <Label htmlFor="qr-activate-now" className="text-xs cursor-pointer">
                Active
              </Label>
            </div>
            <div className="md:col-span-2">
              <Button
                type="submit"
                className="w-full"
                disabled={uploadingQr}
              >
                <Upload className="h-4 w-4 mr-1.5" />
                {uploadingQr ? "Uploading..." : "Upload QR"}
              </Button>
            </div>
          </form>

          {/* QR List */}
          {qrQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Skeleton className="h-48 w-full rounded-lg" />
              <Skeleton className="h-48 w-full rounded-lg" />
            </div>
          ) : qrCodes.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No payment QR codes uploaded yet. Upload one above to begin.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {qrCodes.map((qr) => {
                const busy = qrBusyId === qr.id;
                return (
                  <div
                    key={qr.id}
                    className={`rounded-lg border p-3.5 space-y-3 flex flex-col justify-between ${
                      qr.isActive
                        ? "border-emerald-500/70 bg-emerald-500/5"
                        : qr.isArchived
                          ? "opacity-75 bg-muted/20"
                          : ""
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">
                            {qr.label}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {qr.mimeType} ({formatBytes(qr.sizeBytes)})
                          </p>
                        </div>
                        {qr.isActive ? (
                          <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white shrink-0">
                            Active
                          </Badge>
                        ) : qr.isArchived ? (
                          <Badge variant="secondary" className="shrink-0">
                            Archived
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="shrink-0">
                            Inactive
                          </Badge>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setPreviewQr(qr)}
                        className="w-full h-36 rounded-md border bg-white p-2 flex items-center justify-center overflow-hidden hover:opacity-90 transition cursor-pointer"
                        title="Click to enlarge QR preview"
                      >
                        <img
                          src={resolveQrImageUrl(qr.id, qr.updatedAt)}
                          alt={qr.label}
                          className="max-h-full max-w-full object-contain"
                        />
                      </button>

                      <p className="text-[11px] text-muted-foreground">
                        Uploaded {formatDateTime(qr.createdAt)}
                        {qr.referencedCount
                          ? ` • ${qr.referencedCount} linked payment(s)`
                          : ""}
                      </p>

                      {editingUpiQrId === qr.id ? (
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={editingUpiValue}
                            onChange={(e) => setEditingUpiValue(e.target.value)}
                            placeholder="e.g. business@okicici"
                            className="h-8 text-xs"
                            disabled={busy}
                          />
                          <Button
                            size="sm"
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              try {
                                setQrBusyId(qr.id);
                                await updateAdminQrUpiLink(
                                  qr.id,
                                  editingUpiValue.trim() || null,
                                );
                                toast.success("UPI link updated.");
                                setEditingUpiQrId(null);
                                await invalidatePaymentQueries();
                              } catch (err) {
                                toast.error(
                                  extractErrorMessage(
                                    err,
                                    "Failed to update UPI link.",
                                  ),
                                );
                              } finally {
                                setQrBusyId(null);
                              }
                            }}
                          >
                            Save
                          </Button>
                          <Button
                            size="sm"
                            type="button"
                            variant="ghost"
                            onClick={() => setEditingUpiQrId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 px-2.5 py-1.5 text-[11px]">
                          <span className="truncate text-muted-foreground">
                            {qr.upiLink ? (
                              <>
                                <strong className="text-foreground">UPI:</strong>{" "}
                                {qr.upiLink}
                              </>
                            ) : (
                              "No UPI ID attached"
                            )}
                          </span>
                          <button
                            type="button"
                            className="text-primary font-medium hover:underline shrink-0"
                            onClick={() => {
                              setEditingUpiQrId(qr.id);
                              setEditingUpiValue(qr.upiLink ?? "");
                            }}
                          >
                            {qr.upiLink ? "Edit" : "Add UPI ID"}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPreviewQr(qr)}
                        disabled={busy}
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        Preview
                      </Button>

                      {!qr.isActive && !qr.isArchived && (
                        <Button
                          size="sm"
                          onClick={() => void handleActivateQr(qr)}
                          disabled={busy}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          Set Active
                        </Button>
                      )}

                      {qr.isActive && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setConfirmDeactivateQr({ qr, mode: "deactivate" })
                          }
                          disabled={busy}
                        >
                          <PowerOff className="h-3.5 w-3.5 mr-1" />
                          Deactivate
                        </Button>
                      )}

                      {!qr.isArchived && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleArchiveInactiveQr(qr)}
                          disabled={busy}
                        >
                          <Archive className="h-3.5 w-3.5 mr-1" />
                          Archive
                        </Button>
                      )}

                      {!qr.isActive && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => void handleDeleteQr(qr)}
                          disabled={busy}
                          title={
                            (qr.referencedCount ?? 0) > 0
                              ? "Delete QR code (payment history records are preserved)"
                              : "Delete QR code"
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section 2: Assign Payment Request */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-primary" />
            Assign Payment to Client
          </CardTitle>
          <CardDescription>
            Each client can have one active pending payment request at a time.
            Assigning a new amount replaces any existing unpaid request while
            preserving history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAssignPayment} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="assign-client-search">
                  1. Find &amp; Select Active Client
                </Label>
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
                  <Input
                    id="assign-client-search"
                    placeholder="Filter clients by User ID or name..."
                    value={clientFilter}
                    onChange={(e) => setClientFilter(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <div className="max-h-48 overflow-y-auto rounded-lg border divide-y">
                  {clientsQuery.isLoading ? (
                    <div className="p-3 text-xs text-muted-foreground">
                      Loading clients...
                    </div>
                  ) : filteredAssignClients.length === 0 ? (
                    <div className="p-3 text-xs text-muted-foreground">
                      No active clients match your filter.
                    </div>
                  ) : (
                    filteredAssignClients.map((c) => {
                      const selected = c.id === selectedClientId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedClientId(c.id)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm transition ${
                            selected
                              ? "bg-primary/10 font-medium"
                              : "hover:bg-muted/40"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              avatarId={c.avatarId}
                              name={c.displayName || c.userId}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="truncate">
                                {c.displayName || c.userId}
                              </div>
                              <div className="text-xs text-muted-foreground font-mono truncate">
                                @{c.userId}
                              </div>
                            </div>
                          </div>
                          {selected && (
                            <Badge variant="default" className="shrink-0">
                              Selected
                            </Badge>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="assign-amount">
                    2. Payable Amount (INR ₹)
                  </Label>
                  <Input
                    id="assign-amount"
                    inputMode="decimal"
                    placeholder="e.g. 1000 or 2500.50"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    disabled={assigningPayment}
                  />
                  <p className="text-xs text-muted-foreground">
                    Positive INR amount with up to 2 decimal places.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="assign-remarks">
                    3. Remarks (optional)
                  </Label>
                  <Input
                    id="assign-remarks"
                    maxLength={500}
                    placeholder="e.g. Policy renewal #12345"
                    value={remarksInput}
                    onChange={(e) => setRemarksInput(e.target.value)}
                    disabled={assigningPayment}
                  />
                </div>

                <div className="rounded-lg border bg-muted/20 p-3.5 space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Review Summary
                  </p>
                  {selectedClient && parsedAmountValid ? (
                    <div className="space-y-1 text-sm">
                      <p>
                        Client:{" "}
                        <span className="font-semibold">
                          {selectedClient.displayName || selectedClient.userId}
                        </span>{" "}
                        <span className="font-mono text-xs text-muted-foreground">
                          (@{selectedClient.userId})
                        </span>
                      </p>
                      <p>
                        Payable Amount:{" "}
                        <span className="font-bold text-primary tabular-nums">
                          {formatInr(amountInput.trim())}
                        </span>
                      </p>
                      {remarksInput.trim() && (
                        <p className="text-xs text-muted-foreground">
                          Remarks: {remarksInput.trim()}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Any existing pending payment for this client will be
                        archived as Cancelled in history.
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Select a client and enter a valid amount to review before
                      assigning.
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    assigningPayment || !selectedClient || !parsedAmountValid
                  }
                >
                  {assigningPayment ? "Assigning..." : "Assign Payment Request"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Section 3: Payment Requests & History */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>Payment Requests &amp; History</CardTitle>
            <CardDescription>
              Approve manual client payments, cancel unpaid requests, or review
              historical records.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void paymentsQuery.refetch()}
              disabled={paymentsQuery.isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 mr-1.5 ${
                  paymentsQuery.isFetching ? "animate-spin" : ""
                }`}
              />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAuditLog((v) => !v)}
            >
              <History className="h-4 w-4 mr-1.5" />
              {showAuditLog ? "Hide Audit Log" : "Show Audit Log"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
              <Input
                placeholder="Search client User ID or name..."
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPaymentsPage(1);
                }}
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter by payment status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "ALL" | PaymentStatus);
                setPaymentsPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Only</option>
              <option value="PAID">Paid Only</option>
              <option value="CANCELLED">Cancelled Only</option>
            </select>

            <Input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPaymentsPage(1);
              }}
            />

            <Input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPaymentsPage(1);
              }}
            />
          </div>

          {paymentsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : payments.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No payment records match your current filters.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Client</th>
                      <th className="px-4 py-3 font-medium">Amount</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Timestamps</th>
                      <th className="px-4 py-3 font-medium">QR / Notes</th>
                      <th className="px-4 py-3 font-medium text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <div className="font-medium">
                            {p.clientDisplayName || p.clientUserId}
                          </div>
                          <div className="text-xs font-mono text-muted-foreground">
                            @{p.clientUserId}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold tabular-nums whitespace-nowrap">
                          {formatInr(p.amountInr)}
                        </td>
                        <td className="px-4 py-3">
                          {paymentStatusBadge(p.status)}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground space-y-0.5">
                          <div>Created: {formatDateTime(p.createdAt)}</div>
                          {p.approvedAt && (
                            <div>
                              Approved: {formatDateTime(p.approvedAt)}
                              {p.approvedByName ? ` (${p.approvedByName})` : ""}
                            </div>
                          )}
                          {p.cancelledAt && (
                            <div>
                              Cancelled: {formatDateTime(p.cancelledAt)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div>{p.qrLabel ?? "—"}</div>
                          {p.remarks && (
                            <div className="text-muted-foreground mt-0.5 max-w-[220px] truncate" title={p.remarks}>
                              Note: {p.remarks}
                            </div>
                          )}
                          {p.status === "CANCELLED" && p.approvedAt && (
                            <div className="text-destructive">
                              Corrected after approval
                            </div>
                          )}
                          {p.replacedById && (
                            <div className="text-muted-foreground">
                              Replaced by newer request
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {p.status === "PENDING" && (
                              <>
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                  onClick={() => setApproveTarget(p)}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setCancelTarget(p)}
                                >
                                  <XCircle className="h-3.5 w-3.5 mr-1" />
                                  Cancel
                                </Button>
                              </>
                            )}
                            {p.status === "PAID" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setCorrectionReason("");
                                  setCorrectTarget(p);
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                                Correct
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Metallic Cards */}
              <div className="lg:hidden space-y-4">
                {payments.map((p) => (
                  <MetallicPaymentCard
                    key={p.id}
                    status={p.status}
                    amountLabel={formatInr(p.amountInr)}
                    headerSubtitle={`${p.clientDisplayName || p.clientUserId} (@${p.clientUserId})`}
                    statusLabel={
                      p.status === "PAID"
                        ? "Paid"
                        : p.status === "CANCELLED"
                          ? "Cancelled"
                          : "Pending"
                    }
                    assignedDate={formatDateTime(p.createdAt)}
                    datePaid={
                      p.approvedAt
                        ? formatDateTime(p.approvedAt)
                        : p.status === "CANCELLED"
                          ? "Cancelled"
                          : "Not yet paid"
                    }
                    leading={
                      <UserAvatar
                        avatarId={p.clientAvatarId}
                        name={p.clientDisplayName || p.clientUserId}
                        size="sm"
                      />
                    }
                    footer={
                      p.status === "PENDING" ? (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 rounded-full bg-transparent border-white/55 text-white hover:bg-white/15 hover:text-white"
                            onClick={() => setCancelTarget(p)}
                          >
                            <XCircle className="h-3.5 w-3.5 mr-1" />
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            className="flex-1 rounded-full bg-white text-[#065F46] hover:bg-white/90 font-semibold"
                            onClick={() => setApproveTarget(p)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                            Approve Paid
                          </Button>
                        </div>
                      ) : p.status === "PAID" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full rounded-full bg-transparent border-white/55 text-white hover:bg-white/15 hover:text-white"
                          onClick={() => {
                            setCorrectionReason("");
                            setCorrectTarget(p);
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5 mr-1" />
                          Correct Status
                        </Button>
                      ) : undefined
                    }
                  />
                ))}
              </div>

              {paymentsPagination && paymentsPagination.total > 15 && (
                <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
                  <span>
                    Page {paymentsPagination.page} of {totalPaymentPages} (
                    {paymentsPagination.total} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={paymentsPage <= 1}
                      onClick={() =>
                        setPaymentsPage((p) => Math.max(1, p - 1))
                      }
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" />
                      Prev
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!paymentsPagination.hasMore}
                      onClick={() => setPaymentsPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Section 4: Payment Audit Log */}
      {showAuditLog && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-primary" />
              Payment Audit Trail
            </CardTitle>
            <CardDescription>
              Chronological audit log of QR changes, assignments, approvals,
              cancellations, and corrections.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {auditQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : auditLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No audit entries recorded yet.
              </p>
            ) : (
              <>
                <div className="divide-y rounded-lg border">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="font-medium flex items-center gap-2">
                          <Badge variant="outline">{log.action}</Badge>
                          <span>by @{log.actorUserId}</span>
                          {log.targetUserId && (
                            <span className="text-muted-foreground">
                              → @{log.targetUserId}
                            </span>
                          )}
                        </div>
                        {log.details && (
                          <p className="text-muted-foreground break-words">
                            {log.details}
                          </p>
                        )}
                      </div>
                      <span className="text-muted-foreground shrink-0">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
                {auditPagination && auditPagination.total > 15 && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      Page {auditPagination.page} ({auditPagination.total} total)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={auditPage <= 1}
                        onClick={() =>
                          setAuditPage((p) => Math.max(1, p - 1))
                        }
                      >
                        Prev
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!auditPagination.hasMore}
                        onClick={() => setAuditPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* QR Full Preview Dialog */}
      <Dialog
        open={previewQr !== null}
        onOpenChange={(open) => !open && setPreviewQr(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{previewQr?.label}</DialogTitle>
            <DialogDescription>
              {previewQr?.mimeType} • Uploaded{" "}
              {formatDateTime(previewQr?.createdAt)}
            </DialogDescription>
          </DialogHeader>
          {previewQr && (
            <div className="w-full rounded-lg border bg-white p-4 flex items-center justify-center">
              <img
                src={resolveQrImageUrl(previewQr.id, previewQr.updatedAt)}
                alt={previewQr.label}
                className="max-h-80 max-w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm Deactivate / Archive Active QR Dialog */}
      <Dialog
        open={confirmDeactivateQr !== null}
        onOpenChange={(open) => !open && setConfirmDeactivateQr(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmDeactivateQr?.mode === "archive"
                ? "Archive Active QR Code?"
                : "Deactivate Active QR Code?"}
            </DialogTitle>
            <DialogDescription>
              &ldquo;{confirmDeactivateQr?.qr.label}&rdquo; is currently the
              globally active QR code. If you proceed without activating another
              QR code first, clients will see no active QR code available until
              you set another one active.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmDeactivateQr(null)}
              disabled={qrBusyId !== null}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleConfirmDeactivateOrArchive()}
              disabled={qrBusyId !== null}
            >
              {qrBusyId ? "Updating..." : "Confirm No Active QR"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Payment Dialog */}
      <Dialog
        open={approveTarget !== null}
        onOpenChange={(open) => !open && setApproveTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Manual Payment</DialogTitle>
            <DialogDescription>
              Confirm that you received{" "}
              <span className="font-semibold text-foreground">
                {approveTarget ? formatInr(approveTarget.amountInr) : ""}
              </span>{" "}
              from{" "}
              <span className="font-semibold text-foreground">
                {approveTarget?.clientDisplayName ||
                  approveTarget?.clientUserId}
              </span>{" "}
              (@{approveTarget?.clientUserId}). This marks the payment as Paid in
              history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setApproveTarget(null)}
              disabled={actionBusy}
            >
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => void handleApprovePayment()}
              disabled={actionBusy}
            >
              {actionBusy ? "Approving..." : "Confirm Paid"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Payment Dialog */}
      <Dialog
        open={cancelTarget !== null}
        onOpenChange={(open) => !open && setCancelTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Pending Payment Request</DialogTitle>
            <DialogDescription>
              Cancel the pending{" "}
              <span className="font-semibold text-foreground">
                {cancelTarget ? formatInr(cancelTarget.amountInr) : ""}
              </span>{" "}
              request for @{cancelTarget?.clientUserId}? Historical records will
              remain intact with Cancelled status.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelTarget(null)}
              disabled={actionBusy}
            >
              Keep Pending
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleCancelPayment()}
              disabled={actionBusy}
            >
              {actionBusy ? "Cancelling..." : "Cancel Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Controlled Correction Dialog */}
      <Dialog
        open={correctTarget !== null}
        onOpenChange={(open) => !open && setCorrectTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Correct Erroneous Paid Approval</DialogTitle>
            <DialogDescription>
              Revert the approved{" "}
              <span className="font-semibold text-foreground">
                {correctTarget ? formatInr(correctTarget.amountInr) : ""}
              </span>{" "}
              record for @{correctTarget?.clientUserId} to Cancelled while
              preserving the original approval timestamp and logging an audit
              entry.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="correction-reason">Reason for Correction *</Label>
            <Textarea
              id="correction-reason"
              placeholder="Explain why this approval is being corrected..."
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              disabled={actionBusy}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCorrectTarget(null)}
              disabled={actionBusy}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleCorrectPayment()}
              disabled={actionBusy || correctionReason.trim().length < 3}
            >
              {actionBusy ? "Saving..." : "Submit Correction"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
