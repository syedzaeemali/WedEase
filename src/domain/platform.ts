import { shape } from "../lib/guards.ts";
import type { Lifecycle } from "./lifecycle.ts";

export const complaintCategories = ["Service quality", "Billing or payment", "Communication", "Agreement or cancellation", "Other"] as const;
export type ComplaintCategory = (typeof complaintCategories)[number];
export const complaintStatuses = ["Open", "In Review", "Resolved"] as const;
export type ComplaintStatus = (typeof complaintStatuses)[number];
export const complaintLifecycle: Lifecycle<ComplaintStatus> = { Open: ["In Review"], "In Review": ["Resolved"], Resolved: [] };

/** Shared by the couple who files it, the admin who reviews it and the vendor who replies. */
export type Complaint = {
  id: string;
  coupleId: string;
  coupleName: string;
  vendorId: string;
  vendorName: string;
  bookingId: string;
  category: ComplaintCategory;
  details: string;
  status: ComplaintStatus;
  adminResponse: string | null;
  vendorReply: string | null;
  createdAt: string;
};
export type Notification = { id: string; userId: string; text: string; href: string; read: boolean; createdAt: string };
export type AuditEntry = { id: string; actorName: string; action: string; targetName: string; createdAt: string };

export const isComplaint = shape<Complaint>({
  id: "string", coupleId: "string", coupleName: "string", vendorId: "string", vendorName: "string", bookingId: "string",
  category: complaintCategories, details: "string", status: complaintStatuses, adminResponse: "string?", vendorReply: "string?", createdAt: "string",
});
export const isNotification = shape<Notification>({ id: "string", userId: "string", text: "string", href: "string", read: "boolean", createdAt: "string" });
export const isAuditEntry = shape<AuditEntry>({ id: "string", actorName: "string", action: "string", targetName: "string", createdAt: "string" });
