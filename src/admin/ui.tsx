"use client";

/**
 * The admin panel's building blocks: buttons, form controls, cards, badges,
 * dialogs, notifications and paging. Plain, consistent and keyboard-friendly;
 * every screen in the panel is made from these.
 */
import Link from "next/link";
import {
  Children,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icons";

/* ------------------------------------------------------------------ hydration */

const noSubscription = () => () => {};

/**
 * False on the server and until the page's script has taken over in the browser.
 * A form's submit button waits for it, so a quick click cannot send the form the
 * browser's own way before the page is ready to handle it.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(noSubscription, () => true, () => false);
}

/* ------------------------------------------------------------------ dates */

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const dateTimeFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateFormat.format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateTimeFormat.format(date);
}

/* ------------------------------------------------------------------ buttons */

type Variant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON: Record<Variant, string> = {
  primary: "bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-emerald-700/50",
  secondary: "border border-ink/15 bg-white text-ink hover:border-ink/30 hover:bg-emerald-50/60 disabled:text-ink-mute",
  ghost: "text-ink-soft hover:bg-ink/5 hover:text-ink disabled:text-ink-mute/60",
  danger: "bg-alert text-white hover:bg-[#82291c] disabled:bg-alert/50",
};

const buttonClass = (variant: Variant, size: "sm" | "md", className?: string) =>
  cn(
    "inline-flex flex-none cursor-pointer items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-200 disabled:cursor-not-allowed",
    size === "sm" ? "h-9 px-3 text-[0.84rem]" : "h-10.5 px-4 text-[0.9rem]",
    BUTTON[variant],
    className,
  );

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: "sm" | "md";
  icon?: IconName;
  loading?: boolean;
  href?: string;
  external?: boolean;
};

export function Button({ variant = "secondary", size = "md", icon, loading, href, external, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  const inner = (
    <>
      {loading ? <Spinner className="size-4" /> : icon ? <Icon name={icon} className="size-4" /> : null}
      {children}
    </>
  );
  if (href) {
    return external ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass(variant, size, className)}>
        {inner}
      </a>
    ) : (
      <Link href={href} className={buttonClass(variant, size, className)}>
        {inner}
      </Link>
    );
  }
  return (
    <button type={type} disabled={disabled || loading} className={buttonClass(variant, size, className)} {...rest}>
      {inner}
    </button>
  );
}

export function IconButton({ icon, label, className, tone = "default", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; tone?: "default" | "danger" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "grid size-9 flex-none cursor-pointer place-items-center rounded-lg text-ink-soft transition-colors duration-200 hover:bg-ink/6 disabled:cursor-not-allowed disabled:opacity-35",
        tone === "danger" ? "hover:bg-alert-soft hover:text-alert" : "hover:text-ink",
        className,
      )}
      {...rest}
    >
      <Icon name={icon} className="size-[1.15rem]" />
    </button>
  );
}

/* ------------------------------------------------------------------ small pieces */

export function Spinner({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("animate-spin", className)}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-[0.9rem] text-ink-mute">
      <Spinner className="size-5 text-emerald-700" />
      {label}
    </div>
  );
}

type Tone = "green" | "grey" | "amber" | "red" | "blue";

const BADGE: Record<Tone, string> = {
  green: "bg-emerald-100 text-emerald-800",
  grey: "bg-ink/7 text-ink-soft",
  amber: "bg-[#fdf3d8] text-[#7a5200]",
  red: "bg-alert-soft text-alert",
  blue: "bg-[#e6f0fb] text-[#1c4f86]",
};

export function Badge({ tone = "grey", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.72rem] font-semibold leading-none", BADGE[tone], className)}>{children}</span>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-2xl border border-ink/8 bg-white shadow-[0_1px_2px_rgb(13_21_18/0.04)]", className)}>{children}</div>;
}

export function CardSection({ title, description, children, className, actions }: { title?: string; description?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <Card className={className}>
      {title ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/8 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display text-[1.02rem] font-semibold text-ink">{title}</h2>
            {description ? <p className="mt-1 text-[0.84rem] leading-relaxed text-ink-mute">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </Card>
  );
}

export function EmptyState({ icon = "leaf", title, body, action }: { icon?: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">
        <Icon name={icon} className="size-6" />
      </span>
      <p className="mt-4 font-display text-[1.05rem] font-semibold text-ink">{title}</p>
      {body ? <p className="mt-1.5 max-w-sm text-[0.88rem] leading-relaxed text-ink-mute">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Notice({ tone = "info", title, children, action }: { tone?: "info" | "warning" | "error" | "success"; title?: string; children?: ReactNode; action?: ReactNode }) {
  const styles = {
    info: "border-[#c9ddf3] bg-[#f1f7fd] text-[#1c4f86]",
    warning: "border-[#f1dfaa] bg-[#fdf8e7] text-[#6b4a00]",
    error: "border-[#efcfc7] bg-alert-soft text-alert",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex flex-wrap items-start gap-x-3 gap-y-2 rounded-xl border px-4 py-3 text-[0.88rem] leading-relaxed", styles)}>
      <Icon name={tone === "info" ? "info" : tone === "success" ? "check" : "alert"} className="mt-0.5 size-[1.1rem] flex-none" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? "mt-0.5" : undefined}>{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ form controls */

const CONTROL =
  "block w-full rounded-lg border bg-white px-3 text-[0.94rem] text-ink outline-none transition-colors duration-200 placeholder:text-ink-mute/60 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 disabled:bg-ink/4 disabled:text-ink-mute";

const controlClass = (invalid?: boolean, className?: string) => cn(CONTROL, invalid ? "border-alert" : "border-ink/15", className);

export function Input({ invalid, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input aria-invalid={invalid || undefined} className={controlClass(invalid, cn("h-10.5", className))} {...rest} />;
}

export function Textarea({ invalid, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea aria-invalid={invalid || undefined} className={controlClass(invalid, cn("resize-y py-2.5 leading-relaxed", className))} {...rest} />;
}

/**
 * A dropdown that looks the same in every browser.
 *
 * The browser's own `<select>` popup is drawn by the operating system: on macOS
 * it comes up dark, wide and off to the side, which looks nothing like the rest
 * of the panel. This keeps the same API (`<option>` children, `value`,
 * `onChange` with `event.target.value`) and draws the list itself, in the
 * panel's own colours, with the keyboard behaviour people expect: the arrows
 * move, Enter chooses, Escape closes, typing jumps to a name.
 *
 * The list is drawn at the end of the page so a card with trimmed edges, or a
 * dialog, cannot cut it off, and it opens upwards when the bottom of the window
 * is close.
 */
function optionsOfChildren(children: ReactNode): SelectOption[] {
  const found: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const props = child.props as { value?: string | number; children?: ReactNode; disabled?: boolean };
    if (child.type === "option") {
      found.push({ value: String(props.value ?? ""), label: labelOfChildren(props.children), disabled: props.disabled });
    } else if (props.children) {
      found.push(...optionsOfChildren(props.children));
    }
  });
  return found;
}

function labelOfChildren(children: ReactNode): string {
  if (children === null || children === undefined || typeof children === "boolean") return "";
  if (Array.isArray(children)) return children.map(labelOfChildren).join("");
  if (typeof children === "object" && "props" in (children as { props?: unknown })) {
    return labelOfChildren((children as { props: { children?: ReactNode } }).props.children);
  }
  return String(children);
}

type SelectOption = { value: string; label: string; disabled?: boolean };

type Placement = { left: number; top: number; width: number; maxHeight: number; above: boolean };

export function Select({
  invalid,
  className,
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  const options = useMemo(() => optionsOfChildren(children), [children]);
  const [own, setOwn] = useState(() => String(defaultValue ?? ""));
  const chosen = value !== undefined ? String(value) : own;
  const selected = options.find((option) => option.value === chosen) ?? options[0];

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<Placement | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const listId = useId();

  const measure = useCallback(() => {
    const box = button.current?.getBoundingClientRect();
    if (!box) return;
    const below = window.innerHeight - box.bottom - 12;
    const above = box.top - 12;
    const wanted = Math.min(options.length * 38 + 10, 288);
    const openUp = below < Math.min(wanted, 180) && above > below;
    setPlace({
      left: box.left,
      top: openUp ? box.top - 6 : box.bottom + 6,
      width: box.width,
      maxHeight: Math.max(120, Math.min(wanted, (openUp ? above : below) - 6)),
      above: openUp,
    });
  }, [options.length]);

  // follow the button while the page moves, and close on anything the list cannot follow
  useEffect(() => {
    if (!open) return;
    measure();
    const onMove = () => measure();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (button.current?.contains(target) || list.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);

  // keep the highlighted row in sight
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const commit = (option: SelectOption) => {
    if (option.disabled) return;
    if (value === undefined) setOwn(option.value);
    setOpen(false);
    button.current?.focus();
    onChange?.({ target: { value: option.value }, currentTarget: { value: option.value } } as unknown as ChangeEvent<HTMLSelectElement>);
  };

  const show = () => {
    const at = options.findIndex((option) => option.value === chosen);
    setActive(at < 0 ? 0 : at);
    setOpen(true);
  };

  const step = (from: number, by: number) => {
    for (let index = from + by; index >= 0 && index < options.length; index += by) {
      if (!options[index].disabled) return index;
    }
    return from;
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      return setActive((current) => step(current, event.key === "ArrowDown" ? 1 : -1));
    }
    if (event.key === "Home" || event.key === "End") {
      if (!open) return;
      event.preventDefault();
      return setActive(event.key === "Home" ? step(-1, 1) : step(options.length, -1));
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) return show();
      const option = options[active];
      if (option) commit(option);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      return setOpen(false);
    }
    if (event.key === "Tab" && open) return setOpen(false);
    // typing a name jumps to it
    if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const now = event.timeStamp;
      typed.current = { text: now - typed.current.at > 900 ? event.key : typed.current.text + event.key, at: now };
      const text = typed.current.text.toLowerCase();
      const at = options.findIndex((option) => !option.disabled && option.label.toLowerCase().startsWith(text));
      if (at < 0) return;
      event.preventDefault();
      if (open) setActive(at);
      else commit(options[at]);
    }
  };

  return (
    <span className="relative block">
      {name ? <input type="hidden" name={name} value={chosen} /> : null}
      <button
        ref={button}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className={controlClass(
          invalid,
          cn(
            "flex h-10.5 cursor-pointer items-center gap-2 pr-9 text-left disabled:cursor-not-allowed",
            open && "border-emerald-600 ring-2 ring-emerald-600/15",
            className,
          ),
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-ink-mute/60")}>{selected?.label ?? ""}</span>
      </button>
      <Icon
        name="chevronDown"
        className={cn("pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-mute transition-transform duration-200", open && "rotate-180")}
      />
      {open && place
        ? createPortal(
            <div
              ref={list}
              id={listId}
              role="listbox"
              aria-label={ariaLabel}
              style={{
                left: place.left,
                width: place.width,
                maxHeight: place.maxHeight,
                ...(place.above ? { bottom: window.innerHeight - place.top } : { top: place.top }),
              }}
              className="fixed z-[200] overflow-y-auto overscroll-contain rounded-xl border border-ink/10 bg-white p-1 shadow-[0_18px_40px_-12px_rgb(2_26_17/0.3)]"
            >
              {options.map((option, index) => {
                const isChosen = option.value === chosen;
                return (
                  <div
                    key={option.value || `option-${index}`}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isChosen}
                    aria-disabled={option.disabled || undefined}
                    onPointerEnter={() => !option.disabled && setActive(index)}
                    onClick={() => commit(option)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[0.92rem] leading-tight",
                      option.disabled && "cursor-not-allowed text-ink-mute/60",
                      !option.disabled && index === active ? "bg-emerald-50 text-emerald-900" : "text-ink",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {isChosen ? <Icon name="check" className="size-4 flex-none text-emerald-700" /> : null}
                  </div>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}

export function Switch({ checked, onChange, label, description, disabled, id }: { checked: boolean; onChange: (value: boolean) => void; label: string; description?: string; disabled?: boolean; id?: string }) {
  const fallback = useId();
  const controlId = id ?? fallback;
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={controlId} className="min-w-0 cursor-pointer">
        <span className="block text-[0.9rem] font-medium text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-[0.82rem] leading-relaxed text-ink-mute">{description}</span> : null}
      </label>
      <button
        id={controlId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-6 w-11 flex-none cursor-pointer rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-emerald-700" : "bg-ink/20",
        )}
      >
        <span className={cn("absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform duration-200", checked && "translate-x-5")} />
      </button>
    </div>
  );
}

type FieldProps = {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  /** Shows "12 / 70" under the control. */
  count?: { value: number; max: number };
  children: ReactNode;
  className?: string;
};

export function Field({ label, htmlFor, hint, error, required, count, children, className }: FieldProps) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[0.84rem] font-semibold text-ink">
          {label}
          {required ? <span className="text-alert"> *</span> : null}
        </label>
        {count ? <span className={cn("text-[0.74rem] tabular-nums", count.value > count.max ? "font-semibold text-alert" : "text-ink-mute")}>{count.value} / {count.max}</span> : null}
      </div>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p role="alert" className="mt-1.5 text-[0.8rem] font-medium text-alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[0.8rem] leading-relaxed text-ink-mute">{hint}</p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ page header */

export type Crumb = { label: string; href?: string };

/**
 * The place above the page area that <PageHeader> fills. The shell provides it;
 * `undefined` means there is no shell around, and the heading is drawn in place.
 */
export const PageHeaderSlot = createContext<HTMLElement | null | undefined>(undefined);

/**
 * A screen's heading: where it is, its title, a line about it and its actions.
 * Inside the panel it is drawn above the part that scrolls, so it stays in view
 * however far down the page is. On a phone it is kept short, and the line about
 * the screen opens the page instead.
 */
export function PageHeader({ title, description, crumbs, actions }: { title: string; description?: string; crumbs?: Crumb[]; actions?: ReactNode }) {
  const slot = useContext(PageHeaderSlot);
  const heading = (
    <>
      {crumbs?.length ? (
        <nav aria-label="Breadcrumb" className="mb-2 sm:mb-3">
          <ol className="flex flex-wrap items-center gap-1.5 text-[0.8rem] text-ink-mute">
            <li>
              <Link href="/admin" className="hover:text-emerald-700">
                Dashboard
              </Link>
            </li>
            {crumbs.map((crumb) => (
              <li key={crumb.label} className="flex items-center gap-1.5">
                <Icon name="chevronRight" className="size-3.5" />
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-emerald-700">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-ink-soft">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="line-clamp-2 font-display text-[1.35rem] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[1.8rem]">{title}</h1>
          {description ? <p className="mt-1.5 hidden max-w-3xl text-[0.92rem] leading-relaxed text-ink-soft sm:block">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
    </>
  );
  return (
    <>
      {slot === undefined ? (
        <div className="mb-5">{heading}</div>
      ) : slot ? (
        createPortal(
          <div className="border-b border-ink/8 bg-mist px-4 pb-3.5 pt-4 sm:px-6 sm:pb-5 sm:pt-6 lg:px-8">
            <div className="mx-auto w-full max-w-[80rem]">{heading}</div>
          </div>,
          slot,
        )
      ) : null}
      {description ? <p className="mb-5 text-[0.9rem] leading-relaxed text-ink-soft sm:hidden">{description}</p> : null}
    </>
  );
}

/* ------------------------------------------------------------------ action bar */

/** The place at the foot of the panel that <ActionBar> fills. The shell provides it. */
export const ActionBarSlot = createContext<HTMLElement | null>(null);

/**
 * The bar at the foot of the panel on a screen that has something to save. It
 * sits outside the part that scrolls, so the Save button is always in reach and
 * the line beside it always says whether there is anything left to save.
 *
 * It is drawn outside the form it belongs to: give a submit button the form's
 * id (`form={id}`) so it still sends that form. Take the id from `useId()`: a
 * screen left a moment ago stays in the page, hidden, and may hold a form too.
 */
export function ActionBar({ dirty, saving, unsaved, children }: { dirty: boolean; saving?: boolean; /** Something new that has never been saved. */ unsaved?: boolean; children: ReactNode }) {
  const slot = useContext(ActionBarSlot);
  if (!slot) return null;
  // two buttons do not fit beside the status line on a phone: there they take a row of their own, side by side
  const several = Children.toArray(children).length > 1;
  return createPortal(
    <div className="border-t border-ink/10 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_24px_-20px_rgb(2_26_17/0.45)] sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[80rem] flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <p role="status" className="flex flex-none items-center gap-2 whitespace-nowrap text-[0.86rem] font-semibold">
          {saving ? (
            <>
              <Spinner className="size-4 flex-none text-emerald-700" />
              <span className="text-ink-soft">Saving</span>
            </>
          ) : dirty ? (
            <>
              <span aria-hidden className="size-2.5 flex-none rounded-full bg-[#d99a00] ring-4 ring-[#fdf3d8]" />
              <span className="text-[#6b4a00]">Unsaved changes</span>
              <span className="hidden font-normal text-ink-mute md:inline">Press Save to keep them.</span>
            </>
          ) : unsaved ? (
            <>
              <span aria-hidden className="size-2.5 flex-none rounded-full bg-ink/25" />
              <span className="text-ink-soft">Not saved yet</span>
            </>
          ) : (
            <>
              <Icon name="check" className="size-4 flex-none text-emerald-700" />
              {/* the short form on a phone, so the line and the button share one row */}
              <span className="text-ink-soft">
                All <span className="max-sm:hidden">changes are </span>saved
              </span>
            </>
          )}
        </p>
        <div className={cn("ml-auto flex items-center justify-end gap-2.5", several && "max-sm:w-full max-sm:*:flex-1 max-sm:*:whitespace-nowrap max-sm:*:px-3")}>{children}</div>
      </div>
    </div>,
    slot,
  );
}

/* ------------------------------------------------------------------ paging */

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/8 px-5 py-3 text-[0.84rem] text-ink-soft">
      <p>
        Showing <span className="font-semibold text-ink">{first}</span> to <span className="font-semibold text-ink">{last}</span> of <span className="font-semibold text-ink">{total}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <Button size="sm" icon="chevronLeft" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <span className="px-2 tabular-nums">
          Page {page} of {pages}
        </span>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
          <Icon name="chevronRight" className="size-4" />
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ modal */

export function Modal({ open, onClose, title, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" | "xl" }) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // focus the first control, so the keyboard starts inside the dialog
    const first = panel.current?.querySelector<HTMLElement>("[data-autofocus], input, textarea, select, button");
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
      if (event.key !== "Tab" || !panel.current) return;
      const focusable = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!focusable.length) return;
      const firstItem = focusable[0];
      const lastItem = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  const width = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" }[size];
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div aria-hidden className="absolute inset-0 bg-emerald-950/55" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn("relative flex max-h-[92svh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_30px_80px_-20px_rgb(2_26_17/0.55)] sm:rounded-2xl", width)}
      >
        <div className="flex flex-none items-center justify-between gap-4 border-b border-ink/8 px-5 py-3.5 sm:px-6">
          <h2 id={titleId} className="font-display text-[1.05rem] font-semibold text-ink">
            {title}
          </h2>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer ? <div className="flex flex-none flex-wrap items-center justify-end gap-2.5 border-t border-ink/8 bg-mist/50 px-5 py-3.5 sm:px-6">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ notifications and confirmation */

type Toast = { id: number; tone: "success" | "error"; message: string };
type ConfirmOptions = { title: string; body?: string; confirmLabel?: string; danger?: boolean };

type Feedback = {
  success: (message: string) => void;
  error: (message: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const FeedbackContext = createContext<Feedback | null>(null);

export function useFeedback(): Feedback {
  const feedback = useContext(FeedbackContext);
  if (!feedback) throw new Error("useFeedback must be used inside <FeedbackProvider>.");
  return feedback;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [question, setQuestion] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);
  const counter = useRef(0);

  const push = useCallback((tone: Toast["tone"], message: string) => {
    const id = ++counter.current;
    setToasts((current) => [...current.slice(-3), { id, tone, message }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), tone === "error" ? 7000 : 4200);
  }, []);

  const feedback = useMemo<Feedback>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      confirm: (options) => new Promise<boolean>((resolve) => setQuestion({ ...options, resolve })),
    }),
    [push],
  );

  const answer = (value: boolean) => {
    question?.resolve(value);
    setQuestion(null);
  };

  return (
    <FeedbackContext value={feedback}>
      {children}

      <Modal
        open={Boolean(question)}
        onClose={() => answer(false)}
        title={question?.title ?? ""}
        size="sm"
        footer={
          <>
            <Button onClick={() => answer(false)}>Cancel</Button>
            <Button variant={question?.danger ? "danger" : "primary"} onClick={() => answer(true)} data-autofocus>
              {question?.confirmLabel ?? "Confirm"}
            </Button>
          </>
        }
      >
        <p className="text-[0.92rem] leading-relaxed text-ink-soft">{question?.body}</p>
      </Modal>

      {/* above the action bar when a screen has one: the shell keeps its height in --admin-actions */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[var(--admin-actions,0px)] z-[100] flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl px-4 py-3 text-[0.9rem] leading-snug text-white shadow-[0_18px_40px_-18px_rgb(2_26_17/0.6)]",
              toast.tone === "error" ? "bg-alert" : "bg-emerald-800",
            )}
          >
            <Icon name={toast.tone === "error" ? "alert" : "check"} className="mt-0.5 size-[1.1rem] flex-none" />
            <p className="min-w-0 flex-1">{toast.message}</p>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
              className="-mr-1 grid size-6 flex-none cursor-pointer place-items-center rounded-md text-white/80 hover:bg-white/15 hover:text-white"
            >
              <Icon name="close" className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext>
  );
}
