import { ClientPaymentView } from "@/components/payments/ClientPaymentView";
import { PangongPixelFooter } from "@/components/PangongPixelFooter";

export default function PaymentsPage() {
  return (
    <div className="min-h-full flex flex-col justify-between">
      <ClientPaymentView />
      <PangongPixelFooter />
    </div>
  );
}
