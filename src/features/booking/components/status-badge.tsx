import { Badge } from "@/components/ui/feedback";
import type { BookingStatus, InstalmentStatus } from "@/domain/booking";

const bookingTones: Record<BookingStatus, "neutral" | "good" | "warning" | "bad" | "info"> = {
  requested: "warning", quoted: "info", accepted: "info", "deposit paid": "info", confirmed: "good", completed: "neutral", declined: "bad", cancelled: "bad",
};
const paymentTones: Record<InstalmentStatus, "neutral" | "good" | "bad" | "info"> = { scheduled: "info", paid: "good", overdue: "bad", refunded: "neutral" };

export const BookingStatusBadge = ({ status }: { status: BookingStatus }) => <Badge tone={bookingTones[status]}>{status}</Badge>;
export const PaymentStatusBadge = ({ status }: { status: InstalmentStatus }) => <Badge tone={paymentTones[status]}>{status}</Badge>;
