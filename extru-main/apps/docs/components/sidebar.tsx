"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { label: "Home", href: "/" },
  {
    label: "Getting Started",
    href: "/getting-started",
  },
  {
    label: "Architecture",
    href: "/architecture",
  },
  {
    label: "Features",
    href: "/features",
  },
  {
    label: "Device Setup",
    href: "/device-setup",
  },
  {
    label: "MQTT Protocol",
    href: "/mqtt",
  },
  {
    label: "API Reference",
    href: "/api",
  },
  {
    label: "Troubleshooting",
    href: "/troubleshooting",
  },
  {
    label: "FAQ",
    href: "/faq",
  },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-16 hidden h-[calc(100vh-4rem)] w-64 overflow-y-auto border-r border-white/10 bg-black/50 backdrop-blur md:block">
      <nav className="space-y-1 p-6">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`block rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-200 ${
              pathname === item.href
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
                : "text-gray-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
