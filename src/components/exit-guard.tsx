"use client";

import { AlertTriangle, LogOut, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

const DEFAULT_MESSAGE =
  "Ada perubahan yang belum tersimpan atau permintaan kelulusan yang belum dikirim. Jika keluar sekarang, perubahan tersebut dapat hilang atau tidak terkirim ke Supervisor Departemen, HRD, & General Manager.";

interface GuardState {
  dirty: boolean;
  message: string;
}

interface GuardContextValue {
  setGuard: (state: GuardState) => void;
}

const ExitGuardContext = createContext<GuardContextValue | null>(null);

export function ExitGuardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [guard, setGuard] = useState<GuardState>({ dirty: false, message: DEFAULT_MESSAGE });
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const guardRef = useRef(guard);

  useEffect(() => {
    guardRef.current = guard;
  }, [guard]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!guardRef.current.dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!guardRef.current.dirty) return;
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.hasAttribute("download") || anchor.getAttribute("target") === "_blank") return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      event.preventDefault();
      event.stopPropagation();
      setPendingHref(`${url.pathname}${url.search}${url.hash}`);
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  const stay = useCallback(() => setPendingHref(null), []);

  const leave = useCallback(() => {
    const href = pendingHref;
    setPendingHref(null);
    if (!href) return;
    guardRef.current = { dirty: false, message: DEFAULT_MESSAGE };
    setGuard({ dirty: false, message: DEFAULT_MESSAGE });
    if (href.startsWith("/api/")) {
      window.location.href = href;
    } else {
      router.push(href);
    }
  }, [pendingHref, router]);

  const value = useMemo(() => ({ setGuard }), []);

  return (
    <ExitGuardContext.Provider value={value}>
      {children}
      {pendingHref ? (
        <div
          className="no-print fixed inset-0 z-[80] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-guard-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <button
                type="button"
                onClick={stay}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface hover:text-ink"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 id="exit-guard-title" className="mt-4 text-lg font-bold text-navy">
              Perubahan belum tersimpan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{guard.message || DEFAULT_MESSAGE}</p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={stay} className="btn-secondary">
                Tetap di Halaman
              </button>
              <button type="button" onClick={leave} className="btn-danger">
                <LogOut className="h-4 w-4" strokeWidth={1.8} />
                Tinggalkan Halaman
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ExitGuardContext.Provider>
  );
}

export function useExitGuard(dirty: boolean, message?: string): void {
  const context = useContext(ExitGuardContext);
  const setGuard = context?.setGuard;

  useEffect(() => {
    if (!setGuard) return;
    setGuard({ dirty, message: message || DEFAULT_MESSAGE });
    return () => {
      setGuard({ dirty: false, message: DEFAULT_MESSAGE });
    };
  }, [dirty, message, setGuard]);
}
