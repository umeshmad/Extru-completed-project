"use client";

import { motion } from "framer-motion";
import { authClient } from "@extru/auth/client";
import { Button } from "@extru/ui/components/button";
import { Hexagon } from "lucide-react";

export function LoginForm() {
  const handleSignIn = async () => {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: "/",
    });
  };

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-background font-sans text-foreground">
      {/* Soft Premium Background Elements */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {/* Dynamic Orbs */}
        <div className="absolute top-[-10%] left-[-10%] h-[60%] w-[60%] rounded-full bg-[oklch(0.65_0.22_120/0.05)] blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] h-[50%] w-[50%] rounded-full bg-[oklch(0.65_0.22_120/0.03)] blur-[100px]" />

        {/* Subtle Grid Accent */}
        <div
          className="absolute inset-0 opacity-[0.03] mix-blend-overlay"
          style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, oklch(0.65_0.22_120) 1px, transparent 0)`,
            backgroundSize: "32px 32px",
          }}
        />
      </div>

      {/* Login Intelligence Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md px-6"
      >
        <div className="group relative overflow-hidden rounded-[3rem] p-8 md:p-10 glass-card shadow-3xl border border-border/50 transition-all duration-700 hover:border-[oklch(0.65_0.22_120/0.3)]">
          {/* Top Decorative Line */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/3 h-px bg-linear-to-r from-transparent via-[oklch(0.65_0.22_120/0.5)] to-transparent" />

          {/* Identity Section */}
          <div className="mb-12 text-center">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 100 }}
              className="relative mx-auto mb-8 flex h-20 w-20 items-center justify-center"
            >
              {/* Glow Effect */}
              <div className="absolute inset-0 rounded-[2rem] bg-[oklch(0.65_0.22_120/0.2)] blur-2xl animate-pulse" />

              <div className="relative flex h-full w-full items-center justify-center rounded-[2rem] bg-[oklch(0.65_0.22_120)] shadow-2xl shadow-[oklch(0.65_0.22_120/0.3)]">
                <Hexagon className="h-10 w-10 text-white fill-white/10" />
              </div>
            </motion.div>

            <h1 className="mb-3 text-4xl font-black tracking-tighter text-foreground italic">
              POWMON
            </h1>
            <p className="text-[10px] font-bold tracking-[0.4em] text-muted-foreground uppercase opacity-80">
              Intelligence Flow Console
            </p>
          </div>

          <div className="relative space-y-8">
            <Button
              onClick={handleSignIn}
              size="lg"
              className="group relative h-14 w-full overflow-hidden rounded-2xl bg-foreground px-8 text-sm font-black uppercase tracking-widest text-background shadow-2xl transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] border-none"
            >
              <div className="flex items-center justify-center gap-4">
                <svg
                  className="h-5 w-5 transition-transform group-hover:scale-110"
                  viewBox="0 0 24 24"
                  role="img"
                  aria-labelledby="google-logo-title"
                >
                  <title id="google-logo-title">Google Identifier</title>
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="currentColor"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="currentColor"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                    fill="currentColor"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="currentColor"
                  />
                </svg>
                Secure Connection
              </div>
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border/50" />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-[0.2em]">
                <span className="bg-background px-3 text-muted-foreground">
                  Encrypted Handshake
                </span>
              </div>
            </div>
          </div>

          <div className="mt-12 text-center">
            <p className="text-[10px] font-bold text-muted-foreground/60 leading-relaxed uppercase tracking-wider">
              By initializing connection, you accept the <br />
              <a
                href="/"
                className="text-foreground underline decoration-[oklch(0.65_0.22_120/0.4)] transition-all hover:text-[oklch(0.65_0.22_120)]"
              >
                Intelligence Protocols
              </a>{" "}
              and{" "}
              <a
                href="/"
                className="text-foreground underline decoration-[oklch(0.65_0.22_120/0.4)] transition-all hover:text-[oklch(0.65_0.22_120)]"
              >
                Node Standards
              </a>
              .
            </p>
          </div>
        </div>
      </motion.div>

      {/* Console Version Info */}
      <div className="absolute bottom-8 flex gap-8 text-[9px] font-black tracking-[0.3em] uppercase text-muted-foreground/40">
        <span className="flex items-center gap-2">
          <div className="h-1 w-1 rounded-full bg-[oklch(0.65_0.22_120)] animate-pulse" />
          Nodes Active
        </span>
        <span>Version 2.1.0-Core</span>
      </div>
    </div>
  );
}
