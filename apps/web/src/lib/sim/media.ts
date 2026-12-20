/**
 * Overview videos for the simulated brochures, keyed by share token. Paste a YouTube,
 * Vimeo, Google Drive or direct .mp4/.webm link; the reader's "Video overview" chip embeds it.
 */
const DEMO_VIDEO = "https://youtu.be/tbBu8-okHTc";

const VIDEO_BY_TOKEN: Record<string, string> = {
  northwind: DEMO_VIDEO,
  zenohosp: DEMO_VIDEO,
  "zenohosp-ceo": DEMO_VIDEO,
  "zenohosp-pm": DEMO_VIDEO,
  "zenohosp-dev": DEMO_VIDEO,
  "zenohosp-general": DEMO_VIDEO,
};

export function videoFor(shareToken?: string): string | undefined {
  const url = (shareToken && VIDEO_BY_TOKEN[shareToken]) || DEMO_VIDEO;
  return url || undefined;
}

export type VideoEmbed = { type: "iframe"; src: string } | { type: "file"; src: string };

/** Turns a share link into something embeddable. With `autoplay`, the player starts at once. */
export function toEmbed(url: string, autoplay = false): VideoEmbed | null {
  const embed = toEmbedSrc(url);
  if (!embed || !autoplay || embed.type === "file") return embed;
  if (!/youtube\.com\/embed|player\.vimeo\.com/.test(embed.src)) return embed;
  return { ...embed, src: `${embed.src}${embed.src.includes("?") ? "&" : "?"}autoplay=1` };
}

function toEmbedSrc(url: string): VideoEmbed | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be") return { type: "iframe", src: `https://www.youtube.com/embed/${u.pathname.slice(1)}?rel=0` };
  if (host.endsWith("youtube.com")) {
    const id = u.searchParams.get("v") ?? u.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
    if (id) return { type: "iframe", src: `https://www.youtube.com/embed/${id}?rel=0` };
  }
  if (host === "vimeo.com") {
    const id = u.pathname.split("/").filter(Boolean)[0];
    if (id && /^\d+$/.test(id)) return { type: "iframe", src: `https://player.vimeo.com/video/${id}` };
  }
  if (host === "drive.google.com") {
    const id = u.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ?? u.searchParams.get("id");
    if (id) return { type: "iframe", src: `https://drive.google.com/file/d/${id}/preview` };
  }
  if (/\.(mp4|webm|ogg|mov)$/i.test(u.pathname)) return { type: "file", src: url };
  if (u.protocol === "https:") return { type: "iframe", src: url };
  return null;
}
