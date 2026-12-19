/** Voice agent helpers: stakeholder -> voice style, and text cleanup before speech. */

export type VoiceStyle = "professional" | "conversational" | "technical";

/** CEO = professional, PM = conversational, developer = technical. Others map to the closest of the three. */
export function voiceStyleForRole(role: string | null | undefined, otherText?: string): VoiceStyle {
  switch (role) {
    case "ceo":
    case "cfo":
    case "procurement":
      return "professional";
    case "pm":
    case "ops":
      return "conversational";
    case "cto":
      return "technical";
    case "other":
      return /dev|engineer|program|software|tech|architect/i.test(otherText ?? "") ? "technical" : "professional";
    default:
      return "professional";
  }
}

/** The voice API supports these languages; anything else falls back to English. */
export function voiceLanguage(language: string): "en" | "ml" | "ta" | "hi" {
  return language === "ml" || language === "ta" || language === "hi" ? language : "en";
}

/** Strip markdown / list syntax so the TTS doesn't read symbols aloud, and cap the length (API max 2000). */
export function toSpeakable(text: string): string {
  const clean = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_#>~]+/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= 1900) return clean;
  const cut = clean.slice(0, 1900);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return end > 500 ? cut.slice(0, end + 1) : cut;
}
