"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import type * as React from "react";
import { BlockRenderer } from "./BlockRenderer";
import { BLOCK_TYPE_LABEL } from "./blocks";
import { RichTextEditor } from "./RichTextEditor";
import { useReducedMotion } from "@/lib/hooks";
import type { Block } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface BlockChromeState {
  selected: boolean;
  editable: boolean;
}

interface Props {
  blocks: Block[];
  selectedBlockId: string | null;
  onSelect: (block: Block | null) => void;
  onChange: (blocks: Block[]) => void;
  /** Whether a block can be edited inline. Defaults to `!block.locked`. */
  canEdit?: (block: Block) => boolean;
  /** Overlay per block (toolbar, lock state…). Replaces the default lock badge when it returns non-undefined. */
  renderChrome?: (block: Block, state: BlockChromeState) => React.ReactNode;
}

const defaultCanEdit = (b: Block) => !b.locked;

function headingClass(level: 1 | 2 | 3) {
  return level === 1
    ? "text-3xl md:text-4xl font-semibold tracking-tight"
    : level === 2
      ? "text-2xl font-semibold tracking-tight"
      : "text-lg font-semibold";
}

function SortableBlock({
  block,
  selected,
  editable,
  chrome,
  onSelect,
  onUpdate,
}: {
  block: Block;
  selected: boolean;
  editable: boolean;
  chrome?: React.ReactNode;
  onSelect: (b: Block) => void;
  onUpdate: (b: Block) => void;
}) {
  const reduced = useReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
  });

  let editor: React.ReactNode = undefined;
  if (editable && block.type === "heading") {
    editor = (
      <RichTextEditor
        singleLine
        ariaLabel="Edit heading"
        value={block.content.text}
        className={headingClass(block.content.level)}
        onChange={(text) => onUpdate({ ...block, content: { ...block.content, text } })}
      />
    );
  } else if (editable && block.type === "text") {
    editor = (
      <RichTextEditor
        ariaLabel="Edit paragraph"
        value={block.content.html}
        className="prose-block text-base leading-7"
        onChange={(html) => onUpdate({ ...block, content: { ...block.content, html } })}
      />
    );
  }

  return (
    <BlockRenderer
      ref={setNodeRef}
      block={block}
      mode="edit"
      selected={selected}
      onSelect={() => onSelect(block)}
      contentOverride={editor}
      chrome={chrome}
      style={{ transform: CSS.Transform.toString(transform), transition: reduced ? undefined : transition }}
      className={cn("bg-background", isDragging && "z-20 opacity-80 shadow-lg")}
      leading={
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="mt-1 cursor-grab rounded p-0.5 text-muted-foreground opacity-40 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/block:opacity-100 active:cursor-grabbing"
          aria-label={`Reorder ${BLOCK_TYPE_LABEL[block.type].toLowerCase()} block`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" aria-hidden />
        </button>
      }
    />
  );
}

/** Edit-mode block list: sortable via dnd-kit, inline TipTap editing for unlocked text/heading blocks. */
export function EditableBlockList({
  blocks,
  selectedBlockId,
  onSelect,
  onChange,
  canEdit = defaultCanEdit,
  renderChrome,
}: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = blocks.findIndex((b) => b.id === active.id);
    const to = blocks.findIndex((b) => b.id === over.id);
    if (from < 0 || to < 0) return;
    onChange(arrayMove(blocks, from, to));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-6">
          {blocks.map((b) => (
            <SortableBlock
              key={b.id}
              block={b}
              selected={selectedBlockId === b.id}
              editable={canEdit(b)}
              chrome={renderChrome?.(b, { selected: selectedBlockId === b.id, editable: canEdit(b) })}
              onSelect={onSelect}
              onUpdate={(nb) => onChange(blocks.map((x) => (x.id === nb.id ? nb : x)))}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
