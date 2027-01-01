import templates from "../data/task_templates.json";
import type { Identity } from "../domain/auth";
import { AccountAdminService } from "../services/admin/account-admin-service";
import { CategoryService } from "../services/admin/category-service";
import { ReportService } from "../services/admin/report-service";
import { AuthService } from "../services/auth/auth-service";
import { Pbkdf2PasswordHasher } from "../services/auth/password-hasher";
import { RegistrationService } from "../services/auth/registration-service";
import { BookingWorkflow } from "../services/booking/booking-workflow";
import { CoupleBookingService } from "../services/booking/couple-booking-service";
import { VendorBookingService } from "../services/booking/vendor-booking-service";
import { ComplaintService } from "../services/communication/complaint-service";
import { MessageService } from "../services/communication/message-service";
import { NotificationService } from "../services/communication/notification-service";
import { EventBus } from "../services/events/event-bus";
import { registerSubscribers } from "../services/events/register-subscribers";
import { BundleService } from "../services/marketplace/bundle-service";
import { ReviewService } from "../services/marketplace/review-service";
import { VendorDirectoryService } from "../services/marketplace/vendor-directory-service";
import { PlannerService } from "../services/planner/planner-service";
import { PriceCalculator } from "../services/pricing/price-calculator";
import { DemoClock } from "../services/system/clock";
import { DailyRules } from "../services/system/daily-rules";
import { CatalogService } from "../services/vendor/catalog-service";
import { VendorProfileService } from "../services/vendor/vendor-profile-service";
import { BudgetService } from "../services/wedding/budget-service";
import { EventService } from "../services/wedding/event-service";
import { GuestService } from "../services/wedding/guest-service";
import { TaskService } from "../services/wedding/task-service";
import { WeddingService } from "../services/wedding/wedding-service";
import { clockStorage, repositories, session } from "./repositories";
import { withDelay } from "./with-delay";

export const clock = new DemoClock(clockStorage);
const deps = { ...repositories, clock, bus: new EventBus(), createId: () => crypto.randomUUID() };
const prices = new PriceCalculator();
const workflow = new BookingWorkflow(deps, prices);
registerSubscribers(deps, workflow);

const passwords = new Pbkdf2PasswordHasher();
export const authService = new AuthService({ ...repositories, session, passwords });
export const registrationService = withDelay(new RegistrationService(deps, passwords));
export const dailyRules = new DailyRules(deps);

/** Each portal gets only its own services, already tied to the signed-in user. */
export function createCoupleServices(couple: Identity) {
  const bookings = withDelay(new CoupleBookingService(couple, deps, prices, workflow));
  return {
    wedding: withDelay(new WeddingService(couple, deps)),
    events: withDelay(new EventService(couple, deps)),
    guests: withDelay(new GuestService(couple, deps)),
    tasks: withDelay(new TaskService(couple, deps, templates)),
    budget: withDelay(new BudgetService(couple, deps)),
    directory: withDelay(new VendorDirectoryService(deps, prices)),
    bookings,
    bundles: withDelay(new BundleService(couple, deps, prices, bookings)),
    reviews: withDelay(new ReviewService(couple, deps)),
    messages: withDelay(new MessageService(couple, deps)),
    complaints: withDelay(new ComplaintService(couple, deps)),
    notifications: withDelay(new NotificationService(couple, deps)),
  };
}

export function createVendorServices(vendor: Identity) {
  return {
    profile: withDelay(new VendorProfileService(vendor, deps)),
    catalog: withDelay(new CatalogService(vendor, deps)),
    bookings: withDelay(new VendorBookingService(vendor, deps, prices, workflow)),
    tasks: withDelay(new TaskService(vendor, deps)),
    messages: withDelay(new MessageService(vendor, deps)),
    complaints: withDelay(new ComplaintService(vendor, deps)),
    notifications: withDelay(new NotificationService(vendor, deps)),
  };
}

export function createPlannerServices(planner: Identity) {
  return {
    planner: withDelay(new PlannerService(planner, deps, new VendorDirectoryService(deps, prices))),
    events: withDelay(new EventService(planner, deps)),
    tasks: withDelay(new TaskService(planner, deps, templates)),
  };
}

export function createAdminServices(admin: Identity) {
  return {
    accounts: withDelay(new AccountAdminService(admin, deps)),
    categories: withDelay(new CategoryService(admin, deps)),
    complaints: withDelay(new ComplaintService(admin, deps)),
    reports: withDelay(new ReportService(admin, deps)),
  };
}

export function createNotificationService(identity: Identity) {
  return new NotificationService(identity, deps);
}
