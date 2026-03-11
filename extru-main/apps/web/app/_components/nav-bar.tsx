"use client";

import { usePathname, useRouter } from "next/navigation";
import { Zap, ChevronLeft, LayoutGrid, Sun, Moon, LogOut } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { authClient } from "@extru/auth/client";
import { useTheme } from "./theme-provider";

interface NavBarProps {
    userName?: string;
    userImage?: string;
}

export function NavBar({ userName, userImage }: NavBarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const { theme, toggleTheme } = useTheme();
    const [isProfileOpen, setIsProfileOpen] = useState(false);

    const isDashboard = pathname === "/";
    const isLoginPage = pathname === "/login";
    const isDark = theme === "dark";

    const handleSignOut = async () => {
        await authClient.signOut();
        router.push("/login" as any);
        setIsProfileOpen(false);
    };

    // Hide nav bar internal brand info on non-dashboard pages as requested
    // "not need to show brand icon and names in that pages"

    return (
        <header className="fixed bottom-0 left-0 right-0 z-50 px-3 sm:px-6 py-2 sm:top-0 sm:bottom-auto sm:py-3">
            <div
                className="mx-auto max-w-7xl relative rounded-2xl border border-border bg-background shadow-xl backdrop-blur-0 sm:rounded-3xl sm:bg-card sm:shadow-2xl sm:backdrop-blur-3xl sm:dark:shadow-[0_0_40px_rgba(0,0,0,0.5)]"
            >
                <div
                    className="pointer-events-none absolute inset-0 hidden rounded-3xl sm:block"
                    style={{
                        backgroundImage: 'radial-gradient(circle at top right, rgba(163,230,53,0.08), transparent 60%)'
                    }}
                />
                <div className="absolute inset-0 hidden bg-gradient-to-b from-primary/8 to-transparent pointer-events-none rounded-3xl sm:block" />
                <div className="relative z-10 flex items-center justify-between px-3 sm:px-6 py-2 sm:py-4">
                <div className="flex items-center gap-4">
                    {!isDashboard && !isLoginPage ? (
                        <button
                            onClick={() => router.back()}
                            className="flex h-11 w-11 items-center justify-center rounded-2xl glass-card border border-border transition-transform active:scale-90"
                        >
                            <ChevronLeft className="h-6 w-6 text-foreground" />
                        </button>
                    ) : !isLoginPage ? (
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black dark:bg-primary shadow-[0_0_20px_rgba(163,230,53,0.3)]">
                                <Zap className="h-7 w-7 text-primary dark:text-black fill-current" />
                            </div>
                            <div className="hidden sm:block">
                                <h1 className="text-xl font-bold tracking-tight text-foreground">
                                    PowerMonitor
                                </h1>
                                <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground/80 leading-none">
                                    Energy Management
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black dark:bg-primary shadow-[0_0_20px_rgba(163,230,53,0.3)]">
                                <Zap className="h-7 w-7 text-primary dark:text-black fill-current" />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold tracking-tight text-foreground">
                                    POWMON
                                </h1>
                            </div>
                        </div>
                    )}
                </div>

                {userName && !isLoginPage && (
                    <div className="flex items-center gap-4 relative">
                        <div className="hidden text-right lg:block">
                            <p className="text-sm font-bold text-foreground">{userName}</p>
                            <p className="text-[10px] font-extrabold text-muted-foreground/80 uppercase tracking-[0.1em] leading-none mt-1">Status: Active</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsProfileOpen(!isProfileOpen)}
                            className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary border border-border overflow-hidden transition-transform active:scale-95 shadow-sm"
                        >
                            {userImage ? (
                                <img src={userImage} alt={userName} className="h-full w-full object-cover" />
                            ) : (
                                <span className="text-sm font-bold">{userName ? userName.substring(0, 2).toUpperCase() : "?"}</span>
                            )}
                        </button>

                        <AnimatePresence>
                            {isProfileOpen && (
                                <>
                                    <div
                                        className="fixed inset-0 z-[45]"
                                        onClick={() => setIsProfileOpen(false)}
                                    />
                                    <motion.div
                                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                        className="absolute right-0 bottom-full mb-2 w-56 z-[60] rounded-2xl p-2 shadow-xl backdrop-blur-0 border border-border bg-background sm:top-full sm:bottom-auto sm:mt-2 sm:mb-0 sm:shadow-2xl sm:backdrop-blur-3xl sm:bg-background/95 sm:dark:bg-background/95 sm:dark:shadow-[0_0_40px_rgba(0,0,0,0.6)] overflow-hidden"
                                    >
                                        <div className="absolute inset-0 bg-card/90 pointer-events-none rounded-2xl" />
                                        <div className="relative z-10">
                                            <div className="px-3 py-2 border-b border-border/50 mb-1">
                                                <p className="text-xs font-bold text-foreground truncate">{userName}</p>
                                                <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">Account Settings</p>
                                            </div>

                                        <Link
                                            href={"/devices/add" as any}
                                            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl hover:bg-primary/10 hover:border-primary/20 border border-transparent text-xs font-bold transition-all text-left"
                                            onClick={() => setIsProfileOpen(false)}
                                        >
                                            <LayoutGrid className="h-4 w-4" />
                                            Add New Device
                                        </Link>

                                        <button
                                            type="button"
                                            onClick={toggleTheme}
                                            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-primary/10 hover:border-primary/20 border border-transparent text-xs font-bold transition-all"
                                        >
                                            <div className="flex items-center gap-2">
                                                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                                                {isDark ? "Light Mode" : "Dark Mode"}
                                            </div>
                                            <div className={`h-5 w-9 rounded-full relative transition-colors ${isDark ? "bg-primary" : "bg-muted-foreground/20"}`}>
                                                <div className={`absolute top-1 h-3 w-3 rounded-full bg-white transition-all ${isDark ? "left-5" : "left-1"}`} />
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleSignOut}
                                            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl hover:bg-destructive/10 hover:text-destructive hover:border-destructive/20 border border-transparent text-xs font-bold transition-all text-left mt-1"
                                        >
                                            <LogOut className="h-4 w-4" />
                                            Logout
                                        </button>
                                        </div>
                                    </motion.div>
                                </>
                            )}
                        </AnimatePresence>
                    </div>
                )}

                {isLoginPage && (
                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="flex h-11 w-11 items-center justify-center rounded-2xl glass-card border border-border transition-transform active:scale-95 shadow-sm"
                    >
                        {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                    </button>
                )}
                </div>
            </div>
        </header>
    );
}
