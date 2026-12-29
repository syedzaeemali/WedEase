import type { Metadata } from "next";
import { Panel } from "@/components/ui/panel";
import { LoginForm } from "../../features/auth/components/login-form";
import { ResetDemoData } from "../../features/auth/components/reset-demo-data";

export const metadata: Metadata = { title: "WedEase | Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center p-5">
      <div className="mb-6 text-center">
        <div aria-hidden="true" className="text-3xl text-brand-accent">✧ ♡ ✧</div>
        <h1 className="font-serif text-4xl font-bold text-brand">WedEase</h1>
        <p className="mt-2 text-sm text-gray-600">Wedding planning for couples, vendors and planners</p>
      </div>
      <Panel title="Sign in"><LoginForm /></Panel>
      <div className="mt-4 text-center"><ResetDemoData /></div>
    </main>
  );
}
