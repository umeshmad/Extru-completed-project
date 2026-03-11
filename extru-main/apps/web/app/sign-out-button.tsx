"use client";

import { authClient } from "@extru/auth/client";
import { Button } from "@extru/ui/components/button";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

export function SignOutButton() {
  const router = useRouter();

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          // biome-ignore lint/suspicious/noExplicitAny: Next.js Typed Routes
          router.push("/login" as any);
          router.refresh();
        },
      },
    });
  };

  return (
    <Button
      onClick={handleSignOut}
      variant="ghost"
      className="gap-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted font-bold transition-all"
    >
      <LogOut className="h-4 w-4" />
      Terminate Session
    </Button>
  );
}
