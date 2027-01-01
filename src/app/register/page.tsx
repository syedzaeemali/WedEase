import type { Metadata } from "next";
import { Panel } from "@/components/ui/panel";
import { RegisterForm } from "../../features/auth/components/register-form";

export const metadata: Metadata = { title: "WedEase | Create an account" };

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center p-5">
      <h1 className="mb-6 text-center font-serif text-4xl font-bold text-brand">WedEase</h1>
      <Panel title="Create an account"><RegisterForm /></Panel>
    </main>
  );
}
