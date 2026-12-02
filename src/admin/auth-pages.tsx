"use client";

/**
 * The screens outside the panel: sign in, first-time setup, forgotten password
 * and choosing a new password from an emailed link.
 */
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, messageOf, request } from "./api";
import { Button, Field, Input, Loading, Notice, useHydrated } from "./ui";

function AuthLayout({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-svh bg-mist lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* the brand panel, on wide screens */}
      <div className="relative hidden overflow-hidden bg-emerald-900 lg:block">
        <Image src="/images/swan-lake.jpg" alt="" fill sizes="45vw" className="object-cover opacity-30" priority />
        <div className="absolute inset-0 bg-linear-to-t from-emerald-950 via-emerald-900/70 to-emerald-900/40" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-white">
              <Image src="/brand/aaliya-mark.png" alt="" width={311} height={291} sizes="28px" className="h-7 w-auto" />
            </span>
            <span className="font-display text-lg font-semibold">Aaliya Mindfulness Center</span>
          </div>
          <div>
            <p className="font-display text-[2.1rem] font-semibold leading-tight tracking-[-0.02em]">Nurturing minds, empowering lives.</p>
            <p className="mt-4 max-w-sm text-[0.95rem] leading-relaxed text-emerald-100/80">The admin panel: manage the website&apos;s content, read enquiries and keep its details up to date.</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[26rem]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid size-11 place-items-center rounded-xl bg-white shadow-sm">
              <Image src="/brand/aaliya-mark.png" alt="" width={311} height={291} sizes="28px" className="h-7 w-auto" />
            </span>
            <span className="font-display text-lg font-semibold text-emerald-900">Aaliya Mindfulness Center</span>
          </div>
          <h1 className="font-display text-[1.75rem] font-semibold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
          {intro ? <p className="mt-2 text-[0.94rem] leading-relaxed text-ink-soft">{intro}</p> : null}
          <div className="mt-7">{children}</div>
          {footer ? <div className="mt-6 text-[0.88rem] text-ink-soft">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Calls to the sign-in API from these screens. Here a 401 is an answer ("wrong
 * password", "not signed in yet"), so the browser stays where it is.
 */
const auth = {
  get: <T,>(path: string) => request<T>(path, { stayOn401: true }),
  post: <T,>(path: string, body: unknown) => request<T>(path, { method: "POST", body, stayOn401: true }),
};

/** Only paths inside the panel are followed after signing in. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/admin") && !value.startsWith("//") ? value : "/admin";
}

export function LoginPage() {
  const ready = useHydrated();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [unavailable, setUnavailable] = useState("");

  useEffect(() => {
    // already signed in: straight to the panel. Otherwise, check whether setup still has to happen.
    auth
      .get("/api/auth/me")
      .then(() => window.location.assign(safeNext(params.get("next"))))
      .catch(() => {});
    fetch("/api/auth/setup", { cache: "no-store" })
      .then((response) => response.json())
      .then((body) => {
        setSetupNeeded(Boolean(body?.data?.needed));
        // no database yet, or it cannot be reached: say so before anyone tries to sign in
        if (body && body.ok === false && body.error?.message) setUnavailable(body.error.message);
      })
      .catch(() => {});
  }, [params]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setFields({});
    try {
      await auth.post("/api/auth/login", { email, password });
      window.location.assign(safeNext(params.get("next")));
    } catch (failure) {
      if (failure instanceof ApiError) setFields(failure.fields);
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      intro="Use your administrator email and password."
      footer={
        <Link href="/admin/forgot" className="font-medium text-emerald-700 hover:text-emerald-800">
          Forgotten your password?
        </Link>
      }
    >
      {unavailable ? (
        <div className="mb-5">
          <Notice tone="warning" title="The admin panel is not ready">
            {unavailable}
          </Notice>
        </div>
      ) : null}
      {setupNeeded ? (
        <div className="mb-5">
          <Notice tone="info" title="No administrator yet">
            This site has no administrator account.{" "}
            <Link href="/admin/setup" className="font-semibold underline">
              Create the first one
            </Link>
            .
          </Notice>
        </div>
      ) : null}
      <form onSubmit={submit} method="post" noValidate className="space-y-4">
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field label="Email" htmlFor="login-email" error={fields.email}>
          <Input id="login-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} invalid={Boolean(fields.email)} />
        </Field>
        <Field label="Password" htmlFor="login-password" error={fields.password}>
          <Input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} invalid={Boolean(fields.password)} />
        </Field>
        <Button type="submit" variant="primary" loading={busy} disabled={!ready} className="w-full">
          {busy ? "Signing in" : "Sign in"}
        </Button>
      </form>
    </AuthLayout>
  );
}

export function SetupPage() {
  const ready = useHydrated();
  const [status, setStatus] = useState<{ needed: boolean; tokenConfigured: boolean } | null>(null);
  const [form, setForm] = useState({ token: "", name: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [unavailable, setUnavailable] = useState("");

  useEffect(() => {
    // "No administrator needed" must come from the server saying so. A failed check
    // (no database yet, or it cannot be reached) is shown as what it is.
    fetch("/api/auth/setup", { cache: "no-store" })
      .then((response) => response.json())
      .then((body) => {
        if (body?.ok && body.data) setStatus(body.data);
        else setUnavailable(body?.error?.message ?? "The admin panel could not check its setup. Please try again.");
      })
      .catch(() => setUnavailable("The server could not be reached. Please check your connection and try again."));
  }, []);

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setFields({});
    if (form.password !== form.confirm) {
      setFields({ confirm: "The two passwords do not match." });
      return;
    }
    setBusy(true);
    try {
      await auth.post("/api/auth/setup", { token: form.token, name: form.name, email: form.email, password: form.password });
      // a full page load, so the panel starts from the new session
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/admin");
    } catch (failure) {
      if (failure instanceof ApiError) setFields(failure.fields);
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  if (unavailable) {
    return (
      <AuthLayout title="Set up the admin panel">
        <Notice tone="warning" title="Setup is not available yet">
          {unavailable}
        </Notice>
      </AuthLayout>
    );
  }
  if (!status) {
    return (
      <AuthLayout title="Set up the admin panel">
        <Loading />
      </AuthLayout>
    );
  }
  if (!status.needed) {
    return (
      <AuthLayout title="Setup is complete" intro="An administrator account already exists for this site.">
        <Button href="/admin/login" variant="primary" className="w-full">
          Go to sign in
        </Button>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Create the first administrator" intro="This screen works once. After the account is created, it is closed for good.">
      {!status.tokenConfigured ? (
        <Notice tone="warning" title="Setup is switched off">
          The server has no setup code. Add <code className="font-mono text-[0.84em]">ADMIN_SETUP_TOKEN</code> to the site&apos;s environment variables, deploy again, then return to this page.
        </Notice>
      ) : (
        <form onSubmit={submit} method="post" noValidate className="space-y-4">
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Field label="Setup code" htmlFor="setup-token" error={fields.token} hint="The value of ADMIN_SETUP_TOKEN from the site's environment variables.">
            <Input id="setup-token" type="password" autoComplete="off" required value={form.token} onChange={set("token")} invalid={Boolean(fields.token)} />
          </Field>
          <Field label="Your name" htmlFor="setup-name" error={fields.name}>
            <Input id="setup-name" autoComplete="name" required value={form.name} onChange={set("name")} invalid={Boolean(fields.name)} />
          </Field>
          <Field label="Email" htmlFor="setup-email" error={fields.email}>
            <Input id="setup-email" type="email" autoComplete="username" required value={form.email} onChange={set("email")} invalid={Boolean(fields.email)} />
          </Field>
          <Field label="Password" htmlFor="setup-password" error={fields.password} hint="At least 10 characters.">
            <Input id="setup-password" type="password" autoComplete="new-password" required value={form.password} onChange={set("password")} invalid={Boolean(fields.password)} />
          </Field>
          <Field label="Password again" htmlFor="setup-confirm" error={fields.confirm}>
            <Input id="setup-confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={set("confirm")} invalid={Boolean(fields.confirm)} />
          </Field>
          <Button type="submit" variant="primary" loading={busy} disabled={!ready} className="w-full">
            Create account
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function ForgotPage() {
  const ready = useHydrated();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<"sent" | "no-email" | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await auth.post<{ sent: boolean }>("/api/auth/forgot", { email });
      setResult(response.data.sent ? "sent" : "no-email");
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Link href="/admin/login" className="font-medium text-emerald-700 hover:text-emerald-800">
      Back to sign in
    </Link>
  );

  if (result === "sent") {
    return (
      <AuthLayout title="Check your email" footer={back}>
        <Notice tone="success">If that address belongs to an administrator, a link to choose a new password is on its way. It works once and expires in one hour.</Notice>
      </AuthLayout>
    );
  }
  if (result === "no-email") {
    return (
      <AuthLayout title="Email is not set up" footer={back}>
        <Notice tone="warning">
          This site cannot send email yet, so a reset link cannot be sent. Ask the person who looks after the website to reset your password with the command <code className="font-mono text-[0.84em]">npm run admin:create</code>.
        </Notice>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Forgotten your password?" intro="Enter your administrator email and we will send a link to choose a new one." footer={back}>
      <form onSubmit={submit} method="post" noValidate className="space-y-4">
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field label="Email" htmlFor="forgot-email">
          <Input id="forgot-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Button type="submit" variant="primary" loading={busy} disabled={!ready} className="w-full">
          Send the link
        </Button>
      </form>
    </AuthLayout>
  );
}

export function ResetPage() {
  const ready = useHydrated();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setFields({});
    if (password !== confirm) {
      setFields({ confirm: "The two passwords do not match." });
      return;
    }
    setBusy(true);
    try {
      await auth.post("/api/auth/reset", { token, password });
      setDone(true);
    } catch (failure) {
      if (failure instanceof ApiError) setFields(failure.fields);
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthLayout title="Password changed" intro="You can now sign in with your new password. Any other devices were signed out.">
        <Button href="/admin/login" variant="primary" className="w-full">
          Sign in
        </Button>
      </AuthLayout>
    );
  }
  if (!token) {
    return (
      <AuthLayout title="This link is not complete">
        <Notice tone="warning">Open the link from the email again, or ask for a new one.</Notice>
        <div className="mt-5">
          <Button href="/admin/forgot" className="w-full">
            Ask for a new link
          </Button>
        </div>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={submit} method="post" noValidate className="space-y-4">
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field label="New password" htmlFor="reset-password" error={fields.password} hint="At least 10 characters.">
          <Input id="reset-password" type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} invalid={Boolean(fields.password)} />
        </Field>
        <Field label="New password again" htmlFor="reset-confirm" error={fields.confirm}>
          <Input id="reset-confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} invalid={Boolean(fields.confirm)} />
        </Field>
        <Button type="submit" variant="primary" loading={busy} disabled={!ready} className="w-full">
          Save new password
        </Button>
      </form>
    </AuthLayout>
  );
}
