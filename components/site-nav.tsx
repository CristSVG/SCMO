"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "New idea", owns: "/ideas" },
  { href: "/videos", label: "My videos", owns: "/videos" },
  { href: "/results", label: "What works", owns: "/results" },
  { href: "/channel", label: "My channel", owns: "/channel" },
  { href: "/youtube", label: "YouTube", owns: "/youtube" },
];

export function SiteNav() {
  const pathname = usePathname();
  return (
    <nav className="site-nav" aria-label="Main">
      {LINKS.map(({ href, label, owns }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href || pathname.startsWith(owns) ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
