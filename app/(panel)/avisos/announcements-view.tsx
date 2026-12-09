"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmented, Switch, SwitchRow } from "@/components/ui/choice";
import { ConfirmDialog, Modal } from "@/components/ui/dialog";
import { Field, TextArea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Table, TableBody, TableCell, TableFooter, TableHeader, TableHeaderCell, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { deleteAnnouncement, saveAnnouncement, setAnnouncementPinned } from "@/lib/data/announcements/actions";
import type { Announcement, AnnouncementCategory } from "@/lib/data/announcements/service";
import { hoursAgo, shortDate } from "@/lib/dates";

const BODY_MAX = 2000;

const categoryLabels: Record<string, string> = { avisos: "Avisos", torneos: "Torneos" };

export type EventOption = { id: string; label: string };

const NO_EVENT = "ninguno";

const Ctx = createContext<{ openForm: (announcement?: Announcement) => void } | null>(null);

export function NewAnnouncementButton() {
  const ctx = useContext(Ctx);
  return (
    <Button icon="plus" onClick={() => ctx?.openForm()}>
      Nuevo aviso
    </Button>
  );
}

export function AnnouncementsView({
  announcements,
  events,
  children,
}: {
  announcements: Announcement[];
  events: EventOption[];
  children: ReactNode;
}) {
  const eventLabel = (id: string | null) => (id ? (events.find((e) => e.id === id)?.label ?? "un evento que ya no está publicado") : null);
  const [form, setForm] = useState<{ announcement?: Announcement } | null>(null);
  const pinned = announcements.filter((a) => a.pinned).length;

  return (
    <Ctx.Provider value={{ openForm: (announcement) => setForm({ announcement }) }}>
      {children}
      <Table label="Avisos" className="flex-1">
        <TableHeader>
          <TableHeaderCell grow>Aviso</TableHeaderCell>
          <TableHeaderCell width={120}>Categoría</TableHeaderCell>
          <TableHeaderCell width={120}>Fijado</TableHeaderCell>
        </TableHeader>
        {announcements.length === 0 ? (
          <EmptyState icon="bell" title="Todavía no hay avisos" description="Creá uno con «Nuevo aviso»: aparece en Social de la app." />
        ) : (
          <TableBody>
            {announcements.map((a) => (
              <TableRow key={a.id} height={84} onClick={() => setForm({ announcement: a })}>
                <TableCell grow>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="line-clamp-2 text-body font-semibold text-ink">{a.body}</span>
                    <span className="truncate text-body-sm font-medium text-ink-muted">
                      {shortDate(a.createdAt)}
                      {a.comments > 0 && ` · ${a.comments} ${a.comments === 1 ? "comentario" : "comentarios"}`}
                      {a.hidden && " · oculto por moderación"}
                      {a.fromSeed && " · cargado por el sistema"}
                      {a.eventId && ` · lleva a ${eventLabel(a.eventId)}`}
                    </span>
                  </span>
                </TableCell>
                <TableCell width={120}>
                  <Badge tone="neutral">{categoryLabels[a.category] ?? a.category}</Badge>
                </TableCell>
                <TableCell width={120}>
                  {/* Its own control: toggling it doesn't open the row. */}
                  <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                    <PinSwitch announcement={a} />
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        )}
        <TableFooter>
          <span>
            {announcements.length} {announcements.length === 1 ? "aviso" : "avisos"} · {pinned} {pinned === 1 ? "fijado" : "fijados"} en el carrusel
          </span>
        </TableFooter>
      </Table>

      {form && <AnnouncementFormModal announcement={form.announcement} events={events} onClose={() => setForm(null)} />}
    </Ctx.Provider>
  );
}

function PinSwitch({ announcement }: { announcement: Announcement }) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [pinned, setPinned] = useState(announcement.pinned);
  const toggle = (next: boolean) => {
    setPinned(next);
    startTransition(async () => {
      const result = await setAnnouncementPinned(announcement.id, next);
      if (!result.ok) {
        setPinned(!next);
        toast(result.error);
        return;
      }
      toast(next ? "Aviso fijado en el carrusel" : "Aviso desfijado");
    });
  };
  return <Switch checked={pinned} onChange={toggle} disabled={pending} label={pinned ? "Desfijar aviso" : "Fijar aviso"} />;
}

// ── Nuevo / editar aviso ──────────────────────────────────────────────

function AnnouncementFormModal({ announcement, events, onClose }: { announcement?: Announcement; events: EventOption[]; onClose: () => void }) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [body, setBody] = useState(announcement?.body ?? "");
  const [category, setCategory] = useState<AnnouncementCategory>(announcement?.category === "torneos" ? "torneos" : "avisos");
  const [pinned, setPinned] = useState(announcement?.pinned ?? false);
  const [notify, setNotify] = useState(false);
  const [eventId, setEventId] = useState<string>(announcement?.eventId ?? NO_EVENT);
  const editing = announcement !== undefined;

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const result = await saveAnnouncement({
        id: announcement?.id,
        body,
        category,
        pinned,
        eventId: eventId === NO_EVENT ? null : eventId,
        notify: !editing && notify,
      });
      if (!result.ok) return setError(result.error);
      toast(editing ? "Cambios guardados" : result.data.notified ? "Aviso publicado · la notificación sale ahora" : "Aviso publicado");
      onClose();
    });
  };

  const remove = () => {
    if (!announcement) return;
    startTransition(async () => {
      const result = await deleteAnnouncement(announcement.id);
      if (!result.ok) {
        setConfirmDelete(false);
        return setError(result.error);
      }
      toast("Aviso borrado");
      onClose();
    });
  };

  return (
    <>
      <Modal
        open={!confirmDelete}
        onClose={onClose}
        width={620}
        title={editing ? "Editar aviso" : "Nuevo aviso"}
        subtitle={editing && announcement.editedAt ? `Editado ${hoursAgo(announcement.editedAt)}` : "Se publica al toque en Social de la app, firmado por el club."}
        footer={
          <>
            {/* The form is a native <dialog> (top layer): toasts stay behind it, so errors show here. */}
            {error ? (
              <span role="alert" className="flex flex-1 items-center gap-1.5 text-body-sm font-semibold text-danger">
                <Icon name="alert" size={16} className="shrink-0" />
                {error}
              </span>
            ) : (
              <span className="flex-1">
                {editing && (
                  <Button variant="danger-outline" size="lg" onClick={() => setConfirmDelete(true)} disabled={pending}>
                    Borrar
                  </Button>
                )}
              </span>
            )}
            <Button variant="ghost" size="lg" onClick={onClose} disabled={pending}>
              Cancelar
            </Button>
            <Button size="lg" onClick={submit} pending={pending} disabled={pending || !body.trim()}>
              {editing ? "Guardar cambios" : "Publicar"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          {announcement?.fromSeed && (
            <p className="rounded-md bg-warning-soft p-3 text-body-sm font-medium text-warning">
              Este aviso lo cargó el sistema: si el equipo técnico vuelve a cargar los avisos, el texto y el fijado vuelven a como estaban.
            </p>
          )}
          <Field label="Aviso" aside={`${body.length} / ${BODY_MAX}`}>
            <TextArea
              maxLength={BODY_MAX}
              rows={6}
              placeholder="Ej: El sábado cerramos a las 20 por el torneo de fin de año."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          <Field label="Categoría">
            <Segmented
              variant="field"
              label="Categoría"
              value={category}
              onChange={setCategory}
              options={[
                { value: "avisos", label: "Avisos" },
                { value: "torneos", label: "Torneos" },
              ]}
            />
          </Field>
          <Field
            label="Lleva a la inscripción"
            message={events.length === 0 ? "Publicá el evento en Eventos (por ejemplo, el torneo) para poder elegirlo acá." : "En la app el aviso muestra «Inscribirme» y abre ese evento."}
          >
            <Select
              variant="field"
              label="Evento"
              value={eventId}
              onChange={setEventId}
              options={[{ value: NO_EVENT, label: "Ninguno" }, ...events.map((e) => ({ value: e.id, label: e.label }))]}
            />
          </Field>
          <SwitchRow
            title="Fijar arriba en la app"
            description="Va en el carrusel de avisos, arriba de todo en Social. Sin fijar, aparece con el resto por fecha."
            checked={pinned}
            onChange={setPinned}
          />
          {!editing && (
            <SwitchRow
              title="Avisar a los socios"
              description="Les llega una notificación de «Novedad del club» al publicarlo."
              checked={notify}
              onChange={setNotify}
            />
          )}
        </div>
      </Modal>
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        title="¿Borrás este aviso?"
        description="Deja de verse en la app, con sus comentarios y reacciones. No se puede deshacer."
        confirmLabel="Borrar aviso"
        pending={pending}
      />
    </>
  );
}
