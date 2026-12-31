// Notebook, Editorial and Numbers.
import { makeDesign, scheme } from "./design-kit.ts";
import { platformIds } from "./platforms.ts";
import { noContent } from "./post.ts";
import type { KindInfo, TemplateInfo } from "./templates.ts";

const navy = scheme("navy", "Navy ink", ["#FBF6EA", "#22304A", "#007A78", "#DFFF32", "#5A6476"]),
  charcoal = scheme("charcoal", "Charcoal ink", ["#FBF6EA", "#24211E", "#007A78", "#DFFF32", "#6B625A"]),
  rust = scheme("rust", "Rust", ["#F1E8DA", "#26231F", "#8A4933", "#EBD9A8", "#6E6459"]),
  green = scheme("green", "NiGute teal", ["#F1E8DA", "#26231F", "#006D68", "#DFFF32", "#6E6459"]),
  white = scheme("white", "White", ["#FFFFFF", "#24211E", "#007A78", "#DFFF32", "#5F6B69"]),
  cream = scheme("cream", "Cream", ["#FCF3E6", "#24211E", "#007A78", "#DFFF32", "#6B625A"]),
  teal = scheme("teal", "Deep teal", ["#004C49", "#FFFFFF", "#DFFF32", "#DFFF32", "#BFE0DC"]);

export const notebookKind: KindInfo = {
  flow: ["date", "title", "body", "items", "closing", "handle"],
  fields: {
    title: "Heading",
    date: "Date (optional)",
    body: "Text (optional)",
    items: "List",
    closing: "Closing line (optional)",
    pageNumber: "Page number (optional)",
  },
  schemes: [navy, charcoal],
};
export const editorialKind: KindInfo = {
  flow: ["category", "quote", "title", "body", "author", "separator", "closing", "note", "handle"],
  fields: {
    category: "Category label (optional)",
    title: "Headline (optional)",
    body: "Story or quotation",
    author: "Attribution (optional, only if you know the author)",
    closing: "Closing statement (optional)",
    source: "Source (optional)",
  },
  schemes: [rust, green],
};
export const numbersKind: KindInfo = {
  flow: ["category", "title", "stats", "body", "closing", "note", "handle"],
  fields: {
    category: "Category label (optional)",
    title: "Heading (optional)",
    statistics: "Statistics",
    body: "Supporting text (optional)",
    closing: "Closing line (optional)",
    source: "Source (optional)",
  },
  schemes: [white, cream, teal],
};

export const richTemplates: TemplateInfo[] = [
  {
    id: "notebook",
    name: "Notebook",
    description: "A handwritten page with ruled lines, for checklists and short lists.",
    categories: ["Lists", "Educational"],
    formats: platformIds,
    design: makeDesign(navy, {
      kind: "notebook",
      padX: 138,
      padY: 84,
      footer: true,
      paragraphGap: 40,
      texture: { on: true, intensity: 34 },
      page: { rules: true, spacing: 88, color: "#7FA3B5", opacity: 48, margin: true },
      all: { font: "Caveat", weight: 400 },
      styles: {
        title: { size: 96, weight: 700, lineHeight: 1.1, after: 88 },
        body: { size: 78, lineHeight: 1.25, after: 88 },
        items: { size: 78, lineHeight: 1.25 },
        closing: { size: 80, weight: 700, lineHeight: 1.25, before: 88 },
        note: { size: 50 },
        handle: { font: "DM Sans", size: 30, weight: 500 },
      },
      emphasisStyle: { font: "Caveat", size: 78, weight: 700, italic: false },
    }),
    example: {
      ...noContent,
      title: "Things to do __before bed__",
      items: [
        "Prepare tomorrow’s priorities.",
        "Put your phone away.",
        "Write down one thing you’re grateful for.",
        "Make time to rest.",
      ].map((text) => ({ text, done: true })),
    },
  },
  {
    id: "editorial",
    name: "Editorial",
    description: "Magazine typography for reflections, short stories and quotations.",
    categories: ["Inspirational"],
    formats: platformIds,
    design: makeDesign(rust, {
      kind: "editorial",
      padX: 116,
      padY: 96,
      footer: true,
      paragraphGap: 52,
      texture: { on: true, intensity: 26 },
      decor: { quote: true, separator: true },
      all: { font: "EB Garamond" },
      styles: {
        category: { font: "DM Sans", size: 26, weight: 600, letterSpacing: 4.5, uppercase: true, after: 52 },
        title: { font: "Playfair Display", size: 78, weight: 700, lineHeight: 1.16, letterSpacing: -1, after: 48 },
        body: { size: 76, weight: 500, lineHeight: 1.3, letterSpacing: -0.6 },
        author: { font: "DM Sans", size: 32, weight: 500, before: 44 },
        closing: { font: "Source Serif 4", size: 46, weight: 600, italic: true, lineHeight: 1.36, before: 30 },
        note: { font: "DM Sans", size: 24, before: 36 },
        handle: { size: 28, font: "DM Sans", weight: 400 },
      },
      emphasisStyle: { font: "Source Serif 4", size: 69, weight: 600, italic: true, letterSpacing: -1.5 },
    }),
    example: {
      ...noContent,
      body: "One of the most underrated forms of success is having a life you don’t constantly need *a vacation from.*",
    },
  },
  {
    id: "numbers",
    name: "Numbers",
    description: "One to four statistics where the figures do the talking.",
    categories: ["Statistics", "Educational"],
    formats: platformIds,
    design: makeDesign(white, {
      kind: "numbers",
      padX: 96,
      padY: 92,
      footer: true,
      paragraphGap: 60,
      stats: { layout: "stack", dividers: true },
      all: { font: "Inter" },
      styles: {
        category: { size: 28, weight: 700, letterSpacing: 2.4, uppercase: true, after: 36 },
        title: { size: 60, weight: 700, lineHeight: 1.18, letterSpacing: -1.5, after: 52 },
        value: { size: 168, weight: 800, lineHeight: 1.02, letterSpacing: -6 },
        label: { size: 42, weight: 500, lineHeight: 1.3, letterSpacing: -0.4, before: 12 },
        detail: { size: 32, weight: 400, lineHeight: 1.4, before: 8 },
        body: { size: 42, weight: 400, lineHeight: 1.42, before: 48 },
        closing: { size: 50, weight: 700, lineHeight: 1.3, letterSpacing: -1, before: 64 },
        note: { size: 24, before: 32 },
        handle: { size: 30, weight: 500 },
      },
      emphasisStyle: { font: "Inter", size: 42, weight: 700, italic: false },
    }),
    example: {
      ...noContent,
      statistics: [
        ["5", "Every day"],
        ["35", "Every week"],
        ["1,825", "Every year"],
      ].map(([value, label]) => ({ prefix: "$", value, suffix: "", label, detail: "" })),
      closing: "Small amounts add up.",
    },
  },
];
