import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/shell/page-skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { listAnnouncements } from "@/lib/data/announcements/service";
import { listEvents } from "@/lib/data/events/service";
import { shortDate } from "@/lib/dates";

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
  const [announcements, events] = await Promise.all([listAnnouncements(), listEvents()]);
  // What an announcement can lead to: published events (a tournament's registration, a clínica…).
  const eventOptions = events
    .filter((e) => e.status === "publicado")
    .map((e) => ({ id: e.id, label: e.start ? `${e.title} · ${shortDate(e.start)}` : e.title }));
  return (
    <AnnouncementsView announcements={announcements} events={eventOptions}>
      <PageHeader
        title="Avisos"
        subtitle="Lo que publica el club en Social de la app. Los fijados van arriba, en un carrusel."
        actions={<NewAnnouncementButton />}
      />
    </AnnouncementsView>
  );
}
