import { auth } from "@extru/auth";
import { prisma } from "@extru/db";
import { sendEmail, DeviceRegistrationEmail } from "@extru/email";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { serialNumber, deviceName, category } = await req.json();

    if (!serialNumber || !deviceName) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    // 1. Upsert Device (keep it unregistered for now)
    const device = await prisma.device.upsert({
      where: { serialNumber },
      update: {
        name: deviceName,
        userId: session.user.id,
        category: category || "APPLIANCES",
      },
      create: {
        serialNumber,
        name: deviceName,
        userId: session.user.id,
        category: category || "APPLIANCES",
        isRegistered: false,
      },
    });

    // 2. Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // 3. Save OTP to DB
    await prisma.deviceOTP.create({
      data: {
        code: otpCode,
        deviceId: device.id,
        expiresAt,
      },
    });

    // 4. Send Email
    await sendEmail({
      to: session.user.email,
      subject: `Register your device: ${deviceName}`,
      react: DeviceRegistrationEmail({ deviceName, otp: otpCode }),
    });

    return NextResponse.json({ success: true, message: "OTP sent to email" });
  } catch (error) {
    console.error("Device registration error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
