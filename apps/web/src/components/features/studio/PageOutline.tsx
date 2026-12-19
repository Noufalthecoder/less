"use client";

import { closestCenter, DndContext, type DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertTriangle, Copy, GripVertical, Lock, Plus, Trash2 } from "lucide-react";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { isUnsupported } from "./EvidencePanel";
import { Btn, SectionLabel } from "./ui";

interface RowProps {
  page: Page;
  index: number;
  active: boolean;
  inPath: boolean | null;
  dragDisabled: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function OutlineRow({ page, index, active, inPath, dragDisabled, canDelete, onSelect, onDuplicate, onDelete }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: page.id,
    disabled: dragDisabled,
  });
  const unsupported = page.blocks.filter(isUnsupported).length;
  const locked = page.blocks.filter((b) => b.locked).length;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group relative flex items-stretch rounded-md transition-colors",
        active ? "bg-white shadow-[0_1px_2px_rgba(30,25,20,0.06)] ring-1 ring-inset ring-[#ead9b6]" : "hover:bg-white/70",
        isDragging && "z-10 shadow-lg",
        inPath === false && "opacity-55",
      )}
    >
      {active && <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-lx-accent-ink" aria-hidden />}
      <button
        ref={setActivatorNodeRef}
        type="button"
        disabled={dragDisabled}
        aria-label={`Reorder page ${page.title}`}
        className="flex w-5 shrink-0 cursor-grab items-center justify-center text-lx-muted/60 hover:text-lx-ink disabled:cursor-default disabled:opacity-0 active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-3.5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onSelect}
        aria-current={active ? "page" : undefined}
        className="flex min-w-0 flex-1 items-start gap-2 py-2 pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/30"
      >
        <span className="mt-px w-5 shrink-0 text-right font-mono text-[11px] tabular-nums text-lx-muted">{index + 1}</span>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-[13px] leading-5", active ? "font-semibold text-lx-ink" : "text-lx-ink/85")}>{page.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-lx-muted">
            <span>{page.blocks.length} blocks</span>
            {locked > 0 && (
              <span className="inline-flex items-center gap-0.5" title={`${locked} locked`}>
                <Lock className="size-2.5" aria-hidden />
                {locked}
              </span>
            )}
            {unsupported > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[#9c2a12]" title={`${unsupported} unsupported`}>
                <AlertTriangle className="size-2.5" aria-hidden />
                {unsupported} unsupported
              </span>
            )}
          </span>
        </span>
      </button>
      <span className="flex items-center gap-0.5 pr-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <button type="button" onClick={onDuplicate} className="rounded p-1 text-lx-muted hover:bg-lx-cream hover:text-lx-ink" aria-label={`Duplicate ${page.title}`} title="Duplicate">
          <Copy className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={!canDelete}
          className="rounded p-1 text-lx-muted hover:bg-[#fff1ee] hover:text-[#9c2a12] disabled:opacity-30"
          aria-label={`Delete ${page.title}`}
          title={canDelete ? "Delete" : "Pages with locked blocks can't be deleted"}
        >
          <Trash2 className="size-3.5" aria-hidden />
        </button>
      </span>
    </li>
  );
}

export function PageOutline({
  pages,
  activePageId,
  previewRole,
  onSelect,
  onReorder,
  onAdd,
  onDuplicate,
  onDelete,
}: {
  pages: Page[];
  activePageId: string | null;
  /** Stakeholder preview: pages tagged for this role come first; drag is disabled. */
  previewRole: string | null;
  onSelect: (id: string) => void;
  onReorder: (pages: Page[]) => void;
  onAdd: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ordered = previewRole ? [...pages.filter((p) => p.role_tags.includes(previewRole)), ...pages.filter((p) => !p.role_tags.includes(previewRole))] : pages;

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = pages.findIndex((p) => p.id === active.id);
    const to = pages.findIndex((p) => p.id === over.id);
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(pages, from, to).map((p, i) => ({ ...p, order: i + 1 })));
  };

  return (
    <nav aria-label="Pages" className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 pb-2 pt-3">
        <SectionLabel>Pages · {pages.length}</SectionLabel>
        <Btn size="sm" variant="ghost" onClick={onAdd} aria-label="Add page">
          <Plus aria-hidden /> Add
        </Btn>
      </div>
      {previewRole && (
        <p className="mx-3 mb-2 rounded-md bg-lx-cream/70 px-2 py-1.5 text-[11.5px] leading-4 text-lx-ink/80">
          {previewRole} path first. Reordering is paused while previewing.
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ordered.map((p) => p.id)} strategy={verticalListSortingStrategy}>
            <ol className="space-y-0.5">
              {ordered.map((p, i) => (
                <OutlineRow
                  key={p.id}
                  page={p}
                  index={i}
                  active={p.id === activePageId}
                  inPath={previewRole ? p.role_tags.includes(previewRole) : null}
                  dragDisabled={!!previewRole}
                  canDelete={pages.length > 1 && !p.blocks.some((b) => b.locked)}
                  onSelect={() => onSelect(p.id)}
                  onDuplicate={() => onDuplicate(p.id)}
                  onDelete={() => onDelete(p.id)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      </div>
    </nav>
  );
}
