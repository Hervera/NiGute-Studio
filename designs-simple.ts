// Minimal, Midnight Bold and Discovery.
import { makeDesign, scheme } from "./design-kit.ts";
import { platformIds } from "./platforms.ts";
import { noContent } from "./post.ts";
import type { KindInfo, TemplateInfo } from "./templates.ts";

const white = scheme("white", "White", ["#FFFFFF", "#171717", "#007A78", "#DFFF32", "#5F6B69"]),
  cream = scheme("cream", "Cream", ["#FCF3E6", "#24211E", "#007A78", "#DFFF32", "#6B625A"]),
  teal = scheme("teal", "Deep teal", ["#004C49", "#FFFFFF", "#DFFF32", "#DFFF32", "#BFE0DC"]),
  black = scheme("black", "Black", ["#101312", "#FFFFFF", "#DFFF32", "#DFFF32", "#A9B5B2"]),
  lime = scheme("lime", "Lime", ["#EBFF9A", "#004C49", "#24211E", "#FFFFFF", "#004C49"]);

export const minimalKind: KindInfo = {
  flow: ["byline", "title", "body", "closing", "handle"],
  fields: { title: "Headline (optional)", body: "Body", closing: "Closing line (optional)" },
  schemes: [white, cream, teal],
};
export const boldKind: KindInfo = {
  flow: ["title", "body", "closing", "handle"],
  fields: { title: "Opening line (optional)", body: "Message", closing: "Small closing line (optional)" },
  schemes: [black, teal, lime],
  words: [5, 30],
};
export const discoveryKind: KindInfo = {
  flow: ["icon", "category", "title", "body", "closing", "note", "handle"],
  fields: {
    category: "Category label",
    title: "Fact or statement",
    body: "Explanation (optional)",
    closing: "Closing line (optional)",
    source: "Source (optional)",
  },
  schemes: [lime, white, teal],
};

export const simpleTemplates: TemplateInfo[] = [
  {
    id: "minimal",
    name: "Minimal",
    description: "Plain, quiet text with generous space. For a single honest thought.",
    categories: ["Minimal", "Inspirational"],
    formats: platformIds,
    design: makeDesign(white, {
      kind: "minimal",
      padX: 112,
      padY: 96,
      paragraphGap: 40,
      all: { font: "Inter" },
      styles: {
        title: { size: 58, weight: 700, lineHeight: 1.3, letterSpacing: -1, after: 30 },
        body: { size: 56, weight: 400, lineHeight: 1.42, letterSpacing: -0.8 },
        closing: { size: 44, weight: 500, lineHeight: 1.4, before: 48 },
        handle: { size: 30, weight: 400, before: 68 },
        author: { size: 38, weight: 600 },
      },
      emphasisStyle: { font: "Inter", size: 56, weight: 600, italic: false, letterSpacing: -0.8 },
    }),
    example: {
      ...noContent,
      body: "Sometimes the best way to move forward is to stop expecting an apology you may never receive.",
    },
  },
  {
    id: "midnight-bold",
    name: "Midnight Bold",
    description: "Large, heavy type on near-black. For short, confident messages.",
    categories: ["Inspirational"],
    formats: platformIds,
    design: makeDesign(black, {
      kind: "bold",
      padX: 76,
      padY: 96,
      footer: true,
      paragraphGap: 44,
      all: { font: "Inter", align: "center" },
      styles: {
        title: { size: 60, weight: 700, lineHeight: 1.15, letterSpacing: -1.5, after: 40 },
        body: { size: 108, weight: 800, lineHeight: 1.1, letterSpacing: -4 },
        closing: { size: 42, weight: 500, lineHeight: 1.35, before: 56 },
        handle: { size: 32, weight: 500 },
      },
      emphasisStyle: { font: "Inter", size: 146, weight: 800, italic: false, letterSpacing: -6 },
    }),
    example: {
      ...noContent,
      body: "Your future\ndepends on what\n*you do today.*",
    },
  },
  {
    id: "discovery",
    name: "Discovery",
    description: "Fresh lime with a category label and one memorable fact.",
    categories: ["Educational"],
    formats: platformIds,
    design: makeDesign(lime, {
      kind: "discovery",
      padX: 88,
      padY: 88,
      footer: true,
      paragraphGap: 32,
      decor: { pill: true, icon: "bulb" },
      all: { font: "DM Sans" },
      styles: {
        category: { size: 32, weight: 700, letterSpacing: 2.4, lineHeight: 1.3, uppercase: true, after: 44 },
        title: { size: 92, weight: 700, lineHeight: 1.12, letterSpacing: -2.6, after: 44 },
        body: { size: 46, weight: 500, lineHeight: 1.38, letterSpacing: -0.4 },
        closing: { size: 44, weight: 700, before: 40 },
        note: { size: 26, weight: 400, before: 36 },
        handle: { size: 32, weight: 600 },
      },
      emphasisStyle: { font: "DM Sans", size: 46, weight: 700, italic: false, letterSpacing: -1.3 },
    }),
    example: {
      ...noContent,
      category: "DID YOU KNOW?",
      title: "Reading 10 pages a day adds up to *3,650 pages* a year.",
      body: "That’s approximately 12 books of 300 pages each.",
    },
  },
];
