"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { TextArea } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { formatTime } from "@/lib/dates";
import type { MessageService } from "@/services/communication/message-service";
import { useIdentity } from "../../auth/auth-context";

export function MessageThread({ service, bookingId }: { service: MessageService; bookingId: string }) {
  const identity = useIdentity();
  const load = useCallback(() => service.list(bookingId), [service, bookingId]);
  const state = useLiveData(load);
  const action = useAction();
  const [text, setText] = useState("");

  return (
    <Panel title="Messages">
      <Loaded state={state}>{(messages) => messages.length === 0 ? <EmptyState>No messages yet.</EmptyState> : (
        <ul className="max-h-80 space-y-3 overflow-y-auto">{messages.map((message) => (
          <li key={message.id} className={`max-w-[85%] rounded-xl p-3 text-sm ${message.senderId === identity.id ? "ml-auto bg-brand-soft" : "bg-surface"}`}>
            <p className="break-words">{message.text}</p><p className="mt-1 text-xs text-gray-600">{message.senderName} · {formatTime(message.createdAt)}</p>
          </li>
        ))}</ul>
      )}</Loaded>
      <form className="mt-4 space-y-3" onSubmit={(event) => { event.preventDefault(); void action.run(() => service.send(bookingId, text), "").then((sent) => { if (sent) setText(""); }); }}>
        <Messages error={action.error} />
        <TextArea label="Write a message" required rows={2} maxLength={600} value={text} onChange={setText} />
        <Button type="submit" small disabled={action.isBusy}>Send</Button>
      </form>
    </Panel>
  );
}
