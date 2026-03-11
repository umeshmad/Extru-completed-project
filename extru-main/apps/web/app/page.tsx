import { auth } from "@extru/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardClient } from "~/app/_components/dashboard";

export default async function Page() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    // biome-ignore lint/suspicious/noExplicitAny: Next.js Typed Routes
    redirect("/login" as any);
  }

  return (
    <DashboardClient />
  );
}
