"use server";

import { revalidatePath } from "next/cache";

import { runAction, type ActionResult } from "@/lib/auth/guard";
import { audit, emit } from "@/lib/db/outbox";
import { newId, type Tx } from "@/lib/db/sql";

import { withTx } from "../writes";
import { announcementCategories, type AnnouncementCategory } from "./service";

const refresh = () => revalidatePath("/", "layout");

/** in-api's app.posts body limit (posts_body_check). */
const BODY_MAX = 2000;

/** in-api libs/portal: notifies every member of a new official post (PortalEvents.officialPublished). */
const OFFICIAL_PUBLISHED = "portal.official_published";

export type AnnouncementInput = {
  id?: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  /** Club event the announcement leads to (registration), or null. */
  eventId: string | null;
  /** Only when creating: send the "Novedad del club" notification to every member. */
  notify: boolean;
};

/**
 * The club's system user that signs official posts (users.firebase_uid = "system:club"), created
 * by in-api's announcements seed (`pnpm seed`).
 */
async function clubAuthor(tx: Tx): Promise<string> {
  const [author] = await tx<{ id: string }[]>`select id from app.users where firebase_uid = 'system:club'`;
  if (!author) throw new Error("Falta el usuario del club en la base: pedile al equipo técnico que cargue los avisos iniciales.");
  return author.id;
}

function validate(input: AnnouncementInput) {
  const body = input.body.trim();
  if (!body) throw new Error("Escribí el aviso.");
  if (body.length > BODY_MAX) throw new Error(`El aviso puede tener hasta ${BODY_MAX} caracteres.`);
  if (!announcementCategories.includes(input.category)) throw new Error("Elegí una categoría.");
  return body;
}

/** Creates or edits an announcement. It's published right away (the app has no drafts for posts). */
export async function saveAnnouncement(input: AnnouncementInput): Promise<ActionResult<{ notified: boolean }>> {
  return runAction("portal.moderar", (staff) =>
    withTx(async (tx) => {
      const body = validate(input);
      if (input.eventId) {
        const [event] = await tx`select id from app.club_events where id = ${input.eventId} and published_at is not null`;
        if (!event) throw new Error("Ese evento no está publicado.");
      }
      const eventId = input.eventId || null;
      if (input.id) {
        const [post] = await tx`
          update app.posts set body = ${body}, category = ${input.category}, pinned = ${input.pinned}, event_id = ${eventId}, edited_at = now(), updated_at = now()
          where id = ${input.id} and official returning id`;
        if (!post) throw new Error("Ese aviso ya no existe.");
        await audit(tx, staff, "announcement.updated", { type: "post", id: input.id }, { pinned: input.pinned });
        refresh();
        return { notified: false };
      }
      const id = newId();
      const authorId = await clubAuthor(tx);
      await tx`
        insert into app.posts (id, author_id, body, category, official, pinned, event_id, status, published_at)
        values (${id}, ${authorId}, ${body}, ${input.category}, true, ${input.pinned}, ${eventId}, 'published', now())`;
      if (input.notify) {
        await emit(tx, { topic: OFFICIAL_PUBLISHED, aggregateType: "post", aggregateId: id, payload: { postId: id } });
      }
      await audit(tx, staff, "announcement.created", { type: "post", id }, { pinned: input.pinned, notify: input.notify });
      refresh();
      return { notified: input.notify };
    }),
  );
}

/** Pins or unpins it on top of the app's feed (the carousel). */
export async function setAnnouncementPinned(id: string, pinned: boolean): Promise<ActionResult> {
  return runAction("portal.moderar", (staff) =>
    withTx(async (tx) => {
      const [post] = await tx`update app.posts set pinned = ${pinned}, updated_at = now() where id = ${id} and official returning id`;
      if (!post) throw new Error("Ese aviso ya no existe.");
      await audit(tx, staff, pinned ? "announcement.pinned" : "announcement.unpinned", { type: "post", id });
      refresh();
      return undefined;
    }),
  );
}

/** Deletes it from the app, with its comments and reactions (as in-api's seed does). */
export async function deleteAnnouncement(id: string): Promise<ActionResult> {
  return runAction("portal.moderar", (staff) =>
    withTx(async (tx) => {
      const [post] = await tx`delete from app.posts where id = ${id} and official returning id`;
      if (!post) throw new Error("Ese aviso ya no existe.");
      await audit(tx, staff, "announcement.deleted", { type: "post", id });
      refresh();
      return undefined;
    }),
  );
}
