import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

import { Collective } from "../sections/Collective";
import { Experience } from "../sections/Experience";
import { FurrowShowcase } from "../sections/FurrowShowcase";
import { Personalize } from "../sections/Personalize";
import { StudioShowcase } from "../sections/StudioShowcase";
import { Understand } from "../sections/Understand";
import { stubIntersectionObserver } from "./sections-setup";

beforeAll(stubIntersectionObserver);

const cases = [
  ["understand", Understand, "Your documents hold more than words."],
  ["personalize", Personalize, "One document. Different perspectives."],
  ["studio", StudioShowcase, "From static pages to living experiences."],
  ["furrow", FurrowShowcase, "Find friction before your audience does."],
  ["experience", Experience, "Give every reader a clearer path."],
  ["collective", Collective, "Different perspectives. One shared understanding."],
] as const;

describe("story sections", () => {
  it.each(cases)("#%s renders its h2 and is labelled by it", (id, Section, title) => {
    const { container } = render(<Section />);
    expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    const section = container.querySelector(`section#${id}`);
    expect(section).not.toBeNull();
    expect(screen.getByRole("region", { name: title })).toBe(section);
  });
});
