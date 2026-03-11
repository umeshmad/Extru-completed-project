import { createCaller, createTRPCContext } from "@extru/api";
import { auth } from "@extru/auth";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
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

    return NextResponse.json({ success: true, report });
  } catch (error) {
    console.error("[Export][Report] Failed:", error);
    return NextResponse.json({ error: "Failed to load report data" }, { status: 500 });
  }
}
