import { AdminShell } from "@/admin/shell";

/** Every screen inside the panel: navigation, top bar, and the signed-in check. */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
