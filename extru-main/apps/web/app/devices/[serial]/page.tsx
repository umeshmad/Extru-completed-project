import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@extru/auth";

import { DeviceDetailClient } from "~/app/devices/[serial]/device-detail";

export const dynamic = 'force-dynamic';

export default async function DeviceDetailPage({
  params,
}: {
  params: Promise<{ serial: string }>;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    // biome-ignore lint/suspicious/noExplicitAny: Next.js Typed Routes
    redirect("/login" as any);
  }

  const { serial } = await params;

  return <DeviceDetailClient serialNumber={serial} />;
}
