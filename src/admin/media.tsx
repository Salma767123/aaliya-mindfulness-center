"use client";

/**
 * Pictures and videos in the admin panel: uploading, the library, the picker
 * that every image field opens, and the Media library page.
 */
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";
import type { ImageAsset } from "@/types/content";
import { api, ApiError, messageOf } from "./api";
import { Icon } from "./icons";
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Loading, Modal, Notice, PageHeader, Pagination, Spinner, formatDate, useFeedback } from "./ui";

export type MediaItem = {
  id: string;
  url: string;
  kind: "image" | "video";
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string;
  originalName: string;
  createdAt: string;
};

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif", "image/heic", "image/heif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const toAsset = (item: MediaItem): ImageAsset => ({ src: item.url, alt: item.alt, width: item.width ?? 1600, height: item.height ?? 1000 });

/* ------------------------------------------------------------------ uploading */

/**
 * Shrinks a picture in the browser when it is too big to send. Phone photos are
 * often 5 to 12 MB; the server keeps at most 2400px anyway, so nothing is lost.
 */
async function shrink(file: File, limit: number): Promise<File> {
  if (file.size <= limit || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    // a PNG may be see-through, which JPEG would paint black: those go to WebP, which keeps it
    const target = file.type === "image/png" ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, target, 0.88));
    // a browser that cannot write WebP answers with a PNG; send that only if it really is smaller
    if (!blob || blob.size >= file.size) return file;
    const extension = blob.type === "image/webp" ? ".webp" : blob.type === "image/png" ? ".png" : ".jpg";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + extension, { type: blob.type });
  } catch {
    return file;
  }
}

export async function uploadImage(file: File, alt = "", limit = 4 * 1024 * 1024): Promise<MediaItem> {
  if (!IMAGE_TYPES.includes(file.type)) throw new ApiError(422, "invalid", "Upload a JPG, PNG or WebP image.");
  const ready = await shrink(file, limit);
  const form = new FormData();
  form.append("file", ready);
  form.append("alt", alt);
  return (await api.upload<MediaItem>("/api/admin/media", form)).data;
}

/**
 * Sends a video. In local development it goes through the site's own server; on
 * Vercel it is sent straight to Blob storage (a serverless function cannot
 * receive a file that size) and then recorded.
 */
export async function uploadVideo(file: File, onProgress?: (percent: number) => void): Promise<MediaItem> {
  if (!VIDEO_TYPES.includes(file.type)) throw new ApiError(422, "invalid", "Upload an MP4 or WebM video.");
  if (file.size > 300 * 1024 * 1024) throw new ApiError(413, "too_large", "That video is too large. The limit is 300 MB.");
  const target = (await api.get<{ storage: string; pathname: string }>("/api/admin/media/register")).data;
  if (target.storage === "blob") {
    const { upload } = await import("@vercel/blob/client");
    const extension = file.type === "video/webm" ? "webm" : file.type === "video/quicktime" ? "mov" : "mp4";
    const name = `${slugify(file.name.replace(/\.[^.]+$/, "")).slice(0, 48) || "video"}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
    const blob = await upload(`${target.pathname}/${name}`, file, {
      access: "public",
      handleUploadUrl: "/api/admin/media/blob",
      contentType: file.type,
      multipart: file.size > 20 * 1024 * 1024,
      onUploadProgress: (event) => onProgress?.(Math.round(event.percentage)),
    });
    return (await api.post<MediaItem>("/api/admin/media/register", { url: blob.url, originalName: file.name })).data;
  }
  const form = new FormData();
  form.append("file", file);
  return (await api.upload<MediaItem>("/api/admin/media", form)).data;
}

/** A drop area with a "choose files" button. Calls back with the files picked. */
export function DropZone({ accept, multiple, busy, onFiles, hint }: { accept: string; multiple?: boolean; busy?: boolean; onFiles: (files: File[]) => void; hint: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setOver(false);
    if (!busy) onFiles([...event.dataTransfer.files]);
  };
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    onFiles([...(event.target.files ?? [])]);
    event.target.value = "";
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
        over ? "border-emerald-600 bg-emerald-50" : "border-ink/15 bg-mist/50",
      )}
    >
      <span className="grid size-11 place-items-center rounded-full bg-white text-emerald-700 shadow-sm">{busy ? <Spinner /> : <Icon name="upload" />}</span>
      <p className="mt-3 text-[0.92rem] font-medium text-ink">{busy ? "Uploading" : "Drag files here, or"}</p>
      {!busy ? (
        <Button size="sm" className="mt-2.5" onClick={() => input.current?.click()}>
          Choose from your computer
        </Button>
      ) : null}
      <p className="mt-3 text-[0.8rem] text-ink-mute">{hint}</p>
      <input ref={input} type="file" accept={accept} multiple={multiple} onChange={choose} className="sr-only" tabIndex={-1} aria-label="Choose files" />
    </div>
  );
}

/* ------------------------------------------------------------------ library data */

function useLibrary(kind: "image" | "video", pageSize: number, enabled = true) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(4 * 1024 * 1024);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api
        .get<MediaItem[]>(`/api/admin/media?kind=${kind}&page=${page}&pageSize=${pageSize}&q=${encodeURIComponent(search)}`, controller.signal)
        .then((result) => {
          setItems(result.data);
          setTotal(Number(result.meta.total ?? 0));
          if (typeof result.meta.imageLimit === "number") setLimit(result.meta.imageLimit);
          setError("");
        })
        .catch((failure) => {
          if (!(failure instanceof DOMException)) setError(messageOf(failure));
        });
    }, search ? 250 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [kind, page, pageSize, search, enabled, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { items, total, page, setPage, search, setSearch: (value: string) => (setPage(1), setSearch(value)), error, limit, reload };
}

/* ------------------------------------------------------------------ picker */

type PickerProps = { open: boolean; onClose: () => void; onPick: (asset: ImageAsset) => void };

/** The dialog every picture field opens: choose from the library or upload a new one. */
export function MediaPicker({ open, onClose, onPick }: PickerProps) {
  const feedback = useFeedback();
  const library = useLibrary("image", 18, open);
  const [busy, setBusy] = useState(false);

  async function add(files: File[]) {
    const file = files[0];
    if (!file) return;
    setBusy(true);
    try {
      const item = await uploadImage(file, "", library.limit);
      onPick(toAsset(item));
      onClose();
    } catch (failure) {
      feedback.error(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Choose a picture" size="xl">
      <DropZone accept={IMAGE_TYPES.join(",")} busy={busy} onFiles={add} hint={`JPG, PNG or WebP, up to ${formatBytes(library.limit)}. Large photos are resized for the web.`} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="font-display text-[0.98rem] font-semibold text-ink">From the library</p>
        <Input type="search" placeholder="Search pictures" value={library.search} onChange={(event) => library.setSearch(event.target.value)} className="h-9 w-56" aria-label="Search pictures" />
      </div>
      {library.error ? (
        <div className="mt-4">
          <Notice tone="error">{library.error}</Notice>
        </div>
      ) : library.items === null ? (
        <Loading />
      ) : library.items.length === 0 ? (
        <EmptyState icon="image" title={library.search ? "No pictures match" : "No pictures yet"} body={library.search ? "Try a different word." : "Upload one above and it will be kept here for next time."} />
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {library.items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(toAsset(item));
                  onClose();
                }}
                className="group block w-full cursor-pointer overflow-hidden rounded-lg border border-ink/10 bg-mist text-left transition-shadow hover:border-emerald-600 hover:shadow-md"
              >
                <span className="relative block aspect-square">
                  <Image src={item.url} alt={item.alt} fill sizes="160px" className="object-cover" />
                </span>
                <span className="block truncate px-2 py-1.5 text-[0.72rem] text-ink-mute">{item.originalName || "Picture"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="-mx-5 mt-4 sm:-mx-6">
        <Pagination page={library.page} pageSize={18} total={library.total} onPage={library.setPage} />
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ fields */

/** One picture: preview, description for screen readers, replace and remove. */
export function ImageField({ value, onChange, aspect = "aspect-[16/10]" }: { value: ImageAsset | null; onChange: (value: ImageAsset | null) => void; aspect?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {value ? (
        <div className="overflow-hidden rounded-xl border border-ink/10 bg-mist">
          <div className={cn("relative", aspect)}>
            <Image src={value.src} alt={value.alt} fill sizes="(min-width: 1024px) 420px, 92vw" className="object-cover" />
          </div>
          <div className="space-y-3 border-t border-ink/8 bg-white p-3">
            <Input
              value={value.alt}
              onChange={(event) => onChange({ ...value, alt: event.target.value })}
              placeholder="Describe the picture for people who cannot see it"
              aria-label="Picture description"
              maxLength={300}
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon="refresh" onClick={() => setOpen(true)}>
                Replace
              </Button>
              <Button size="sm" variant="ghost" icon="trash" onClick={() => onChange(null)}>
                Remove
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn("flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ink/15 bg-mist/50 text-ink-soft transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800", aspect)}
        >
          <Icon name="image" className="size-7" />
          <span className="text-[0.88rem] font-medium">Choose a picture</span>
        </button>
      )}
      <MediaPicker open={open} onClose={() => setOpen(false)} onPick={onChange} />
    </div>
  );
}

/** Several pictures, in an order the administrator sets. */
export function GalleryField({ value, onChange, max = 24 }: { value: ImageAsset[]; onChange: (value: ImageAsset[]) => void; max?: number }) {
  const [open, setOpen] = useState(false);
  const move = (index: number, by: number) => {
    const next = [...value];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    onChange(next);
  };
  return (
    <div>
      {value.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {value.map((image, index) => (
            <li key={`${image.src}-${index}`} className="overflow-hidden rounded-xl border border-ink/10 bg-white">
              <div className="relative aspect-[4/3] bg-mist">
                <Image src={image.src} alt={image.alt} fill sizes="220px" className="object-cover" />
              </div>
              <div className="p-2">
                <Input
                  value={image.alt}
                  onChange={(event) => onChange(value.map((item, position) => (position === index ? { ...item, alt: event.target.value } : item)))}
                  placeholder="Description"
                  aria-label={`Description of picture ${index + 1}`}
                  className="h-9 text-[0.84rem]"
                  maxLength={300}
                />
                <div className="mt-1 flex items-center justify-between">
                  <span className="flex">
                    <IconButton icon="chevronLeft" label="Move earlier" disabled={index === 0} onClick={() => move(index, -1)} />
                    <IconButton icon="chevronRight" label="Move later" disabled={index === value.length - 1} onClick={() => move(index, 1)} />
                  </span>
                  <IconButton icon="trash" label="Remove picture" tone="danger" onClick={() => onChange(value.filter((_, position) => position !== index))} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {value.length < max ? (
        <Button size="sm" icon="plus" className={value.length ? "mt-3" : undefined} onClick={() => setOpen(true)}>
          Add a picture
        </Button>
      ) : null}
      <MediaPicker open={open} onClose={() => setOpen(false)} onPick={(asset) => onChange([...value, asset])} />
    </div>
  );
}

/** A video file: upload one, or keep the address already set. */
export function VideoFileField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const feedback = useFeedback();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  async function add(files: File[]) {
    const file = files[0];
    if (!file) return;
    setBusy(true);
    setProgress(0);
    try {
      const item = await uploadVideo(file, setProgress);
      onChange(item.url);
      feedback.success("Video uploaded.");
    } catch (failure) {
      feedback.error(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {value ? (
        <div className="overflow-hidden rounded-xl border border-ink/10 bg-ink">
          <video src={value} controls preload="metadata" className="aspect-video w-full">
            <track kind="captions" />
          </video>
        </div>
      ) : null}
      <DropZone accept={VIDEO_TYPES.join(",")} busy={busy} onFiles={add} hint={busy && progress ? `${progress}% sent` : "MP4 or WebM, up to 300 MB."} />
      <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder="Or paste the address of a video file (.mp4 or .webm)" aria-label="Video file address" />
    </div>
  );
}

/* ------------------------------------------------------------------ library page */

export function MediaLibraryPage() {
  const feedback = useFeedback();
  const [kind, setKind] = useState<"image" | "video">("image");
  const library = useLibrary(kind, 24);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [alt, setAlt] = useState("");

  async function add(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    let done = 0;
    for (const file of files.slice(0, 12)) {
      try {
        if (file.type.startsWith("video/")) await uploadVideo(file);
        else await uploadImage(file, "", library.limit);
        done++;
      } catch (failure) {
        feedback.error(`${file.name}: ${messageOf(failure)}`);
      }
    }
    setBusy(false);
    if (done) {
      feedback.success(done === 1 ? "File uploaded." : `${done} files uploaded.`);
      library.reload();
    }
  }

  async function saveAlt() {
    if (!editing) return;
    try {
      await api.patch(`/api/admin/media/${editing.id}`, { alt });
      feedback.success("Description saved.");
      setEditing(null);
      library.reload();
    } catch (failure) {
      feedback.error(messageOf(failure));
    }
  }

  async function remove(item: MediaItem) {
    if (!(await feedback.confirm({ title: "Delete this file?", body: "It is removed from storage and cannot be brought back.", confirmLabel: "Delete", danger: true }))) return;
    try {
      await api.delete(`/api/admin/media/${item.id}`);
    } catch (failure) {
      // still in use somewhere: say where, and let the administrator decide
      if (failure instanceof ApiError && failure.status === 409) {
        if (!(await feedback.confirm({ title: "This file is still in use", body: `${failure.message} The page using it will show a gap until you choose another picture there.`, confirmLabel: "Delete anyway", danger: true }))) return;
        try {
          await api.delete(`/api/admin/media/${item.id}?force=1`);
        } catch (second) {
          feedback.error(messageOf(second));
          return;
        }
      } else {
        feedback.error(messageOf(failure));
        return;
      }
    }
    feedback.success("File deleted.");
    setEditing(null);
    library.reload();
  }

  return (
    <>
      <PageHeader title="Media library" description="Every picture and video uploaded to the website. Files added here can be chosen from any picture field." crumbs={[{ label: "Media library" }]} />
      <DropZone
        accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(",")}
        multiple
        busy={busy}
        onFiles={add}
        hint={`Pictures: JPG, PNG or WebP, up to ${formatBytes(library.limit)} each. Videos: MP4 or WebM, up to 300 MB.`}
      />

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/8 px-5 py-3.5">
          <div role="tablist" className="flex rounded-lg bg-mist p-1">
            {(["image", "video"] as const).map((option) => (
              <button
                key={option}
                role="tab"
                type="button"
                aria-selected={kind === option}
                onClick={() => {
                  setKind(option);
                  library.setPage(1);
                }}
                className={cn("cursor-pointer rounded-md px-3.5 py-1.5 text-[0.86rem] font-medium transition-colors", kind === option ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink")}
              >
                {option === "image" ? "Pictures" : "Videos"}
              </button>
            ))}
          </div>
          <Input type="search" placeholder="Search by file name or description" value={library.search} onChange={(event) => library.setSearch(event.target.value)} className="h-9 w-full sm:w-72" aria-label="Search the library" />
        </div>

        {library.error ? (
          <div className="p-5">
            <Notice tone="error">{library.error}</Notice>
          </div>
        ) : library.items === null ? (
          <Loading />
        ) : library.items.length === 0 ? (
          <EmptyState icon={kind === "image" ? "image" : "video"} title={library.search ? "Nothing matches" : kind === "image" ? "No pictures yet" : "No videos yet"} body={library.search ? "Try a different word." : "Upload files above and they will appear here."} />
        ) : (
          <ul className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {library.items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(item);
                    setAlt(item.alt);
                  }}
                  className="block w-full cursor-pointer overflow-hidden rounded-xl border border-ink/10 bg-white text-left transition-shadow hover:border-emerald-600 hover:shadow-md"
                >
                  <span className="relative grid aspect-square place-items-center bg-mist">
                    {item.kind === "image" ? <Image src={item.url} alt={item.alt} fill sizes="220px" className="object-cover" /> : <Icon name="video" className="size-9 text-emerald-700" />}
                  </span>
                  <span className="block px-3 py-2">
                    <span className="block truncate text-[0.8rem] font-medium text-ink">{item.originalName || (item.kind === "image" ? "Picture" : "Video")}</span>
                    <span className="mt-0.5 block text-[0.72rem] text-ink-mute">
                      {formatBytes(item.size)}
                      {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={library.page} pageSize={24} total={library.total} onPage={library.setPage} />
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="File details"
        size="lg"
        footer={
          editing ? (
            <>
              <Button variant="ghost" icon="trash" onClick={() => remove(editing)} className="mr-auto text-alert hover:bg-alert-soft hover:text-alert">
                Delete
              </Button>
              <Button onClick={() => setEditing(null)}>Close</Button>
              {editing.kind === "image" ? (
                <Button variant="primary" onClick={saveAlt}>
                  Save description
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {editing ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-ink/10 bg-mist">
              {editing.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element -- shown whole, at its own proportions
                <img src={editing.url} alt={editing.alt} className="h-auto w-full" />
              ) : (
                <video src={editing.url} controls preload="metadata" className="aspect-video w-full bg-ink">
                  <track kind="captions" />
                </video>
              )}
            </div>
            <div className="space-y-4">
              <dl className="space-y-2 text-[0.86rem]">
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-mute">File</dt>
                  <dd className="truncate text-ink">{editing.originalName || "Unnamed"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-mute">Type</dt>
                  <dd>
                    <Badge>{editing.mime}</Badge>
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-mute">Size</dt>
                  <dd className="text-ink">
                    {formatBytes(editing.size)}
                    {editing.width && editing.height ? ` · ${editing.width}×${editing.height}px` : ""}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-mute">Uploaded</dt>
                  <dd className="text-ink">{formatDate(editing.createdAt)}</dd>
                </div>
              </dl>
              {editing.kind === "image" ? (
                <Field label="Description" htmlFor="media-alt" hint="Read aloud by screen readers. Used when the picture is next chosen for a page.">
                  <Input id="media-alt" value={alt} onChange={(event) => setAlt(event.target.value)} maxLength={300} />
                </Field>
              ) : null}
              <Field label="Address" htmlFor="media-url">
                <Input id="media-url" readOnly value={editing.url} onFocus={(event) => event.target.select()} />
              </Field>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
