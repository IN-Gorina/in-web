import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/shell/page-skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { listAnnouncements } from "@/lib/data/announcements/service";

import { AnnouncementsView, NewAnnouncementButton } from "./announcements-view";

export const metadata: Metadata = { title: "Avisos" };

/** Own boundary: the page reads the session, and the panel layout's boundary doesn't cover navigations between pages. */
export default function AvisosPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AvisosContent />
    </Suspense>
  );
}

async function AvisosContent() {
  await connection();
  const announcements = await listAnnouncements();
  return (
    <AnnouncementsView announcements={announcements}>
      <PageHeader
        title="Avisos"
        subtitle="Lo que publica el club en Social de la app. Los fijados van arriba, en un carrusel."
        actions={<NewAnnouncementButton />}
      />
    </AnnouncementsView>
  );
}
