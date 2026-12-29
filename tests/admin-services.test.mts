import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReport } from "../src/features/admin/model.ts";
import { AuditLog } from "../src/services/admin/audit-log.ts";
import { ReportService } from "../src/services/admin/report-service.ts";
import { UserAdminService } from "../src/services/admin/user-admin-service.ts";
import { VendorAdminService } from "../src/services/admin/vendor-admin-service.ts";
import { AccessDeniedError } from "../src/services/auth/access-policy.ts";
import { admin, ayesha, makeRepositories, sana, sequence, wildflower } from "./helpers.mts";

function make() {
  const repositories = makeRepositories();
  const audit = new AuditLog(admin, repositories.audit, sequence("new"), () => "2027-01-01T07:00:00.000Z");
  return {
    repositories, audit,
    users: new UserAdminService(admin, repositories.users, audit),
    vendors: new VendorAdminService(admin, repositories.vendors, audit),
    reports: new ReportService(admin, repositories),
  };
}

test("admin deactivates and reactivates a user, and each change is recorded", async () => {
  const { users, audit, repositories } = make();
  await users.setActive("user-noor", false);
  assert.equal((await repositories.users.getById("user-noor"))?.active, false);
  await users.setActive("user-noor", true);
  await users.setActive("user-noor", true);
  assert.deepEqual((await audit.list()).map((entry) => entry.action).sort(), ["Activated user", "Deactivated user"]);
});

test("admin cannot lock out their own account", async () => {
  const { users, repositories } = make();
  await assert.rejects(users.setActive("user-admin", false), /your own account/);
  assert.equal((await repositories.users.getById("user-admin"))?.active, true);
});

test("admin changes only a vendor's listing status", async () => {
  const { vendors, audit, repositories } = make();
  const before = await repositories.vendors.getById("noor-catering");
  await vendors.setStatus("noor-catering", "inactive");
  assert.deepEqual(await repositories.vendors.getById("noor-catering"), { ...before, status: "inactive" });
  assert.equal((await audit.list())[0].targetId, "noor-catering");
});

test("other roles cannot create any admin service", () => {
  const { repositories, audit } = make();
  for (const identity of [ayesha, wildflower, sana]) {
    assert.throws(() => new UserAdminService(identity, repositories.users, audit), AccessDeniedError);
    assert.throws(() => new VendorAdminService(identity, repositories.vendors, audit), AccessDeniedError);
    assert.throws(() => new ReportService(identity, repositories), AccessDeniedError);
    assert.throws(() => new AuditLog(identity, repositories.audit), AccessDeniedError);
  }
});

test("report figures are calculated from records and follow the filters", async () => {
  const { reports } = make();
  const all = await reports.getReport();
  assert.deepEqual(all.usersByRole, { couple: 2, vendor: 7, planner: 2, admin: 1 });
  assert.equal(all.bookings, 4);
  assert.equal(all.bookedValue, 404000);
  assert.equal(all.topVendors[0].name, "Garden Marquee");
  const decoration = await reports.getReport({ category: "Decoration", from: "2027-01-01", to: "" });
  assert.equal(decoration.bookings, 2);
  assert.equal(decoration.bookedValue, 0);
  await assert.rejects(reports.getReport({ category: "All", from: "2027-02-01", to: "2027-01-01" }), /start date/);
  assert.equal(buildReport([], [], []).bookings, 0);
});
