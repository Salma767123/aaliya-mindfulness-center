"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "./api";
import { Loading } from "./ui";

export type AdminUser = { id: string; email: string; name: string };

type SessionValue = { user: AdminUser; setUser: (user: AdminUser) => void; signOut: () => Promise<void> };

const SessionContext = createContext<SessionValue | null>(null);

export function useAdmin(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useAdmin must be used inside the admin panel.");
  return value;
}

/**
 * Shows the panel only to a signed-in administrator. It asks the server who is
 * signed in; with no session the API client sends the browser to the sign-in page.
 * (This is for the screen only. The data is protected on the server, route by route.)
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [failed, setFailed] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get<{ user: AdminUser }>("/api/auth/me")
      .then((result) => active && setUser(result.data.user))
      .catch((error) => {
        // a 401 is already on its way to the sign-in page
        if (active && !(error instanceof ApiError && error.status === 401)) setFailed(error instanceof Error ? error.message : "Could not load the admin panel.");
      });
    return () => {
      active = false;
    };
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
    } finally {
      // a full page load, so nothing from the signed-in panel is left in memory
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/admin/login");
    }
  }, []);

  if (failed) {
    return (
      <div className="grid min-h-svh place-items-center bg-mist p-6 text-center">
        <div>
          <p className="font-display text-xl font-semibold text-ink">The admin panel could not be loaded</p>
          <p className="mt-2 max-w-md text-[0.92rem] text-ink-soft">{failed}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-5 cursor-pointer rounded-lg bg-emerald-700 px-4 py-2.5 text-[0.9rem] font-medium text-white hover:bg-emerald-800">
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="grid min-h-svh place-items-center bg-mist">
        <Loading label="Opening the admin panel" />
      </div>
    );
  }
  return <SessionContext value={{ user, setUser, signOut }}>{children}</SessionContext>;
}
