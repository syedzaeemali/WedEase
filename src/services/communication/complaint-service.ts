import type { Identity } from "../../domain/auth.ts";
import { newestFirst } from "../../domain/booking.ts";
import { move } from "../../domain/lifecycle.ts";
import { complaintCategories, complaintLifecycle, type Complaint, type ComplaintCategory } from "../../domain/platform.ts";
import { AccessDeniedError, ConflictError, NotFoundError } from "../../lib/errors.ts";
import { oneOf, requiredText, ValidationError } from "../../lib/validation.ts";
import { requireRole } from "../auth/access-policy.ts";
import { timestamp } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";

/** One record seen by three portals: the couple files, the admin decides, the vendor can reply. */
export class ComplaintService {
  private readonly identity: Identity;
  private readonly deps: Needs<"complaints" | "bookings">;

  constructor(identity: Identity, deps: Needs<"complaints" | "bookings">) {
    this.identity = identity;
    this.deps = deps;
  }

  async list(): Promise<Complaint[]> {
    const { role, id, vendorId } = this.identity;
    return newestFirst((await this.deps.complaints.list()).filter((complaint) =>
      role === "admin" || (role === "couple" && complaint.coupleId === id) || (role === "vendor" && complaint.vendorId === vendorId)));
  }

  async file(bookingId: string, category: ComplaintCategory, details: string): Promise<void> {
    requireRole(this.identity, "couple");
    const booking = await this.deps.bookings.getById(bookingId);
    if (!booking) throw new NotFoundError("booking");
    if (booking.coupleId !== this.identity.id) throw new AccessDeniedError();
    const text = requiredText(details, "Complaint details", 1200);
    if (text.length < 20) throw new ValidationError("Write at least 20 characters so the admin can understand the problem.");
    const complaint: Complaint = {
      id: `complaint-${this.deps.createId()}`, coupleId: this.identity.id, coupleName: this.identity.name, vendorId: booking.vendorId, vendorName: booking.vendorName,
      bookingId, category: oneOf(category, complaintCategories, "complaint category"), details: text, status: "Open", adminResponse: null, vendorReply: null, createdAt: timestamp(this.deps.clock),
    };
    await this.deps.complaints.save(complaint);
    await this.deps.bus.publish({ type: "complaint.filed", complaint });
  }

  async startReview(complaintId: string): Promise<void> {
    await this.update(complaintId, (complaint) => ({ status: move(complaintLifecycle, "complaint", complaint.status, "In Review") }));
  }

  async resolve(complaintId: string, response: string): Promise<void> {
    await this.update(complaintId, (complaint) => ({
      status: move(complaintLifecycle, "complaint", complaint.status, "Resolved"), adminResponse: requiredText(response, "Response", 600),
    }));
  }

  async reply(complaintId: string, text: string): Promise<void> {
    requireRole(this.identity, "vendor");
    const complaint = await this.find(complaintId);
    if (complaint.vendorId !== this.identity.vendorId) throw new AccessDeniedError();
    if (complaint.status === "Resolved") throw new ConflictError("This complaint is already resolved.");
    await this.save({ ...complaint, vendorReply: requiredText(text, "Reply", 600) });
  }

  private async update(complaintId: string, change: (complaint: Complaint) => Partial<Complaint>): Promise<void> {
    requireRole(this.identity, "admin");
    const complaint = await this.find(complaintId);
    const next = { ...complaint, ...change(complaint) };
    await this.save(next);
    await this.deps.bus.publish({ type: "admin.acted", actorName: this.identity.name, action: `Complaint moved to ${next.status}`, targetName: `${next.coupleName} about ${next.vendorName}` });
  }

  private async save(complaint: Complaint): Promise<void> {
    await this.deps.complaints.save(complaint);
    await this.deps.bus.publish({ type: "complaint.updated", complaint });
  }

  private async find(complaintId: string): Promise<Complaint> {
    const complaint = await this.deps.complaints.getById(complaintId);
    if (!complaint) throw new NotFoundError("complaint");
    return complaint;
  }
}
