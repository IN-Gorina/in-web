import "server-only";

import { sql } from "@/lib/db/sql";

import { iso } from "../rows";

/*
 * The club's announcements: in-api's official posts (app.posts.official), signed by the club's
 * system user. The app shows the pinned ones in a carousel on top of Social and the rest by date.
 * The ones loaded by in-api's seed (seed_key) are listed too.
 */

export const announcementCategories = ["avisos", "torneos"] as const;
export type AnnouncementCategory = (typeof announcementCategories)[number];

export type Announcement = {
  id: string;
  body: string;
  category: string;
  pinned: boolean;
  /** Club event it leads to ("Inscribirme" in the app), e.g. a tournament. */
  eventId: string | null;
  hidden: boolean;
  fromSeed: boolean;
  comments: number;
  createdAt: string;
  editedAt: string | null;
};

type Row = {
  id: string;
  body: string;
  category: string;
  pinned: boolean;
  event_id: string | null;
  status: string;
  seed_key: string | null;
  comment_count: number;
  created_at: Date;
  edited_at: Date | null;
};

/** Pinned first, then newest first (the order the app shows them in). */
export async function listAnnouncements(): Promise<Announcement[]> {
  const rows = await sql()<Row[]>`
    select id, body, category, pinned, event_id, status, seed_key, comment_count, created_at, edited_at
    from app.posts
    where official
    order by pinned desc, created_at desc
    limit 200`;
  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    category: r.category,
    pinned: r.pinned,
    eventId: r.event_id,
    hidden: r.status === "hidden",
    fromSeed: r.seed_key !== null,
    comments: r.comment_count,
    createdAt: iso(r.created_at),
    editedAt: r.edited_at ? iso(r.edited_at) : null,
  }));
}
