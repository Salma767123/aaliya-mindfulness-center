"use client";

/**
 * The About page and Home page editors. Each page's managed content is a few
 * single documents ("blocks") on the server; a screen here loads the ones it
 * needs, lets them be edited together, and saves the ones that changed.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AboutContent, ApproachStep, MindfulNote, Qualification, Reason, Therapist, Value, VisionStage } from "@/types/content";
import { cn } from "@/lib/utils";
import { api, ApiError, messageOf } from "./api";
import { ImageField } from "./media";
import { ActionBar, Badge, Button, CardSection, Field, IconButton, Input, Loading, Notice, PageHeader, Select, Switch, Textarea, useFeedback } from "./ui";

/* ------------------------------------------------------------------ loading and saving blocks */

type Blocks = Record<string, unknown>;

function useBlocks<T extends Blocks>(keys: Array<keyof T & string>) {
  const feedback = useFeedback();
  const [values, setValues] = useState<T | null>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const list = keys.join(",");

  useEffect(() => {
    let active = true;
    Promise.all(list.split(",").map((key) => api.get<unknown>(`/api/admin/blocks/${key}`).then((result) => [key, result.data] as const)))
      .then((entries) => {
        if (!active) return;
        setValues(Object.fromEntries(entries) as T);
        setSaved(Object.fromEntries(entries.map(([key, value]) => [key, JSON.stringify(value)])));
      })
      .catch((failure) => active && setLoadError(messageOf(failure)));
    return () => {
      active = false;
    };
  }, [list]);

  const changed = useMemo(() => (values ? Object.keys(values).filter((key) => JSON.stringify(values[key]) !== saved[key]) : []), [values, saved]);

  useEffect(() => {
    if (!changed.length) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed.length]);

  const set = useCallback(<K extends keyof T>(key: K, value: T[K]) => setValues((current) => (current ? { ...current, [key]: value } : current)), []);

  async function save() {
    if (!values) return;
    setSaving(true);
    setErrors({});
    const failed: Record<string, string> = {};
    let done = 0;
    for (const key of changed) {
      try {
        const result = await api.put<unknown>(`/api/admin/blocks/${key}`, values[key]);
        setValues((current) => (current ? { ...current, [key]: result.data } : current));
        setSaved((current) => ({ ...current, [key]: JSON.stringify(result.data) }));
        done++;
      } catch (failure) {
        // field paths come back as "principles.0.title"; keep them under the block's name
        if (failure instanceof ApiError) for (const [path, message] of Object.entries(failure.fields)) failed[`${key}.${path}`] = message;
        failed[key] = messageOf(failure);
      }
    }
    setSaving(false);
    setErrors(failed);
    if (Object.keys(failed).length) feedback.error("Some changes could not be saved. Please check the highlighted fields.");
    else if (done) feedback.success("Saved. The website is up to date.");
  }

  return { values, set, errors, loadError, saving, save, dirty: changed.length > 0 };
}

/* ------------------------------------------------------------------ small editors */

const HEADING_HINT = "Start a new line where the heading should break. Put *asterisks* around the words to colour them green.";

function Text({ label, value, onChange, error, hint, rows, max, id }: { label: string; value: string; onChange: (value: string) => void; error?: string; hint?: string; rows?: number; max?: number; id: string }) {
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} count={max ? { value: value.length, max } : undefined}>
      {rows ? <Textarea id={id} rows={rows} value={value} invalid={Boolean(error)} onChange={(event) => onChange(event.target.value)} /> : <Input id={id} value={value} invalid={Boolean(error)} onChange={(event) => onChange(event.target.value)} />}
    </Field>
  );
}

/** How many items of a list sit on one line once the form is wide enough for them. */
const ACROSS = {
  2: "@4xl:grid-cols-2",
  3: "@2xl:grid-cols-2 @5xl:grid-cols-3",
  4: "@2xl:grid-cols-2 @5xl:grid-cols-4",
} as const;

/**
 * A list of items, each edited in its own box. With `fixed`, items cannot be added,
 * removed or moved. `across` is how many boxes share a line on a wide screen; each
 * box is a container of its own, so the fields inside follow the box's width.
 */
function Rows<T>({ items, onChange, render, blank, addLabel, fixed, max, title, across = 2 }: { items: T[]; onChange: (items: T[]) => void; render: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode; blank?: T; addLabel?: string; fixed?: boolean; max?: number; title: (item: T, index: number) => string; across?: keyof typeof ACROSS }) {
  const move = (index: number, by: number) => {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    onChange(next);
  };
  return (
    <div className="space-y-3">
      <div className={cn("grid grid-cols-1 gap-3", ACROSS[across])}>
        {items.map((item, index) => (
          <div key={index} className="@container rounded-xl border border-ink/10 bg-mist/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="flex min-w-0 items-center gap-2 text-[0.84rem] font-semibold text-ink">
                <Badge>{String(index + 1).padStart(2, "0")}</Badge>
                <span className="truncate">{title(item, index)}</span>
              </p>
              {fixed ? null : (
                <span className="flex flex-none">
                  <IconButton icon="arrowUp" label="Move up" disabled={index === 0} onClick={() => move(index, -1)} />
                  <IconButton icon="arrowDown" label="Move down" disabled={index === items.length - 1} onClick={() => move(index, 1)} />
                  <IconButton icon="trash" label="Remove" tone="danger" onClick={() => onChange(items.filter((_, position) => position !== index))} />
                </span>
              )}
            </div>
            <div className="space-y-4">{render(item, (patch) => onChange(items.map((current, position) => (position === index ? { ...current, ...patch } : current))), index)}</div>
          </div>
        ))}
      </div>
      {!fixed && blank !== undefined && (!max || items.length < max) ? (
        <Button size="sm" icon="plus" onClick={() => onChange([...items, blank])}>
          {addLabel ?? "Add"}
        </Button>
      ) : null}
    </div>
  );
}

function Screen({ title, description, crumb, state, children }: { title: string; description: string; crumb: string; state: { loadError: string; saving: boolean; dirty: boolean; save: () => void; ready: boolean }; children: ReactNode }) {
  return (
    <>
      <PageHeader title={title} description={description} crumbs={[{ label: crumb }]} />
      {state.loadError ? <Notice tone="error">{state.loadError}</Notice> : !state.ready ? <Loading /> : <div className="@container space-y-6">{children}</div>}
      {state.ready && !state.loadError ? (
        <ActionBar dirty={state.dirty} saving={state.saving}>
          <Button variant="primary" icon="check" loading={state.saving} disabled={!state.dirty} onClick={state.save}>
            Save changes
          </Button>
        </ActionBar>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ about */

type AboutBlocks = { about: AboutContent; therapist: Therapist; values: Value[]; reasons: Reason[] };

const REASON_ICONS: Array<{ value: Reason["icon"]; label: string }> = [
  { value: "shield", label: "Shield" },
  { value: "lock", label: "Lock" },
  { value: "flask", label: "Flask" },
  { value: "medal", label: "Medal" },
  { value: "sliders", label: "Sliders" },
  { value: "lotus", label: "Lotus" },
  { value: "people", label: "People" },
];

export function AboutPageEditor() {
  const blocks = useBlocks<AboutBlocks>(["about", "therapist", "values", "reasons"]);
  const { values, set, errors } = blocks;
  const about = values?.about;
  const therapist = values?.therapist;

  const setAbout = <K extends keyof AboutContent>(key: K, patch: Partial<AboutContent[K]>) => about && set("about", { ...about, [key]: { ...about[key], ...patch } });
  const setTherapist = (patch: Partial<Therapist>) => therapist && set("therapist", { ...therapist, ...patch });

  return (
    <Screen
      title="About page"
      description="The words and pictures of the About page, and the therapist's profile shown there and on the Home page."
      crumb="About page"
      state={{ ...blocks, ready: Boolean(values) }}
    >
      {about && therapist && values ? (
        <>
          <CardSection title="Opening" description="The first screen of the About page.">
            <div className="space-y-5">
              <div className="grid gap-5 @lg:grid-cols-2 @5xl:grid-cols-4">
                <Text id="about-eyebrow" label="Small label" value={about.hero.eyebrow} onChange={(eyebrow) => setAbout("hero", { eyebrow })} error={errors["about.hero.eyebrow"]} />
                <Text id="about-lead" label="Heading opens with" value={about.hero.lead} onChange={(lead) => setAbout("hero", { lead })} error={errors["about.hero.lead"]} hint={'Followed in turn by "one person.", "a family." and so on.'} />
                <div className="@lg:col-span-2">
                  <Text id="about-lede" label="Introduction" rows={3} max={320} value={about.hero.lede} onChange={(lede) => setAbout("hero", { lede })} error={errors["about.hero.lede"]} />
                </div>
              </div>
            </div>
          </CardSection>

          <CardSection title="The practice" description="The heading and introduction above the five kinds of work. The five themselves are the Services.">
            <div className="grid gap-5 @3xl:grid-cols-2">
              <Text id="practice-heading" label="Heading" rows={3} value={about.practice.heading} onChange={(heading) => setAbout("practice", { heading })} error={errors["about.practice.heading"]} hint={HEADING_HINT} />
              <Text id="practice-intro" label="Introduction" rows={3} max={320} value={about.practice.intro} onChange={(intro) => setAbout("practice", { intro })} error={errors["about.practice.intro"]} />
            </div>
          </CardSection>

          <CardSection
            title="Therapist profile"
            description="Enter only what is true and confirmed. Nothing here is filled in automatically, and an empty name or qualification is shown as “to be added” while the site is in preview."
          >
            <div className="space-y-5">
              <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1fr)_16rem]">
                <div className="space-y-5">
                  <div className="grid gap-5 @lg:grid-cols-2">
                    <Text id="therapist-name" label="Name" value={therapist.name ?? ""} onChange={(name) => setTherapist({ name: name || null })} error={errors["therapist.name"]} hint="Leave empty until it is ready to publish." />
                    <Text id="therapist-role" label="Role" value={therapist.role} onChange={(role) => setTherapist({ role })} error={errors["therapist.role"]} />
                  </div>
                  <Text id="therapist-intro" label="Introduction" rows={3} max={400} value={therapist.intro} onChange={(intro) => setTherapist({ intro })} error={errors["therapist.intro"]} hint="Also shown in “Who you will meet” on the Home page." />
                  <div className="grid gap-5 @3xl:grid-cols-2">
                    <Field label="Biography" htmlFor="therapist-bio" hint="Start a new line for each paragraph." error={errors["therapist.bio"]}>
                      <Textarea id="therapist-bio" rows={7} value={therapist.bio.join("\n")} onChange={(event) => setTherapist({ bio: event.target.value.split("\n") })} />
                    </Field>
                    <Field label="Achievements and recognition" htmlFor="therapist-achievements" hint="One per line." error={errors["therapist.achievements"]}>
                      <Textarea id="therapist-achievements" rows={7} value={therapist.achievements.join("\n")} onChange={(event) => setTherapist({ achievements: event.target.value.split("\n") })} />
                    </Field>
                  </div>
                </div>
                <Field label="Portrait" hint="A photograph of the therapist. Until one is added the page shows a neutral frame.">
                  <div className="max-w-xs">
                    <ImageField value={therapist.portrait} onChange={(portrait) => setTherapist({ portrait })} aspect="aspect-[4/5]" />
                  </div>
                </Field>
              </div>
              <div>
                <p className="text-[0.84rem] font-semibold text-ink">Qualifications and experience</p>
                <p className="mb-3 mt-1 text-[0.8rem] text-ink-mute">Degrees, training, registrations and years in practice, exactly as they should be published.</p>
                <Rows<Qualification>
                  items={therapist.qualifications}
                  onChange={(qualifications) => setTherapist({ qualifications })}
                  blank={{ title: "", detail: "", placeholder: false }}
                  addLabel="Add a qualification"
                  max={20}
                  title={(item) => item.title || "New qualification"}
                  render={(item, update, index) => (
                    <>
                      <div className="grid gap-4 @sm:grid-cols-2">
                        <Text id={`qualification-title-${index}`} label="Qualification" value={item.title} onChange={(title) => update({ title })} error={errors[`therapist.qualifications.${index}.title`]} />
                        <Text id={`qualification-detail-${index}`} label="Detail" value={item.detail} onChange={(detail) => update({ detail })} hint="For example the institution and year." />
                      </div>
                      <Switch checked={item.placeholder} onChange={(placeholder) => update({ placeholder })} label="Not confirmed yet" description="Shown greyed, with a “to be added” mark, until this is switched off." />
                    </>
                  )}
                />
              </div>
            </div>
          </CardSection>

          <CardSection title="Why choose Aaliya" description="The commitments listed on the About page.">
            <Rows<Reason>
              items={values.reasons}
              onChange={(reasons) => set("reasons", reasons)}
              blank={{ title: "", description: "", icon: "shield" }}
              addLabel="Add a reason"
              max={10}
              across={3}
              title={(item) => item.title || "New reason"}
              render={(item, update, index) => (
                <>
                  <div className="grid gap-4 @sm:grid-cols-[minmax(0,1fr)_10rem]">
                    <Text id={`reason-title-${index}`} label="Title" value={item.title} onChange={(title) => update({ title })} error={errors[`reasons.${index}.title`]} />
                    <Field label="Icon" htmlFor={`reason-icon-${index}`}>
                      <Select id={`reason-icon-${index}`} value={item.icon} onChange={(event) => update({ icon: event.target.value as Reason["icon"] })}>
                        {REASON_ICONS.map((icon) => (
                          <option key={icon.value} value={icon.value}>
                            {icon.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Text id={`reason-description-${index}`} label="One line on what it means" rows={2} max={180} value={item.description} onChange={(description) => update({ description })} error={errors[`reasons.${index}.description`]} />
                </>
              )}
            />
          </CardSection>

          <CardSection title="Philosophy and approach">
            <div className="space-y-5">
              <Text id="philosophy-heading" label="Heading" rows={2} value={about.philosophy.heading} onChange={(heading) => setAbout("philosophy", { heading })} error={errors["about.philosophy.heading"]} hint={HEADING_HINT} />
              <Rows
                items={about.philosophy.principles}
                onChange={(principles) => setAbout("philosophy", { principles })}
                blank={{ title: "", body: "" }}
                addLabel="Add a principle"
                max={6}
                across={3}
                title={(item) => item.title || "New principle"}
                render={(item, update, index) => (
                  <>
                    <Text id={`principle-title-${index}`} label="Title" value={item.title} onChange={(title) => update({ title })} error={errors[`about.philosophy.principles.${index}.title`]} />
                    <Text id={`principle-body-${index}`} label="Text" rows={3} max={260} value={item.body} onChange={(body) => update({ body })} error={errors[`about.philosophy.principles.${index}.body`]} />
                  </>
                )}
              />
            </div>
          </CardSection>

          <CardSection title="Our values" description="Each value's photograph and the places it is met are part of the page's design; the words are yours to change.">
            <div className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Text id="values-eyebrow" label="Small label" value={about.values.eyebrow} onChange={(eyebrow) => setAbout("values", { eyebrow })} error={errors["about.values.eyebrow"]} />
                <Text id="values-lede" label="Introduction" rows={2} max={200} value={about.values.lede} onChange={(lede) => setAbout("values", { lede })} error={errors["about.values.lede"]} />
              </div>
              <Rows<Value>
                items={values.values}
                onChange={(next) => set("values", next)}
                fixed
                across={3}
                title={(item) => item.title}
                render={(item, update, index) => <Text id={`value-description-${index}`} label="Description" rows={2} max={140} value={item.description} onChange={(description) => update({ description })} error={errors[`values.${index}.description`]} />}
              />
            </div>
          </CardSection>
        </>
      ) : null}
    </Screen>
  );
}

/* ------------------------------------------------------------------ home */

type HomeBlocks = { vision: VisionStage[]; approach: ApproachStep[]; mindful_notes: MindfulNote[] };

export function HomePageEditor() {
  const blocks = useBlocks<HomeBlocks>(["vision", "approach", "mindful_notes"]);
  const { values, set, errors } = blocks;

  return (
    <Screen
      title="Home page"
      description="The words of the Home page's own sections. Services, gallery videos, articles, portfolio and testimonials shown there come from their own modules."
      crumb="Home page"
      state={{ ...blocks, ready: Boolean(values) }}
    >
      {values ? (
        <>
          <Notice tone="info">
            The opening scene, its headline and the section headings are part of the approved design and are not edited here. The therapist&apos;s introduction in “Who you will meet” is on the About page screen.
          </Notice>

          <CardSection title="Our vision" description="Told in three parts as the visitor scrolls. Read in order, the three phrases form the vision statement.">
            <Rows<VisionStage>
              items={values.vision}
              onChange={(vision) => set("vision", vision)}
              fixed
              across={3}
              title={(item) => item.label}
              render={(item, update, index) => (
                <>
                  <Text id={`vision-phrase-${index}`} label="Phrase" rows={2} value={item.phrase} onChange={(phrase) => update({ phrase })} error={errors[`vision.${index}.phrase`]} />
                  <div className="grid gap-4 @sm:grid-cols-2">
                    <Text id={`vision-label-${index}`} label="Short name" value={item.label} onChange={(label) => update({ label })} error={errors[`vision.${index}.label`]} />
                    <Text id={`vision-ring-${index}`} label="Words on the ring" value={item.ring} onChange={(ring) => update({ ring })} error={errors[`vision.${index}.ring`]} />
                  </div>
                  <Text id={`vision-caption-${index}`} label="Caption" rows={2} max={180} value={item.caption} onChange={(caption) => update({ caption })} error={errors[`vision.${index}.caption`]} />
                  <Text
                    id={`vision-emphasis-${index}`}
                    label="Words to colour"
                    value={(item.emphasis ?? []).join(", ")}
                    onChange={(text) => update({ emphasis: text.split(",").map((word) => word.trim()).filter(Boolean) })}
                    hint="Words from the phrase to pick out in colour, separated by commas. Optional."
                  />
                </>
              )}
            />
          </CardSection>

          <CardSection title="Our approach" description="Four steps. Each has its own animated scene on the page, so there are always four.">
            <Rows<ApproachStep>
              items={values.approach}
              onChange={(approach) => set("approach", approach)}
              fixed
              across={4}
              title={(item) => item.title}
              render={(item, update, index) => (
                <>
                  <Text id={`approach-title-${index}`} label="Title" value={item.title} onChange={(title) => update({ title })} error={errors[`approach.${index}.title`]} />
                  <Text id={`approach-description-${index}`} label="One sentence" rows={2} max={140} value={item.description} onChange={(description) => update({ description })} error={errors[`approach.${index}.description`]} />
                </>
              )}
            />
          </CardSection>

          <CardSection title="A mindful moment" description="The short notes beside the breathing exercise.">
            <Rows<MindfulNote>
              items={values.mindful_notes}
              onChange={(notes) => set("mindful_notes", notes)}
              blank={{ title: "", body: "" }}
              addLabel="Add a note"
              max={4}
              title={(item) => item.title || "New note"}
              render={(item, update, index) => (
                <>
                  <Text id={`note-title-${index}`} label="Title" value={item.title} onChange={(title) => update({ title })} error={errors[`mindful_notes.${index}.title`]} />
                  <Text id={`note-body-${index}`} label="Text" rows={3} max={260} value={item.body} onChange={(body) => update({ body })} error={errors[`mindful_notes.${index}.body`]} />
                </>
              )}
            />
          </CardSection>
        </>
      ) : null}
    </Screen>
  );
}
