"use client";

import { useCallback } from "react";
import { Badge, LoadingState, Messages } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useLiveData } from "@/hooks/use-live-data";
import { useIdentity } from "../../auth/auth-context";
import { useVendorPortal } from "../use-vendor-portal";

const sources = [repositories.vendors];

export function VendorSettings() {
  const identity = useIdentity();
  const portal = useVendorPortal();
  const load = useCallback(() => portal.profile.getProfile(), [portal]);
  const { data: profile, error } = useLiveData(load, sources);

  if (error) return <Messages error={error} />;
  if (!profile) return <LoadingState />;
  return (
    <>
      <Panel title="Account">
        <dl className="grid gap-4 text-sm sm:grid-cols-2 [&_dd]:mt-1 [&_dd]:break-words [&_dd]:font-medium [&_dt]:text-xs [&_dt]:text-gray-600">
          <div><dt>Sign-in email</dt><dd>{identity.email}</dd></div>
          <div><dt>Vendor ID</dt><dd>{profile.id}</dd></div>
          <div><dt>Listing status</dt><dd><Badge tone={profile.status === "active" ? "good" : "bad"}>{profile.status}</Badge></dd></div>
        </dl>
        <p className="mt-4 text-sm text-gray-600">An admin controls your listing status. While it is inactive, couples cannot find you or send new requests.</p>
      </Panel>
      <Panel title="Where your data is kept">
        <p className="text-sm text-gray-700">This prototype saves data in this browser only. It does not sync to other browsers or devices, and it does not send email or SMS.</p>
      </Panel>
    </>
  );
}
