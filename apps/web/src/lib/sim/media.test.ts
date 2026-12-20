import { describe, expect, it } from "vitest";

import { toEmbed, videoFor } from "./media";

describe("video overview", () => {
  it("embeds the demo video for every brochure", () => {
    expect(videoFor("zenohosp-ceo")).toBe("https://youtu.be/tbBu8-okHTc");
    expect(videoFor()).toBe("https://youtu.be/tbBu8-okHTc");
  });

  it("turns a youtu.be share link into a player that starts on click", () => {
    expect(toEmbed("https://youtu.be/tbBu8-okHTc?si=phc7tqrF7CBM6p4w")).toEqual({ type: "iframe", src: "https://www.youtube.com/embed/tbBu8-okHTc?rel=0" });
    expect(toEmbed("https://youtu.be/tbBu8-okHTc?si=x", true)).toEqual({ type: "iframe", src: "https://www.youtube.com/embed/tbBu8-okHTc?rel=0&autoplay=1" });
    expect(toEmbed("https://example.com/v.mp4", true)).toEqual({ type: "file", src: "https://example.com/v.mp4" });
  });
});
