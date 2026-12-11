import { getSignedInAccount } from "@/lib/data/session/service";
import { sql } from "@/lib/db/sql";

/*
 * What changed in in-api's database, as one fingerprint: the latest update of each table the
 * panel shows plus the size of the ones without timestamps. The panel polls it (LiveRefresh) and
 * reloads the page's data only when it moves, so a fixed slot request, a booking or a report
 * made from the app shows up without refreshing by hand. Cheap: max() over small tables.
 */
export async function GET() {
  const account = await getSignedInAccount();
  if (!account?.role) return Response.json({ error: "Sin sesión." }, { status: 401 });

  const [row] = await sql()<{ fingerprint: string }[]>`
    select concat_ws('|',
      (select max(updated_at) from app.court_occupancy),
      (select max(occurred_at) from app.occupancy_events),
      (select max(updated_at) from app.recurring_bookings),
      (select max(updated_at) from app.payment_intents),
      (select max(updated_at) from app.matches),
      (select count(*) from app.match_participants),
      (select max(updated_at) from app.posts),
      (select max(created_at) from app.content_reports),
      (select max(updated_at) from app.club_events),
      (select count(*) from app.event_registrations),
      (select max(updated_at) from app.users),
      (select max(updated_at) from app.club)
    ) as fingerprint`;

  return Response.json({ fingerprint: row?.fingerprint ?? "" }, { headers: { "cache-control": "no-store" } });
}
