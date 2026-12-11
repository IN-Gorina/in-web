import { Suspense } from "react";

import { LiveRefresh } from "@/components/shell/live-refresh";
import { PageSkeleton } from "@/components/shell/page-skeleton";
import { Sidebar, SidebarSkeleton } from "@/components/shell/sidebar";
import { ToastProvider } from "@/components/ui/toast";
import { getCurrentStaff } from "@/lib/data/session/service";

/*
 * Every panel page needs the signed-in staff member, which is read from the session cookie per
 * request. The sidebar streams in behind its boundary, and each page has its own (the one here
 * only covers navigating into the panel). Without a session, getCurrentStaff() redirects to
 * /ingresar (or /sin-acceso without a staff role).
 */
export default function PanelLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      {/* What the app changes (bookings, fixed slot requests, reports…) shows up on its own. */}
      <LiveRefresh />
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-control focus:bg-white focus:px-4 focus:py-2.5 focus:text-label focus:font-semibold focus:text-ink focus:shadow-menu"
      >
        Saltar al contenido
      </a>
      {/* Below lg the sidebar collapses into a top bar (see SidebarFrame). */}
      <div className="flex h-dvh flex-col overflow-hidden lg:flex-row">
        <Suspense fallback={<SidebarSkeleton />}>
          <SessionSidebar />
        </Suspense>
        <main
          id="contenido"
          tabIndex={-1}
          className="flex min-h-0 min-w-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5 focus:outline-none sm:px-6 lg:px-8 lg:py-7"
        >
          <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
        </main>
      </div>
    </ToastProvider>
  );
}

async function SessionSidebar() {
  const staff = await getCurrentStaff();
  return <Sidebar staff={staff} />;
}
