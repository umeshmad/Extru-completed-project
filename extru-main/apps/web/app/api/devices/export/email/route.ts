import { createCaller, createTRPCContext } from "@extru/api";
import { auth } from "@extru/auth";
import { DeviceReportEmail, sendEmail } from "@extru/email";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { serialNumber, startDate, endDate } = (await req.json()) as {
      serialNumber?: string;
      startDate?: string;
      endDate?: string;
    };

    if (!serialNumber || !startDate || !endDate) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const caller = createCaller(
      await createTRPCContext({
        headers: req.headers,
      }),
    );

    const report = await caller.devices.reportData({
      serialNumber,
      startDate,
      endDate,
    });

    await sendEmail({
      to: session.user.email,
      subject: `Power usage report - ${report.deviceName}`,
      react: DeviceReportEmail({
        deviceName: report.deviceName,
        serialNumber: report.serialNumber,
        startDate: report.startDate,
        endDate: report.endDate,
        totalPowerUsageKwh: report.totalPowerUsageKwh,
        avgPowerW: report.avgPowerW,
        maxPowerW: report.maxPowerW,
        minPowerW: report.minPowerW,
        powerPoints: report.powerPoints,
      }),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Export][Email] Failed:", error);
    return NextResponse.json({ error: "Failed to send report email" }, { status: 500 });
  }
}
