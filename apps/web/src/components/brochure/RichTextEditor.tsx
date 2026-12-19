"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface RichTextEditorProps {
  /** HTML for paragraph blocks, plain text for single-line (heading) blocks. */
  value: string;
  singleLine?: boolean;
  className?: string;
  ariaLabel: string;
  onChange: (value: string) => void;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** TipTap (core + StarterKit) inline editor. */
export function RichTextEditor({ value, singleLine, className, ariaLabel, onChange }: RichTextEditorProps) {
  const onChangeRef = React.useRef(onChange);
  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure(
        singleLine
          ? { heading: false, bulletList: false, orderedList: false, blockquote: false, codeBlock: false, horizontalRule: false }
          : { heading: false, codeBlock: false },
      ),
    ],
    content: singleLine ? `<p>${escapeHtml(value)}</p>` : value,
    editorProps: {
      attributes: {
        "aria-label": ariaLabel,
        role: "textbox",
        "aria-multiline": singleLine ? "false" : "true",
        class: cn("min-h-[1.5em] rounded-sm focus-visible:ring-2 focus-visible:ring-ring/50", className),
      },
      handleKeyDown: (_view, event) => singleLine && event.key === "Enter",
    },
    onUpdate: ({ editor: ed }) => {
      onChangeRef.current(singleLine ? ed.getText() : ed.getHTML());
    },
  });

  // Keep the editor in sync with external changes (undo/redo, AI rewrite applied, properties panel).
  React.useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const current = singleLine ? editor.getText() : editor.getHTML();
    if (current === value) return;
    editor.commands.setContent(singleLine ? `<p>${escapeHtml(value)}</p>` : value, { emitUpdate: false });
  }, [editor, value, singleLine]);

  return <EditorContent editor={editor} />;
}
