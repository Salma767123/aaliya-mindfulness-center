"use client";

/**
 * SEO, website settings, email (SMTP) and the administrator's own account.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import type { ImageAsset, SocialLink } from "@/types/content";
import { api, ApiError, messageOf } from "./api";
import { ImageField } from "./media";
import { useAdmin } from "./session";
import { ActionBar, Badge, Button, Card, CardSection, Field, IconButton, Input, Loading, Notice, PageHeader, Select, Switch, Textarea, formatDateTime, useFeedback } from "./ui";

/* ------------------------------------------------------------------ SEO */

type PageSeoRow = {
  key: string;
  label: string;
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: ImageAsset | null;
  noIndex: boolean;
};

const PAGE_PATH: Record<string, string> = { home: "/", about: "/about", gallery: "/gallery", blogs: "/blogs", portfolio: "/portfolio", contact: "/contact" };

function SeoForm({ page, siteName, siteUrl, onSaved }: { page: PageSeoRow; siteName: string; siteUrl: string; onSaved: (page: PageSeoRow) => void }) {
  const feedback = useFeedback();
  const formId = useId();
  const [form, setForm] = useState(page);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(page);
  const set = <K extends keyof PageSeoRow>(key: K, value: PageSeoRow[K]) => setForm((current) => ({ ...current, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const { key, label, ...body } = form;
      void label;
      const result = await api.put<PageSeoRow>(`/api/admin/seo/${key}`, body);
      // show what was stored (the server tidies it), so the form and the saved copy agree again
      const stored = { ...form, ...result.data };
      setForm(stored);
      onSaved(stored);
      feedback.success(`SEO for the ${page.label} page saved.`);
    } catch (failure) {
      if (failure instanceof ApiError) setErrors(failure.fields);
      feedback.error(messageOf(failure));
    } finally {
      setSaving(false);
    }
  }

  // how the page is likely to look in a search result
  const shownTitle = page.key === "home" ? form.title || siteName : `${form.title || page.label} | ${siteName}`;
  const address = `${siteUrl.replace(/^https?:\/\//, "")}${(form.canonical || PAGE_PATH[page.key]).replace(/^https?:\/\/[^/]+/, "")}`;

  return (
    <form id={formId} onSubmit={save} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-5">
        <Field label="SEO title" htmlFor={`seo-title-${page.key}`} error={errors.title} count={{ value: form.title.length, max: 60 }} hint={page.key === "home" ? "The whole title of the home page." : `Followed by “| ${siteName}” in the browser tab.`}>
          <Input id={`seo-title-${page.key}`} value={form.title} onChange={(event) => set("title", event.target.value)} invalid={Boolean(errors.title)} />
        </Field>
        <Field label="Meta description" htmlFor={`seo-description-${page.key}`} error={errors.description} count={{ value: form.description.length, max: 160 }}>
          <Textarea id={`seo-description-${page.key}`} rows={3} value={form.description} onChange={(event) => set("description", event.target.value)} invalid={Boolean(errors.description)} />
        </Field>
        <Field label="Meta keywords" htmlFor={`seo-keywords-${page.key}`} error={errors.keywords} hint="Optional, separated by commas. Search engines give these little weight.">
          <Input id={`seo-keywords-${page.key}`} value={form.keywords} onChange={(event) => set("keywords", event.target.value)} />
        </Field>
        <Field label="Canonical URL" htmlFor={`seo-canonical-${page.key}`} error={errors.canonical} hint={`The one address search engines should use for this page. Usually ${PAGE_PATH[page.key]}.`}>
          <Input id={`seo-canonical-${page.key}`} value={form.canonical} onChange={(event) => set("canonical", event.target.value)} placeholder={PAGE_PATH[page.key]} invalid={Boolean(errors.canonical)} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Open Graph title" htmlFor={`seo-og-title-${page.key}`} error={errors.ogTitle} hint="For shares on social media. Empty uses the SEO title.">
            <Input id={`seo-og-title-${page.key}`} value={form.ogTitle} onChange={(event) => set("ogTitle", event.target.value)} />
          </Field>
          <Field label="Open Graph description" htmlFor={`seo-og-description-${page.key}`} error={errors.ogDescription} hint="Empty uses the meta description.">
            <Input id={`seo-og-description-${page.key}`} value={form.ogDescription} onChange={(event) => set("ogDescription", event.target.value)} />
          </Field>
        </div>
        <Switch checked={form.noIndex} onChange={(value) => set("noIndex", value)} label="Hide this page from search engines (no-index)" description="Leave off unless the page should not appear in search results." />
        <ActionBar dirty={dirty} saving={saving}>
          <Button type="submit" form={formId} variant="primary" icon="check" loading={saving} disabled={!dirty}>
            Save<span className="max-sm:hidden"> {page.label} page SEO</span>
          </Button>
        </ActionBar>
      </div>
      <div className="space-y-5">
        <div>
          <p className="text-[0.84rem] font-semibold text-ink">Search result preview</p>
          <div className="mt-2 rounded-xl border border-ink/10 bg-white p-4">
            <p className="truncate text-[0.76rem] text-ink-mute">{address}</p>
            <p className="mt-1 line-clamp-2 text-[1.02rem] leading-snug text-[#1a0dab]">{shownTitle}</p>
            <p className="mt-1 line-clamp-3 text-[0.82rem] leading-relaxed text-ink-soft">{form.description || "Add a description to control what is shown here."}</p>
            {form.noIndex ? (
              <div className="mt-2">
                <Badge tone="amber">Hidden from search engines</Badge>
              </div>
            ) : null}
          </div>
        </div>
        <Field label="Open Graph image" hint="Shown when the page is shared. Empty uses the site's default picture.">
          <ImageField value={form.ogImage} onChange={(value) => set("ogImage", value)} aspect="aspect-[1.91/1]" />
        </Field>
      </div>
    </form>
  );
}

export function SeoPage() {
  const [pages, setPages] = useState<PageSeoRow[] | null>(null);
  const [site, setSite] = useState({ name: "", url: "" });
  const [open, setOpen] = useState("home");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([api.get<PageSeoRow[]>("/api/admin/seo"), api.get<{ name: string; siteUrl: string }>("/api/admin/settings/site")])
      .then(([seo, settings]) => {
        if (!active) return;
        setPages(seo.data);
        setSite({ name: settings.data.name, url: settings.data.siteUrl });
      })
      .catch((failure) => active && setError(messageOf(failure)));
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <PageHeader
        title="SEO"
        description="How each page of the website presents itself to search engines and when shared. Articles, services and portfolio entries have their own SEO fields on their edit screens."
        crumbs={[{ label: "SEO" }]}
      />
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : !pages ? (
        <Loading />
      ) : (
        <div className="space-y-3">
          {pages.map((page) => {
            const expanded = open === page.key;
            return (
              <Card key={page.key}>
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? "" : page.key)} className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left sm:px-6">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2.5">
                      <span className="font-display text-[1.02rem] font-semibold text-ink">{page.label}</span>
                      <span className="text-[0.8rem] text-ink-mute">{PAGE_PATH[page.key]}</span>
                      {page.noIndex ? <Badge tone="amber">No-index</Badge> : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[0.84rem] text-ink-mute">{page.title || "No SEO title set"}</span>
                  </span>
                  <span className={expanded ? "rotate-180 text-ink-mute transition-transform" : "text-ink-mute transition-transform"}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-5">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </span>
                </button>
                {expanded ? (
                  <div className="border-t border-ink/8 px-5 py-5 sm:px-6">
                    <SeoForm page={page} siteName={site.name} siteUrl={site.url} onSaved={(saved) => setPages((current) => current?.map((item) => (item.key === saved.key ? saved : item)) ?? null)} />
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ website settings */

type SiteForm = {
  name: string;
  shortName: string;
  descriptor: string;
  tagline: string;
  description: string;
  preview: boolean;
  phone: { display: string; href?: string };
  whatsapp: { number: string; message: string };
  email: string | null;
  address: { lines: string[]; city: string; region: string; country: string; mapQuery: string; mapUrl?: string };
  hours: { text: string; placeholder: boolean };
  socials: SocialLink[];
  vision: string;
  logo: ImageAsset | null;
  favicon: ImageAsset | null;
  footer: { description: string };
  siteUrl: string;
};

const SOCIAL_PRESETS = ["Instagram", "Facebook", "YouTube", "LinkedIn", "X", "WhatsApp"];

/**
 * Fields side by side: one on a phone, then two, three and, on a wide screen,
 * four to a line. It follows the width of the form itself (a container query),
 * not of the window, so it is right with the navigation open or closed.
 */
const FIELDS = "grid grid-cols-1 gap-5 @lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4";

export function SettingsPage() {
  const feedback = useFeedback();
  const formId = useId();
  const [form, setForm] = useState<SiteForm | null>(null);
  const [saved, setSaved] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get<SiteForm>("/api/admin/settings/site")
      .then((result) => {
        if (!active) return;
        setForm(result.data);
        setSaved(JSON.stringify(result.data));
      })
      .catch((failure) => active && setLoadError(messageOf(failure)));
    return () => {
      active = false;
    };
  }, []);

  const dirty = useMemo(() => form !== null && JSON.stringify(form) !== saved, [form, saved]);
  const set = <K extends keyof SiteForm>(key: K, value: SiteForm[K]) => setForm((current) => (current ? { ...current, [key]: value } : current));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setErrors({});
    try {
      const body = {
        name: form.name,
        shortName: form.shortName,
        descriptor: form.descriptor,
        tagline: form.tagline,
        description: form.description,
        preview: form.preview,
        phone: { display: form.phone.display },
        whatsapp: form.whatsapp,
        email: form.email ?? "",
        address: { ...form.address, mapUrl: form.address.mapUrl ?? "" },
        hours: form.hours,
        socials: form.socials,
        vision: form.vision,
        logo: form.logo ?? null,
        favicon: form.favicon ?? null,
        footer: form.footer,
      };
      const result = await api.put<SiteForm>("/api/admin/settings/site", body);
      setForm(result.data);
      setSaved(JSON.stringify(result.data));
      feedback.success("Settings saved. The website is up to date.");
    } catch (failure) {
      if (failure instanceof ApiError) setErrors(failure.fields);
      feedback.error(messageOf(failure));
    } finally {
      setSaving(false);
    }
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Website settings" crumbs={[{ label: "Website settings" }]} />
        <Notice tone="error">{loadError}</Notice>
      </>
    );
  }
  if (!form) {
    return (
      <>
        <PageHeader title="Website settings" crumbs={[{ label: "Website settings" }]} />
        <Loading />
      </>
    );
  }

  return (
    <form id={formId} onSubmit={save} noValidate>
      <PageHeader title="Website settings" description="Details used across the whole website: its name, contact details, social links and footer." crumbs={[{ label: "Website settings" }]} />
      <div className="@container space-y-6">
        <CardSection title="General">
          <div className="space-y-5">
            <div className={FIELDS}>
              <Field label="Website name" htmlFor="site-name" required error={errors.name}>
                <Input id="site-name" value={form.name} onChange={(event) => set("name", event.target.value)} invalid={Boolean(errors.name)} />
              </Field>
              <Field label="Line under the name" htmlFor="site-descriptor" hint="Shown under “AALIYA” in the header." error={errors.descriptor}>
                <Input id="site-descriptor" value={form.descriptor} onChange={(event) => set("descriptor", event.target.value)} />
              </Field>
              <Field label="Tagline" htmlFor="site-tagline" error={errors.tagline} className="@lg:col-span-2 @3xl:col-span-1 @5xl:col-span-2">
                <Input id="site-tagline" value={form.tagline} onChange={(event) => set("tagline", event.target.value)} />
              </Field>
            </div>
            {/* the two longer texts share half the line; the logo and the icon take the rest */}
            <div className={FIELDS}>
              <div className="space-y-5 @lg:col-span-2 @3xl:col-span-1 @5xl:col-span-2">
                <Field label="Website description" htmlFor="site-description" error={errors.description} count={{ value: form.description.length, max: 300 }} hint="The default description for search engines and shares.">
                  <Textarea id="site-description" rows={4} value={form.description} onChange={(event) => set("description", event.target.value)} />
                </Field>
                <Field label="Vision statement" htmlFor="site-vision" error={errors.vision} hint="Shown on the About page.">
                  <Textarea id="site-vision" rows={4} value={form.vision} onChange={(event) => set("vision", event.target.value)} />
                </Field>
              </div>
              <Field label="Logo" hint="Used in the footer. Empty uses the artwork supplied with the website.">
                <ImageField value={form.logo} onChange={(value) => set("logo", value)} aspect="aspect-[4/3]" />
              </Field>
              <Field label="Favicon" hint="The small icon in the browser tab. A square picture works best.">
                <ImageField value={form.favicon} onChange={(value) => set("favicon", value)} aspect="aspect-[4/3]" />
              </Field>
            </div>
            <Switch
              checked={form.preview}
              onChange={(value) => set("preview", value)}
              label="Preview mode"
              description="While on, sample content and details that are not yet confirmed carry a small mark on the website. Switch it off once the real content is in place."
            />
            <p className="text-[0.82rem] text-ink-mute">
              Website address: <span className="font-medium text-ink-soft">{form.siteUrl}</span>. It comes from the hosting settings, not from here.
            </p>
          </div>
        </CardSection>

        <CardSection title="Contact information">
          <div className={FIELDS}>
            <Field label="Phone" htmlFor="site-phone" required error={errors["phone.display"]} hint="As it should be shown, with the country code.">
              <Input id="site-phone" type="tel" value={form.phone.display} onChange={(event) => set("phone", { ...form.phone, display: event.target.value })} invalid={Boolean(errors["phone.display"])} />
            </Field>
            <Field label="Contact email" htmlFor="site-email" error={errors.email} hint="Shown on the Contact page and footer. Leave empty to show none.">
              <Input id="site-email" type="email" value={form.email ?? ""} onChange={(event) => set("email", event.target.value)} invalid={Boolean(errors.email)} />
            </Field>
            <Field label="WhatsApp number" htmlFor="site-whatsapp" error={errors["whatsapp.number"]} hint="Digits only, with the country code. Empty hides the WhatsApp button.">
              <Input id="site-whatsapp" inputMode="numeric" value={form.whatsapp.number} onChange={(event) => set("whatsapp", { ...form.whatsapp, number: event.target.value })} invalid={Boolean(errors["whatsapp.number"])} />
            </Field>
            <Field label="WhatsApp opening message" htmlFor="site-whatsapp-message" error={errors["whatsapp.message"]} className="@3xl:col-span-3 @5xl:col-span-1">
              <Input id="site-whatsapp-message" value={form.whatsapp.message} onChange={(event) => set("whatsapp", { ...form.whatsapp, message: event.target.value })} />
            </Field>
            {/* the address is two fields wide and, beside the short fields, two rows tall */}
            <Field label="Address" htmlFor="site-address" hint="One line per row. The first line is the name of the place." error={errors["address.lines"]} className="@lg:col-span-2 @3xl:row-span-2">
              <Textarea id="site-address" rows={4} value={form.address.lines.join("\n")} onChange={(event) => set("address", { ...form.address, lines: event.target.value.split("\n") })} />
            </Field>
            <Field label="City" htmlFor="site-city">
              <Input id="site-city" value={form.address.city} onChange={(event) => set("address", { ...form.address, city: event.target.value })} />
            </Field>
            <Field label="State or region" htmlFor="site-region">
              <Input id="site-region" value={form.address.region} onChange={(event) => set("address", { ...form.address, region: event.target.value })} />
            </Field>
            <Field label="Country code" htmlFor="site-country" hint="Two letters, e.g. IN." error={errors["address.country"]}>
              <Input id="site-country" maxLength={2} value={form.address.country} onChange={(event) => set("address", { ...form.address, country: event.target.value.toUpperCase() })} />
            </Field>
            <Field label="Opening hours" htmlFor="site-hours" error={errors["hours.text"]} className="@3xl:col-span-2 @5xl:col-span-1">
              <Input id="site-hours" value={form.hours.text} onChange={(event) => set("hours", { ...form.hours, text: event.target.value })} />
            </Field>
            <Field label="Map search" htmlFor="site-map" hint="Only used when there is no Google Maps link: the map then searches for this text." error={errors["address.mapQuery"]} className="@3xl:col-span-2">
              <Input id="site-map" value={form.address.mapQuery} onChange={(event) => set("address", { ...form.address, mapQuery: event.target.value })} />
            </Field>
            <Field label="Google Maps link" htmlFor="site-map-url" hint="In Google Maps choose Share, then Copy link, and paste it here. The Contact page map opens on this exact spot, and “Get directions” opens this link." error={errors["address.mapUrl"]} className="@5xl:col-span-2">
              <Input id="site-map-url" type="url" placeholder="https://maps.app.goo.gl/..." value={form.address.mapUrl ?? ""} onChange={(event) => set("address", { ...form.address, mapUrl: event.target.value })} invalid={Boolean(errors["address.mapUrl"])} />
            </Field>
            <div className="col-span-full">
              <Switch checked={form.hours.placeholder} onChange={(value) => set("hours", { ...form.hours, placeholder: value })} label="Hours are not confirmed yet" description="Shows a “To be confirmed” mark beside the hours while preview mode is on." />
            </div>
          </div>
        </CardSection>

        <CardSection title="Social media" description="Links shown in the footer. Leave the list empty to show none.">
          <div className="space-y-4">
            {form.socials.length ? (
              <div className="grid gap-x-8 gap-y-3 @5xl:grid-cols-2">
                {form.socials.map((social, index) => (
                  <div key={index} className="grid items-start gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto]">
                    <Field label="Network" htmlFor={`social-label-${index}`} error={errors[`socials.${index}.label`]}>
                      <Select
                        id={`social-label-${index}`}
                        value={SOCIAL_PRESETS.includes(social.label) ? social.label : "other"}
                        onChange={(event) => set("socials", form.socials.map((item, position) => (position === index ? { ...item, label: event.target.value === "other" ? "" : event.target.value } : item)))}
                      >
                        {SOCIAL_PRESETS.map((preset) => (
                          <option key={preset} value={preset}>
                            {preset}
                          </option>
                        ))}
                        <option value="other">Other</option>
                      </Select>
                      {!SOCIAL_PRESETS.includes(social.label) ? (
                        <Input
                          className="mt-2"
                          placeholder="Name"
                          aria-label="Network name"
                          value={social.label}
                          onChange={(event) => set("socials", form.socials.map((item, position) => (position === index ? { ...item, label: event.target.value } : item)))}
                        />
                      ) : null}
                    </Field>
                    <Field label="Address" htmlFor={`social-href-${index}`} error={errors[`socials.${index}.href`]}>
                      <Input
                        id={`social-href-${index}`}
                        type="url"
                        placeholder="https://"
                        value={social.href}
                        invalid={Boolean(errors[`socials.${index}.href`])}
                        onChange={(event) => set("socials", form.socials.map((item, position) => (position === index ? { ...item, href: event.target.value } : item)))}
                      />
                    </Field>
                    <div className="sm:pt-7">
                      <IconButton icon="trash" label="Remove this link" tone="danger" onClick={() => set("socials", form.socials.filter((_, position) => position !== index))} />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
            {form.socials.length < 8 ? (
              <Button size="sm" icon="plus" onClick={() => set("socials", [...form.socials, { label: SOCIAL_PRESETS.find((preset) => !form.socials.some((item) => item.label === preset)) ?? "", href: "" }])}>
                Add a link
              </Button>
            ) : null}
          </div>
        </CardSection>

        <CardSection title="Footer" description="The footer's page links and the list of services are built from the website itself. The address, phone and social links above appear there too.">
          <Field label="Footer description" htmlFor="site-footer" error={errors["footer.description"]} hint="An optional line under the tagline." count={{ value: form.footer.description.length, max: 200 }}>
            <Textarea id="site-footer" rows={2} value={form.footer.description} onChange={(event) => set("footer", { description: event.target.value })} />
          </Field>
        </CardSection>
      </div>
      <ActionBar dirty={dirty} saving={saving}>
        <Button type="submit" form={formId} variant="primary" icon="check" loading={saving} disabled={!dirty}>
          Save changes
        </Button>
      </ActionBar>
    </form>
  );
}

/* ------------------------------------------------------------------ email (SMTP) */

type Smtp = {
  host: string;
  port: number;
  username: string;
  encryption: "ssl" | "starttls" | "none";
  fromEmail: string;
  fromName: string;
  notifyEmail: string;
  hasPassword: boolean;
  configured: boolean;
  lastTest: { ok: boolean; at: string; message: string } | null;
  canStoreSecrets: boolean;
};

export function EmailPage() {
  const feedback = useFeedback();
  const formId = useId();
  const [smtp, setSmtp] = useState<Smtp | null>(null);
  const [form, setForm] = useState<Smtp | null>(null);
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testTo, setTestTo] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get<Smtp>("/api/admin/settings/smtp")
      .then((result) => {
        if (!active) return;
        setSmtp(result.data);
        setForm(result.data);
        setTestTo(result.data.notifyEmail);
      })
      .catch((failure) => active && setLoadError(messageOf(failure)));
    return () => {
      active = false;
    };
  }, []);

  const set = <K extends keyof Smtp>(key: K, value: Smtp[K]) => setForm((current) => (current ? { ...current, [key]: value } : current));
  const dirty = Boolean(form && smtp && (JSON.stringify(form) !== JSON.stringify(smtp) || password));

  async function save(event?: FormEvent, clearPassword = false) {
    event?.preventDefault();
    if (!form) return;
    setSaving(true);
    setErrors({});
    try {
      const result = await api.put<Smtp>("/api/admin/settings/smtp", {
        host: form.host,
        port: Number(form.port) || 0,
        username: form.username,
        encryption: form.encryption,
        fromEmail: form.fromEmail,
        fromName: form.fromName,
        notifyEmail: form.notifyEmail,
        ...(password ? { password } : {}),
        ...(clearPassword ? { clearPassword: true } : {}),
      });
      setSmtp(result.data);
      setForm(result.data);
      setPassword("");
      feedback.success("Email settings saved. Send a test to check them.");
    } catch (failure) {
      if (failure instanceof ApiError) setErrors(failure.fields);
      feedback.error(messageOf(failure));
    } finally {
      setSaving(false);
    }
  }

  async function test(send: boolean) {
    setTesting(true);
    try {
      const result = await api.post<Smtp & { test: { ok: boolean; message: string } }>("/api/admin/settings/smtp-test", send ? { to: testTo } : {});
      // the outcome is shown as a message; the rest is the settings as they now stand
      const { test: outcome, ...settings } = result.data;
      setSmtp(settings);
      setForm((current) => (current ? { ...current, lastTest: settings.lastTest } : current));
      if (outcome.ok) feedback.success(outcome.message);
      else feedback.error(outcome.message);
    } catch (failure) {
      feedback.error(messageOf(failure));
    } finally {
      setTesting(false);
    }
  }

  const crumbs = [{ label: "Email (SMTP)" }];
  if (loadError) {
    return (
      <>
        <PageHeader title="Email (SMTP)" crumbs={crumbs} />
        <Notice tone="error">{loadError}</Notice>
      </>
    );
  }
  if (!form || !smtp) {
    return (
      <>
        <PageHeader title="Email (SMTP)" crumbs={crumbs} />
        <Loading />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Email (SMTP)" description="The mail server the website sends through: enquiry notifications to you, and password reset links." crumbs={crumbs} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <form id={formId} onSubmit={save} noValidate>
          <CardSection
            title="Mail server"
            description="Your email provider gives you these details (often under “SMTP” or “Email client settings”)."
            actions={smtp.configured ? <Badge tone="green">Configured</Badge> : <Badge tone="grey">Not configured</Badge>}
          >
            <div className="space-y-5">
              {!smtp.canStoreSecrets ? (
                <Notice tone="error" title="The password cannot be stored yet">
                  Add APP_SECRET (a long random value) to the site&apos;s environment variables and deploy again. It is the key the password is encrypted with.
                </Notice>
              ) : null}
              <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <Field label="SMTP host" htmlFor="smtp-host" error={errors.host} hint="Gmail or Google Workspace: smtp.gmail.com">
                  <Input id="smtp-host" placeholder="smtp.example.com" value={form.host} onChange={(event) => set("host", event.target.value.trim())} invalid={Boolean(errors.host)} spellCheck={false} />
                </Field>
                <Field label="Port" htmlFor="smtp-port" error={errors.port}>
                  <Input
                    id="smtp-port"
                    type="number"
                    value={String(form.port)}
                    onChange={(event) => {
                      // the two usual pairs travel together: 465 with SSL/TLS, 587 with STARTTLS
                      const port = Number(event.target.value);
                      setForm((current) => (current ? { ...current, port, encryption: port === 465 && current.encryption === "starttls" ? "ssl" : port === 587 && current.encryption === "ssl" ? "starttls" : current.encryption } : current));
                    }}
                    invalid={Boolean(errors.port)}
                  />
                </Field>
              </div>
              <Field label="Encryption" htmlFor="smtp-encryption" hint="Port 465 normally uses SSL/TLS; port 587 normally uses STARTTLS.">
                <Select
                  id="smtp-encryption"
                  value={form.encryption}
                  onChange={(event) => {
                    const encryption = event.target.value as Smtp["encryption"];
                    setForm((current) => (current ? { ...current, encryption, port: encryption === "ssl" && current.port === 587 ? 465 : encryption === "starttls" && current.port === 465 ? 587 : current.port } : current));
                  }}
                >
                  <option value="starttls">STARTTLS</option>
                  <option value="ssl">SSL/TLS</option>
                  <option value="none">None (not recommended)</option>
                </Select>
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Username" htmlFor="smtp-username" error={errors.username}>
                  <Input id="smtp-username" autoComplete="off" value={form.username} onChange={(event) => set("username", event.target.value)} spellCheck={false} />
                </Field>
                <Field
                  label="Password"
                  htmlFor="smtp-password"
                  error={errors.password}
                  hint={smtp.hasPassword ? "A password is saved. It is never shown again; type a new one only to replace it." : "Stored encrypted. It is never shown again after saving."}
                >
                  <Input id="smtp-password" type="password" autoComplete="new-password" placeholder={smtp.hasPassword ? "••••••••••••" : ""} value={password} onChange={(event) => setPassword(event.target.value)} disabled={!smtp.canStoreSecrets} />
                </Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Sender email" htmlFor="smtp-from" error={errors.fromEmail} hint="The address emails come from.">
                  <Input id="smtp-from" type="email" value={form.fromEmail} onChange={(event) => set("fromEmail", event.target.value)} invalid={Boolean(errors.fromEmail)} />
                </Field>
                <Field label="Sender name" htmlFor="smtp-from-name" error={errors.fromName}>
                  <Input id="smtp-from-name" value={form.fromName} onChange={(event) => set("fromName", event.target.value)} />
                </Field>
              </div>
              <Field label="Send enquiry notifications to" htmlFor="smtp-notify" error={errors.notifyEmail} hint="Where an email goes each time a visitor sends the appointment form.">
                <Input id="smtp-notify" type="email" value={form.notifyEmail} onChange={(event) => set("notifyEmail", event.target.value)} invalid={Boolean(errors.notifyEmail)} />
              </Field>
              {smtp.hasPassword ? (
                <div>
                  <Button disabled={saving} onClick={() => save(undefined, true)}>
                    Remove the saved password
                  </Button>
                </div>
              ) : null}
            </div>
          </CardSection>
          <ActionBar dirty={dirty} saving={saving}>
            <Button type="submit" form={formId} variant="primary" icon="check" loading={saving} disabled={!dirty}>
              Save settings
            </Button>
          </ActionBar>
        </form>

        <div className="space-y-6">
          <CardSection title="Status">
            {smtp.configured && !smtp.notifyEmail ? (
              <div className="mb-4">
                <Notice tone="warning" title="No notification address">
                  Enquiries are saved, but no email is sent until an address is entered under &ldquo;Send enquiry notifications to&rdquo;.
                </Notice>
              </div>
            ) : null}
            {smtp.lastTest ? (
              <Notice tone={smtp.lastTest.ok ? "success" : "error"} title={smtp.lastTest.ok ? "Last test passed" : "Last test failed"}>
                {smtp.lastTest.message}
                <span className="mt-1 block text-[0.8rem] opacity-80">{formatDateTime(smtp.lastTest.at)}</span>
              </Notice>
            ) : (
              <p className="text-[0.88rem] leading-relaxed text-ink-soft">{smtp.configured ? "The settings have not been tested since they were last saved." : "Enter the mail server's details and save them, then run a test."}</p>
            )}
          </CardSection>
          <CardSection title="Test" description="Uses the saved settings. Save any changes first, with the button at the bottom of the screen.">
            <div className="space-y-4">
              <Button className="w-full" loading={testing} disabled={!smtp.configured || dirty} onClick={() => test(false)}>
                Test the connection
              </Button>
              <Field label="Send a test email to" htmlFor="smtp-test-to">
                <Input id="smtp-test-to" type="email" value={testTo} onChange={(event) => setTestTo(event.target.value)} />
              </Field>
              <Button variant="primary" icon="mail" className="w-full" loading={testing} disabled={!smtp.configured || dirty || !testTo} onClick={() => test(true)}>
                Send test email
              </Button>
              {dirty ? <p className="text-[0.8rem] text-ink-mute">Save your changes to test them.</p> : null}
            </div>
          </CardSection>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ account */

export function AccountPage() {
  const { user, setUser } = useAdmin();
  const feedback = useFeedback();
  const [profile, setProfile] = useState({ name: user.name, email: user.email, currentPassword: "" });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");

  const emailChanged = profile.email.trim().toLowerCase() !== user.email;

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setBusy("profile");
    setProfileErrors({});
    try {
      const result = await api.post<{ user: typeof user }>("/api/auth/profile", { name: profile.name, email: profile.email, ...(emailChanged ? { currentPassword: profile.currentPassword } : {}) });
      setUser(result.data.user);
      setProfile({ name: result.data.user.name, email: result.data.user.email, currentPassword: "" });
      feedback.success("Your details were saved.");
    } catch (failure) {
      if (failure instanceof ApiError) setProfileErrors(failure.fields);
      feedback.error(messageOf(failure));
    } finally {
      setBusy("");
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    setPasswordErrors({});
    if (passwords.newPassword !== passwords.confirm) {
      setPasswordErrors({ confirm: "The two passwords do not match." });
      return;
    }
    setBusy("password");
    try {
      await api.post("/api/auth/password", { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
      setPasswords({ currentPassword: "", newPassword: "", confirm: "" });
      feedback.success("Password changed. Other devices were signed out.");
    } catch (failure) {
      if (failure instanceof ApiError) setPasswordErrors(failure.fields);
      feedback.error(messageOf(failure));
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <PageHeader title="My account" description="Your name, the email you sign in with, and your password." crumbs={[{ label: "My account" }]} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <form onSubmit={saveProfile} noValidate>
          <CardSection title="Your details">
            <div className="space-y-5">
              <Field label="Name" htmlFor="account-name" error={profileErrors.name}>
                <Input id="account-name" autoComplete="name" value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} invalid={Boolean(profileErrors.name)} />
              </Field>
              <Field label="Email" htmlFor="account-email" error={profileErrors.email} hint="You sign in with this address.">
                <Input id="account-email" type="email" autoComplete="username" value={profile.email} onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))} invalid={Boolean(profileErrors.email)} />
              </Field>
              {emailChanged ? (
                <Field label="Current password" htmlFor="account-confirm-password" error={profileErrors.currentPassword} hint="Needed to change the email address.">
                  <Input id="account-confirm-password" type="password" autoComplete="current-password" value={profile.currentPassword} onChange={(event) => setProfile((current) => ({ ...current, currentPassword: event.target.value }))} invalid={Boolean(profileErrors.currentPassword)} />
                </Field>
              ) : null}
              <Button type="submit" variant="primary" icon="check" loading={busy === "profile"} disabled={profile.name === user.name && !emailChanged}>
                Save details
              </Button>
            </div>
          </CardSection>
        </form>

        <form onSubmit={savePassword} noValidate>
          <CardSection title="Change password" description="Changing it signs you out on every other device.">
            <div className="space-y-5">
              <Field label="Current password" htmlFor="password-current" error={passwordErrors.currentPassword}>
                <Input id="password-current" type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords((current) => ({ ...current, currentPassword: event.target.value }))} invalid={Boolean(passwordErrors.currentPassword)} />
              </Field>
              <Field label="New password" htmlFor="password-new" error={passwordErrors.newPassword} hint="At least 10 characters.">
                <Input id="password-new" type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(event) => setPasswords((current) => ({ ...current, newPassword: event.target.value }))} invalid={Boolean(passwordErrors.newPassword)} />
              </Field>
              <Field label="New password again" htmlFor="password-confirm" error={passwordErrors.confirm}>
                <Input id="password-confirm" type="password" autoComplete="new-password" value={passwords.confirm} onChange={(event) => setPasswords((current) => ({ ...current, confirm: event.target.value }))} invalid={Boolean(passwordErrors.confirm)} />
              </Field>
              <Button type="submit" variant="primary" icon="lock" loading={busy === "password"} disabled={!passwords.currentPassword || !passwords.newPassword}>
                Change password
              </Button>
            </div>
          </CardSection>
        </form>
      </div>
    </>
  );
}
