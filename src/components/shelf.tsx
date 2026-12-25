"use client";

import { closestCenter, DndContext, type DragEndEvent, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Subject } from "@/lib/db";
import { NewSubject, send } from "./dialogs";
import { Icon } from "./icons";
import { Notebook } from "./notebook";

type Item = Subject & { project_count: number };

const book = (s: Item) => (
  <Notebook name={s.name} icon={s.icon} color={s.color} note={s.project_count ? `${s.project_count} témakör` : "Még üres"} />
);

function SortableBook({ subject }: { subject: Item }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: subject.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} data-dragging={isDragging}>
      <div className="sortable" {...attributes} {...listeners} aria-roledescription="áthelyezhető tantárgy">{book(subject)}</div>
    </li>
  );
}

/** Dragging is a separate mode, so on a phone it never competes with scrolling or opening. */
export function Shelf({ subjects }: { subjects: Item[] }) {
  const router = useRouter();
  const [sorting, setSorting] = useState(false);
  const [items, setItems] = useState(subjects);
  const [error, setError] = useState("");
  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const title = (id: string | number) => items.find((s) => s.id === id)?.name ?? "";
  const place = (id?: string | number) => items.findIndex((s) => s.id === id) + 1;

  async function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const next = arrayMove(items, place(active.id) - 1, place(over.id) - 1);
    setItems(next);
    setError("");
    try {
      await send("/api/subjects/order", "PUT", { ids: next.map((s) => s.id) });
      router.refresh();
    } catch (e) {
      setItems(items);
      setError((e as Error).message);
    }
  }

  return (
    <>
      <header className="page-head">
        <h1>Tantárgyak</h1>
        {subjects.length > 1 && (
          <button type="button" className={sorting ? "btn" : "btn btn-quiet"} onClick={() => { setItems(subjects); setError(""); setSorting(!sorting); }}>
            <Icon name={sorting ? "check" : "sort"} />
            {sorting ? "Kész" : "Átrendezés"}
          </button>
        )}
      </header>
      {sorting && <p className="muted hint">Húzd a tantárgyakat a helyükre. A sorrend azonnal mentődik.</p>}
      {error && <p className="error hint" role="alert">{error}</p>}
      {sorting ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{
            screenReaderInstructions: { draggable: "Szóközzel vedd fel a tantárgyat, a nyilakkal mozgasd, szóközzel tedd le, Escape-pel vond vissza." },
            announcements: {
              onDragStart: ({ active }) => `${title(active.id)} felvéve.`,
              onDragOver: ({ active, over }) => (over ? `${title(active.id)} a(z) ${place(over.id)}. helyen.` : undefined),
              onDragEnd: ({ active, over }) => `${title(active.id)} letéve${over ? ` a(z) ${place(over.id)}. helyre` : ""}.`,
              onDragCancel: ({ active }) => `${title(active.id)} áthelyezése visszavonva.`,
            },
          }}
        >
          <SortableContext items={items} strategy={rectSortingStrategy}>
            <ul className="shelf">{items.map((s) => <SortableBook key={s.id} subject={s} />)}</ul>
          </SortableContext>
        </DndContext>
      ) : (
        <ul className="shelf">
          {subjects.map((s) => <li key={s.id}><Link href={`/tantargy/${s.id}`}>{book(s)}</Link></li>)}
          <li><NewSubject /></li>
        </ul>
      )}
    </>
  );
}
