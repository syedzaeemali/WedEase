"use client";

import { Button } from "@/components/ui/button";
import { clearDemoData } from "@/composition/repositories";

export function ResetDemoData() {
  function reset() {
    if (!window.confirm("Reset all WedEase demo data in this browser? Every change you made will be deleted.")) return;
    clearDemoData();
    window.location.reload();
  }
  return <Button variant="secondary" small onClick={reset}>Reset demo data</Button>;
}
