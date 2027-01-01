import type { ReactNode } from "react";
import type { Instalment, PriceLine } from "@/domain/booking";
import { formatMoney } from "@/lib/money";
import { PaymentStatusBadge } from "./status-badge";

export function PriceLines({ lines, total }: { lines: PriceLine[]; total: number }) {
  return (
    <dl className="space-y-2 rounded-xl bg-surface p-4 text-sm">
      {lines.map((line, index) => <div key={index} className="flex justify-between gap-4"><dt className="min-w-0 break-words">{line.label}</dt><dd className="shrink-0">{formatMoney(line.amount)}</dd></div>)}
      <div className="flex justify-between gap-4 border-t border-line pt-2 font-bold"><dt>Total</dt><dd>{formatMoney(total)}</dd></div>
    </dl>
  );
}

export function PaymentPlan({ instalments, paid, action }: { instalments: Instalment[]; paid: number; action?: (instalment: Instalment) => ReactNode }) {
  return (
    <div>
      <ul className="divide-y divide-line">
        {instalments.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <span><b>{item.label}</b><span className="block text-xs text-gray-600">Due {item.dueDate}</span></span>
            <span className="flex flex-wrap items-center gap-3">{formatMoney(item.amount)}<PaymentStatusBadge status={item.status} />{action?.(item)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm">Paid after refunds: <b>{formatMoney(paid)}</b></p>
    </div>
  );
}
