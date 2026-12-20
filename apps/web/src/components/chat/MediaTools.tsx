"use client";

/**
 * Audio overview (the page narrated in the browser) and Video overview (an embedded
 * walkthrough) cards for the reader chat.
 */
import { AudioLines, Pause, Play, RotateCcw, Video } from "lucide-react";
import * as React from "react";
import { toEmbed } from "@/lib/sim/media";
import type { Block, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

const strip = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const end = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

function blockLines(b: Block): string[] {
  switch (b.type) {
    case "heading":
      return [end(b.content.text)];
    case "text":
      return strip(b.content.html).split(/(?<=[.!?])\s+/).filter(Boolean);
    case "list":
      return b.content.items.map((i, n) => end(b.content.ordered ? `${n + 1}. ${i}` : i));
    case "metric":
      return [end(`${b.content.label}: ${b.content.value}${b.content.unit ? ` ${b.content.unit}` : ""}${b.content.note ? `, ${b.content.note}` : ""}`)];
    case "callout":
      return [end(b.content.title), end(b.content.body)];
    case "table":
      return b.content.caption ? [end(b.content.caption)] : [];
    case "chart":
      return [end(`${b.content.title}: ${b.content.data.map((d) => `${d.label}, ${d.value}${b.content.unit && b.content.unit !== "%" ? "" : b.content.unit ?? ""}`).join("; ")}`)];
    default:
      return [];
  }
}

/** The script read out for a page: title, then each block in order. */
export function narration(page: Page): string[] {
  return [end(`Page: ${page.title}`), ...page.blocks.flatMap(blockLines)].map((l) => l.replace(/₹/g, "rupees ")).filter((l) => l.length > 1);
}

const Shell = ({ icon, tone, title, sub, children }: { icon: React.ReactNode; tone: string; title: string; sub: string; children: React.ReactNode }) => (
  <div className="rounded-xl border border-lx-line bg-white p-3 text-sm shadow-sm">
    <div className="mb-2.5 flex items-center gap-2">
      <span className={cn("grid size-7 place-content-center rounded-lg", tone)}>{icon}</span>
      <div className="min-w-0">
        <p className="font-semibold leading-tight text-lx-ink">{title}</p>
        <p className="truncate text-[11px] text-lx-muted">{sub}</p>
      </div>
    </div>
    {children}
  </div>
);

// ------------------------------------------------------------------ audio

const SPEEDS = [1, 1.25, 1.5] as const;

export function AudioOverviewCard({ page }: { page: Page }) {
  const lines = React.useMemo(() => narration(page), [page]);
  const [idx, setIdx] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<(typeof SPEEDS)[number]>(1);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const run = React.useRef(0);

  const stop = React.useCallback(() => {
    run.current++;
    if (supported) window.speechSynthesis.cancel();
    setPlaying(false);
  }, [supported]);

  React.useEffect(() => stop, [stop]);

  const playFrom = (start: number, rate = speed) => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    const token = ++run.current;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang === "en-IN") ?? voices.find((v) => v.lang.startsWith("en"));
    const say = (i: number) => {
      if (token !== run.current) return;
      if (i >= lines.length) {
        setPlaying(false);
        setIdx(0);
        return;
      }
      setIdx(i);
      const u = new SpeechSynthesisUtterance(lines[i]);
      u.rate = rate;
      if (voice) u.voice = voice;
      u.onend = () => say(i + 1);
      u.onerror = () => token === run.current && setPlaying(false);
      window.speechSynthesis.speak(u);
    };
    setPlaying(true);
    say(start);
  };

  const pct = lines.length ? Math.round(((idx + (playing ? 1 : 0)) / lines.length) * 100) : 0;
  const mins = Math.max(1, Math.round(lines.join(" ").split(/\s+/).length / 150 / speed));

  return (
    <Shell
      icon={<AudioLines className="size-4" aria-hidden />}
      tone="bg-sky-50 text-sky-600"
      title="Audio overview"
      sub={`${page.title} · about ${mins} min`}
    >
      {!supported ? (
        <p className="text-xs text-lx-muted">This browser can’t read pages aloud.</p>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (playing ? stop() : playFrom(idx))}
              aria-label={playing ? "Pause audio overview" : "Play audio overview"}
              className="grid size-9 shrink-0 place-content-center rounded-full bg-lx-ink text-white hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
            >
              {playing ? <Pause className="size-4" /> : <Play className="ml-0.5 size-4" />}
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex h-6 items-end gap-[3px]" aria-hidden>
                {Array.from({ length: 28 }, (_, i) => (
                  <span
                    key={i}
                    className={cn("w-full rounded-full transition-colors", i / 28 < pct / 100 ? "bg-sky-500" : "bg-lx-line", playing && "animate-pulse")}
                    style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 7) * 90}ms` }}
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;
                setSpeed(next);
                if (playing) playFrom(idx, next);
              }}
              className="rounded-md border border-lx-line px-1.5 py-0.5 font-mono text-[11px] text-lx-ink hover:border-lx-accent"
              aria-label="Playback speed"
            >
              {speed}×
            </button>
            <button
              type="button"
              onClick={() => (playing ? playFrom(0) : (stop(), setIdx(0)))}
              aria-label="Restart"
              className="rounded-md p-1 text-lx-muted hover:text-lx-ink"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
          <p className="mt-2 line-clamp-2 min-h-[2.5em] text-xs leading-5 text-lx-muted" aria-live="polite">
            {playing ? lines[idx] : idx > 0 ? `Paused · ${idx} of ${lines.length}` : "Press play to hear this page read aloud."}
          </p>
        </>
      )}
    </Shell>
  );
}

// ------------------------------------------------------------------ video

export function VideoOverviewCard({ url, title }: { url?: string; title: string }) {
  // The card appears when the reader clicks "Video overview", so the video starts playing straight away.
  const embed = url ? toEmbed(url, true) : null;
  return (
    <Shell icon={<Video className="size-4" aria-hidden />} tone="bg-emerald-50 text-emerald-600" title="Video overview" sub={title}>
      {embed ? (
        <div className="aspect-video overflow-hidden rounded-lg bg-black">
          {embed.type === "file" ? (
            <video src={embed.src} controls autoPlay playsInline className="size-full" />
          ) : (
            <iframe
              src={embed.src}
              title={`Video overview: ${title}`}
              className="size-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-lx-line px-3 py-4 text-center text-xs text-lx-muted">
          No video overview has been added for this brochure yet.
        </p>
      )}
    </Shell>
  );
}
