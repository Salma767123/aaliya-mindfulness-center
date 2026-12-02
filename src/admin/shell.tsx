"use client";

/**
 * The frame of the admin panel: the navigation on the left, a bar across the top
 * with the way back to the website and the account menu, and the page in between.
 * On a phone the navigation is a drawer opened from the top bar.
 *
 * The frame fills the window and does not scroll. Only the page area does: the
 * top bar, the screen's heading above it and, on a screen with something to save,
 * the Save button below it stay where they are however long the page is.
 */
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { api } from "./api";
import { Icon, type IconName } from "./icons";
import { SessionGate, useAdmin } from "./session";
import { ActionBarSlot, FeedbackProvider, Loading, PageHeaderSlot } from "./ui";

type NavItem = { href: string; label: string; icon: IconName; badge?: "enquiries"; /** Screens under this address belong to the item too. */ under?: string };

const NAVIGATION: Array<{ title?: string; items: NavItem[] }> = [
  { items: [{ href: "/admin", label: "Dashboard", icon: "dashboard" }] },
  {
    title: "Content",
    items: [
      { href: "/admin/services", label: "Services", icon: "services" },
      // one entry for the Gallery page; its photos and videos are tabs inside
      { href: "/admin/gallery/photos", under: "/admin/gallery", label: "Gallery", icon: "gallery" },
      { href: "/admin/blogs", label: "Blog articles", icon: "article" },
      { href: "/admin/blog-categories", label: "Blog categories", icon: "tag" },
      { href: "/admin/portfolio", label: "Portfolio", icon: "portfolio" },
      { href: "/admin/testimonials", label: "Testimonials", icon: "quote" },
    ],
  },
  {
    title: "Pages",
    items: [
      { href: "/admin/about", label: "About page", icon: "page" },
      { href: "/admin/home", label: "Home page", icon: "home" },
    ],
  },
  {
    title: "Visitors",
    items: [{ href: "/admin/enquiries", label: "Enquiries", icon: "inbox", badge: "enquiries" }],
  },
  {
    title: "Website",
    items: [
      { href: "/admin/media", label: "Media library", icon: "image" },
      { href: "/admin/seo", label: "SEO", icon: "search" },
      { href: "/admin/settings", label: "Website settings", icon: "settings" },
      { href: "/admin/email", label: "Email (SMTP)", icon: "mail" },
    ],
  },
];

const isCurrent = (pathname: string, href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));

function Navigation({ pathname, newEnquiries, onNavigate }: { pathname: string; newEnquiries: number; onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAVIGATION.map((group, index) => (
        <div key={group.title ?? index}>
          {group.title ? <p className="px-3 pb-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-emerald-200/60">{group.title}</p> : null}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const current = isCurrent(pathname, item.under ?? item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9rem] transition-colors duration-200",
                      current ? "bg-white/12 font-semibold text-white" : "text-emerald-100/80 hover:bg-white/7 hover:text-white",
                    )}
                  >
                    <Icon name={item.icon} className="size-[1.15rem] flex-none" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.badge === "enquiries" && newEnquiries > 0 ? (
                      <span className="rounded-full bg-leaf px-2 py-0.5 text-[0.7rem] font-bold leading-none text-emerald-950" aria-label={`${newEnquiries} new`}>
                        {newEnquiries}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-3 px-5 py-4">
      <span className="grid size-10 flex-none place-items-center rounded-xl bg-white">
        <Image src="/brand/aaliya-mark.png" alt="" width={311} height={291} sizes="28px" className="h-6 w-auto" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-display text-[0.98rem] font-semibold text-white">Aaliya Mindfulness</span>
        <span className="block text-[0.7rem] uppercase tracking-[0.16em] text-emerald-200/70">Admin panel</span>
      </span>
    </Link>
  );
}

function AccountMenu() {
  const { user, signOut } = useAdmin();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menu.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div ref={menu} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 transition-colors hover:bg-ink/5"
      >
        <span className="grid size-9 place-items-center rounded-full bg-emerald-700 text-[0.8rem] font-semibold text-white">{initials || "A"}</span>
        <span className="hidden max-w-[10rem] truncate text-[0.88rem] font-medium text-ink sm:block">{user.name}</span>
        <Icon name="chevronDown" className="size-4 text-ink-mute" />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-60 overflow-hidden rounded-xl border border-ink/10 bg-white py-1.5 shadow-[0_20px_50px_-20px_rgb(2_26_17/0.4)]">
          <div className="border-b border-ink/8 px-4 pb-3 pt-2">
            <p className="truncate text-[0.9rem] font-semibold text-ink">{user.name}</p>
            <p className="truncate text-[0.8rem] text-ink-mute">{user.email}</p>
          </div>
          <Link role="menuitem" href="/admin/account" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-[0.9rem] text-ink-soft hover:bg-emerald-50 hover:text-ink">
            <Icon name="user" className="size-[1.1rem]" />
            My account
          </Link>
          <button role="menuitem" type="button" onClick={signOut} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-[0.9rem] text-ink-soft hover:bg-emerald-50 hover:text-ink">
            <Icon name="logout" className="size-[1.1rem]" />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [newEnquiries, setNewEnquiries] = useState(0);
  const page = useRef<HTMLDivElement>(null);
  const [heading, setHeading] = useState<HTMLDivElement | null>(null);
  const [actions, setActions] = useState<HTMLDivElement | null>(null);

  // A new screen starts at its top. The page area is also given the keyboard, so
  // the arrow keys, Space and Page Down scroll it without a click inside it first.
  useEffect(() => {
    const area = page.current;
    if (!area) return;
    area.scrollTop = 0;
    if (!area.contains(document.activeElement)) area.focus({ preventScroll: true });
  }, [pathname]);

  // notifications sit above the action bar, however tall it is on this screen
  useEffect(() => {
    if (!actions) return;
    const root = document.documentElement;
    const sync = () => root.style.setProperty("--admin-actions", `${actions.offsetHeight}px`);
    const observer = new ResizeObserver(sync);
    observer.observe(actions);
    sync();
    return () => {
      observer.disconnect();
      root.style.removeProperty("--admin-actions");
    };
  }, [actions]);

  // the count beside "Enquiries": fresh on every page change, and whenever a screen says it changed
  useEffect(() => {
    let active = true;
    const load = () =>
      api
        .get<unknown[]>("/api/admin/enquiries?status=new&pageSize=1")
        .then((result) => active && setNewEnquiries(Number(result.meta.total ?? 0)))
        .catch(() => {});
    load();
    window.addEventListener("amc:enquiries-changed", load);
    return () => {
      active = false;
      window.removeEventListener("amc:enquiries-changed", load);
    };
  }, [pathname]);

  return (
    <div className="flex h-dvh overflow-hidden bg-mist text-ink">
      {/* navigation: a column on a desktop, a drawer on smaller screens */}
      <aside className="hidden w-64 flex-none flex-col bg-emerald-900 lg:flex">
        <Brand />
        <Navigation pathname={pathname} newEnquiries={newEnquiries} />
      </aside>
      {drawer ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div aria-hidden className="absolute inset-0 bg-emerald-950/60" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[min(18rem,86vw)] flex-col bg-emerald-900 shadow-2xl">
            <div className="flex items-center justify-between pr-3">
              <Brand />
              <button type="button" aria-label="Close menu" onClick={() => setDrawer(false)} className="grid size-10 cursor-pointer place-items-center rounded-lg text-emerald-100 hover:bg-white/10">
                <Icon name="close" />
              </button>
            </div>
            <Navigation pathname={pathname} newEnquiries={newEnquiries} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-20 flex h-16 flex-none items-center justify-between gap-4 border-b border-ink/8 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Open menu" onClick={() => setDrawer(true)} className="grid size-10 cursor-pointer place-items-center rounded-lg text-ink-soft hover:bg-ink/5 lg:hidden">
              <Icon name="menu" />
            </button>
            <span className="font-display text-[0.98rem] font-semibold text-ink lg:hidden">Admin panel</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <a href="/" target="_blank" rel="noopener noreferrer" className="flex h-9 items-center gap-2 rounded-lg border border-ink/12 px-3 text-[0.84rem] font-medium text-ink-soft transition-colors hover:border-ink/25 hover:text-ink">
              <Icon name="external" className="size-4" />
              <span className="hidden sm:inline">View website</span>
            </a>
            <AccountMenu />
          </div>
        </header>

        <main className="flex min-h-0 flex-1 flex-col">
          {/* the screen's heading: filled by <PageHeader>, and it does not scroll */}
          <div ref={setHeading} className="flex-none empty:hidden" />

          {/* the page area, the one part that scrolls. It takes the keyboard so the keys scroll it; being the whole area, it shows no focus outline of its own */}
          <div ref={page} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none!">
            <div className="mx-auto w-full max-w-[80rem] px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
              <PageHeaderSlot value={heading}>
                <ActionBarSlot value={actions}>
                  <Suspense fallback={<Loading />}>{children}</Suspense>
                </ActionBarSlot>
              </PageHeaderSlot>
            </div>
          </div>

          {/* the action bar: empty, and so not shown, unless the screen has something to save */}
          <div ref={setActions} className="flex-none empty:hidden" />
        </main>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <SessionGate>
      <FeedbackProvider>
        <Frame>{children}</Frame>
      </FeedbackProvider>
    </SessionGate>
  );
}
