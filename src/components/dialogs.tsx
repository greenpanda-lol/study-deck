"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { Subject } from "@/lib/db";
import { COLORS, type ColorKey, ICONS, type IconKey } from "@/lib/subject-style";
import { Icon, SubjectIcon } from "./icons";
import { cover, Notebook } from "./notebook";

export async function send(url: string, method: string, body?: unknown): Promise<{ id: string }> {
  const form = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body && !form ? { "Content-Type": "application/json" } : undefined,
      body: form ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("A szerver nem érhető el. Ellenőrizd a hálózatot.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "A művelet nem sikerült.");
  return data;
}

/** Mount to open; `onClose` must unmount it. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="modal" aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="modal-body">
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Bezárás" onClick={() => ref.current?.close()}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

const ErrorText = ({ children }: { children: string }) => (children ? <p className="error" role="alert">{children}</p> : null);

function SubjectForm({ subject, onClose }: { subject?: Subject; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(subject?.name ?? "");
  const [icon, setIcon] = useState<IconKey>(subject?.icon ?? "oszlop");
  const [color, setColor] = useState<ColorKey>(subject?.color ?? "kek");
  const { busy, error, submit } = useSubmit(async () => {
    await send(subject ? `/api/subjects/${subject.id}` : "/api/subjects", subject ? "PATCH" : "POST", { name, icon, color });
    onClose();
    router.refresh();
  });
  return (
    <Modal title={subject ? "Tantárgy szerkesztése" : "Új tantárgy"} onClose={onClose}>
      <form onSubmit={submit} className="form" style={cover(color)}>
        <div className="subject-form-top">
          <Notebook name={name || "Tantárgy"} icon={icon} color={color} />
          <label className="field">
            Név
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Történelem" autoComplete="off" />
          </label>
        </div>
        <fieldset>
          <legend>Ikon</legend>
          <div className="picker">
            {(Object.keys(ICONS) as IconKey[]).map((k) => (
              <label key={k} className="pick pick-icon" title={ICONS[k]}>
                <input type="radio" name="icon" checked={icon === k} onChange={() => setIcon(k)} aria-label={ICONS[k]} />
                <SubjectIcon name={k} />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Szín</legend>
          <div className="picker">
            {(Object.keys(COLORS) as ColorKey[]).map((k) => (
              <label key={k} className="pick pick-color" style={cover(k)} title={COLORS[k].label}>
                <input type="radio" name="color" checked={color === k} onChange={() => setColor(k)} aria-label={COLORS[k].label} />
                <Icon name="check" />
              </label>
            ))}
          </div>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <button className="btn" disabled={busy}>{subject ? "Mentés" : "Tantárgy létrehozása"}</button>
      </form>
    </Modal>
  );
}

function ProjectForm({ subjectId, project, onClose }: { subjectId: string; project?: { id: string; name: string }; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(project?.name ?? "");
  const { busy, error, submit } = useSubmit(async () => {
    if (project) {
      await send(`/api/projects/${project.id}`, "PATCH", { name });
      onClose();
      router.refresh();
    } else {
      const { id } = await send("/api/projects", "POST", { name, subjectId });
      router.push(`/temakor/${id}`);
    }
  });
  return (
    <Modal title={project ? "Témakör átnevezése" : "Új témakör"} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label className="field">
          Név
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Pl. A francia forradalom" autoComplete="off" />
        </label>
        <ErrorText>{error}</ErrorText>
        <button className="btn" disabled={busy}>{project ? "Mentés" : "Témakör létrehozása"}</button>
      </form>
    </Modal>
  );
}

export function DeleteDialog({ title, text, url, onClose, onDone }: { title: string; text: string; url: string; onClose: () => void; onDone: () => void }) {
  const { busy, error, submit } = useSubmit(async () => {
    await send(url, "DELETE");
    onDone();
  });
  return (
    <Modal title={title} onClose={onClose}>
      <div className="form">
        <p>{text}</p>
        <ErrorText>{error}</ErrorText>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={() => submit()}>Törlés</button>
      </div>
    </Modal>
  );
}

export function NewSubject() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="notebook-new" onClick={() => setOpen(true)}>
        <Icon name="plus" />
        Új tantárgy
      </button>
      {open && <SubjectForm onClose={() => setOpen(false)} />}
    </>
  );
}

export function NewProject({ subjectId }: { subjectId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        <Icon name="plus" />
        Új témakör
      </button>
      {open && <ProjectForm subjectId={subjectId} onClose={() => setOpen(false)} />}
    </>
  );
}

function EditDelete({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <button type="button" className="icon-btn" aria-label="Szerkesztés" onClick={onEdit}><Icon name="edit" /></button>
      <button type="button" className="icon-btn" aria-label="Törlés" onClick={onDelete}><Icon name="trash" /></button>
    </>
  );
}

export function SubjectActions({ subject }: { subject: Subject }) {
  const router = useRouter();
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <EditDelete onEdit={() => setOpen("edit")} onDelete={() => setOpen("delete")} />
      {open === "edit" && <SubjectForm subject={subject} onClose={close} />}
      {open === "delete" && (
        <DeleteDialog
          title="Tantárgy törlése"
          text={`A(z) „${subject.name}” tantárgy az összes témakörével és feltöltött forrásával együtt végleg törlődik.`}
          url={`/api/subjects/${subject.id}`}
          onClose={close}
          onDone={() => { router.replace("/"); router.refresh(); }}
        />
      )}
    </>
  );
}

export function ProjectActions({ project }: { project: { id: string; name: string; subject_id: string } }) {
  const router = useRouter();
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <EditDelete onEdit={() => setOpen("edit")} onDelete={() => setOpen("delete")} />
      {open === "edit" && <ProjectForm subjectId={project.subject_id} project={project} onClose={close} />}
      {open === "delete" && (
        <DeleteDialog
          title="Témakör törlése"
          text={`A(z) „${project.name}” témakör a feltöltött forrásaival együtt végleg törlődik.`}
          url={`/api/projects/${project.id}`}
          onClose={close}
          onDone={() => { router.replace(`/tantargy/${project.subject_id}`); router.refresh(); }}
        />
      )}
    </>
  );
}
