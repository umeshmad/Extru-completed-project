import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@extru/auth";
import { LoginForm } from "~/app/login/login-form";

export default async function LoginPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (session) {
    // biome-ignore lint/suspicious/noExplicitAny: Next.js Typed Routes
    redirect("/" as any);
  }

  return <LoginForm />;
}
