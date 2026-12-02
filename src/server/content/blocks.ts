/**
 * The single documents: content that exists once and is edited as a whole.
 * Each has a schema here; the admin API validates against it before saving, and
 * the public data layer falls back to the built-in value when nothing is saved.
 *
 * Some lists have a fixed length because the page design gives each item its own
 * animated scene or photograph (the four approach steps, the three vision stages).
 */
import { z } from "zod";
import { approach, mindfulNotes, reasons, therapist, values, visionStages } from "@/content/center";
import { defaultAbout } from "@/content/defaults";
import { imageSchema, required, stringList, text } from "../resources";

const paragraph = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

const therapistSchema = z.object({
  name: z.union([z.string().trim().max(80), z.null()]).transform((value) => (value ? value : null)),
  role: required(120, "Enter the role."),
  intro: paragraph(800),
  bio: stringList(12, 1500),
  portrait: imageSchema,
  qualifications: z
    .array(z.object({ title: required(160), detail: text(200), placeholder: z.boolean().default(false) }))
    .max(20, "At most 20 qualifications."),
  achievements: stringList(20, 200),
  recognition: z
    .array(
      z.object({
        title: required(200),
        label: required(40),
        icon: z.enum(["microphone", "trophy", "television", "book", "board"]),
        image: imageSchema.unwrap(),
        focus: z.string().trim().max(20).optional(),
      }),
    )
    .max(8),
});

const aboutSchema = z.object({
  hero: z.object({ eyebrow: required(60), lead: required(40), lede: paragraph(500) }),
  practice: z.object({ heading: required(120), intro: paragraph(500) }),
  philosophy: z.object({
    heading: required(120),
    principles: z.array(z.object({ title: required(80), body: paragraph(400) })).min(1).max(6, "At most six principles."),
  }),
  values: z.object({ eyebrow: required(60), lede: paragraph(300) }),
});

const valuesSchema = z.array(z.object({ title: required(40), description: paragraph(200) })).min(1).max(8);

const reasonsSchema = z
  .array(z.object({ title: required(120), description: paragraph(240), icon: z.enum(["shield", "lock", "flask", "medal", "sliders", "lotus", "people"]) }))
  .min(1)
  .max(10);

const approachSchema = z.array(z.object({ index: z.string().trim().max(4), title: required(60), description: paragraph(240) })).length(4, "The approach has four steps.");

const visionSchema = z
  .array(z.object({ phrase: required(160), emphasis: z.array(z.string().trim().max(40)).max(4).optional(), label: required(40), ring: required(60), caption: paragraph(240) }))
  .length(3, "The vision is told in three parts.");

const notesSchema = z.array(z.object({ title: required(60), body: paragraph(400) })).min(1).max(4);

export const BLOCKS = {
  therapist: { schema: therapistSchema, fallback: therapist, label: "therapist profile" },
  about: { schema: aboutSchema, fallback: defaultAbout, label: "About page text" },
  values: { schema: valuesSchema, fallback: values, label: "values" },
  reasons: { schema: reasonsSchema, fallback: reasons, label: "reasons to choose the center" },
  approach: { schema: approachSchema, fallback: approach, label: "approach steps" },
  vision: { schema: visionSchema, fallback: visionStages, label: "vision" },
  mindful_notes: { schema: notesSchema, fallback: mindfulNotes, label: "mindful notes" },
} as const;

export type BlockKey = keyof typeof BLOCKS;

export function isBlockKey(key: string): key is BlockKey {
  return key in BLOCKS;
}
