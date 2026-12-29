"use client";

import { useMemo } from "react";
import { repositories } from "../../composition/repositories";
import { AuditLog } from "../../services/admin/audit-log";
import { ReportService } from "../../services/admin/report-service";
import { UserAdminService } from "../../services/admin/user-admin-service";
import { VendorAdminService } from "../../services/admin/vendor-admin-service";
import { useIdentity } from "../auth/auth-context";

/** Builds the admin use cases for the signed-in admin. */
export function useAdminPortal() {
  const identity = useIdentity();
  return useMemo(() => {
    const audit = new AuditLog(identity, repositories.audit);
    return {
      audit,
      users: new UserAdminService(identity, repositories.users, audit),
      vendors: new VendorAdminService(identity, repositories.vendors, audit),
      reports: new ReportService(identity, repositories),
    };
  }, [identity]);
}
