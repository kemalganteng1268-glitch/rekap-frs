"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheckIcon,
  FileSpreadsheetIcon,
  LayoutDashboardIcon,
  UserPlusIcon,
} from "lucide-react";
import { cn } from "cn";

const LINKS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/mark", label: "Tandai Sudah FRS", icon: ClipboardCheckIcon },
  { href: "/add", label: "Tambah Data", icon: UserPlusIcon },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary ring-1 ring-primary/30">
            <FileSpreadsheetIcon className="size-4" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold text-foreground">
              Rekap FRS
            </span>
            <span className="block text-xs text-muted-foreground">
              Teknik Informatika · Ganjil 2026/2027
            </span>
          </span>
        </Link>

        <nav className="-mx-1 flex items-center gap-1 overflow-x-auto px-1">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/15 text-primary ring-1 ring-primary/25"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="size-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
