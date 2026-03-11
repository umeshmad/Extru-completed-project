import { Resend } from "resend";
import { env } from "@extru/env";
import type React from "react";

export const resend = new Resend(env.RESEND_API_KEY);

export async function sendEmail(options: {
  from?: string;
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  react?: React.ReactElement | React.ReactNode;
}) {
  const { from, to, subject, html, text, react } = options;

  return await resend.emails.send({
    from: from ?? `Extru <${env.RESEND_FROM_EMAIL}>`,
    to,
    subject,
    html: html ?? (react ? undefined : ""),
    text: text ?? "",
    react: react as React.ReactElement,
  });
}

export * from "./templates/welcome";
export * from "./templates/device-registration";
export * from "./templates/device-report";
export * from "resend";
