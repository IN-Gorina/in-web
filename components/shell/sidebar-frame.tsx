"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { IconButton } from "../ui/button";

/**
 * From lg up the sidebar is a fixed column next to the page. Below that it hides behind a top
 * bar and slides in over the page; following a link, tapping the scrim or pressing Esc closes it.
 */
export function SidebarFrame({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <MobileTopBar>
        <IconButton
          icon="menu"
          label="Abrir menú"
          tone="plain"
          aria-expanded={open}
          aria-controls="panel-sidebar"
          onClick={() => setOpen(true)}
        />
      </MobileTopBar>

      {open && (
        <div aria-hidden className="fixed inset-0 z-40 animate-fade-in bg-scrim lg:hidden" onClick={() => setOpen(false)} />
      )}

      {/* `invisible` while closed keeps the off-screen links out of the tab order. */}
      <div
        id="panel-sidebar"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className={cn(
          "fixed inset-y-0 left-0 z-50 h-full transition-[translate,visibility] duration-200 ease-out",
          "lg:visible lg:static lg:translate-x-0 lg:transition-none",
          open ? "visible translate-x-0 shadow-menu" : "invisible -translate-x-full",
        )}
      >
        {children}
      </div>
    </>
  );
}

/** Logo and menu button across the top of the page below lg. */
export function MobileTopBar({ children }: { children?: ReactNode }) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 lg:hidden">
      <Link href="/" className="flex items-center gap-2.5">
        <Image src="/brand/in-gorina-blue.png" alt="" width={24} height={28} />
        <span className="font-display text-[17px] leading-[22px] text-ink">IN Gorina</span>
      </Link>
      {children}
    </div>
  );
}
