/**
 * A tiny history-based router.
 *
 * Next.js's router (push/replace/back/forward, usePathname, useParams) is
 * replaced by this module so client code keeps importing it from
 * `next/navigation` via the tsconfig path aliases. Navigation goes through
 * `history.pushState`/`replaceState`, which keeps the browser URL in sync
 * without a full reload.
 */

import { useSyncExternalStore } from "react";

/** Paths that carry a route parameter, e.g. "/cases/:id". */
const PARAM_ROUTES: { pattern: RegExp; keys: string[] }[] = [
  { pattern: /^\/cases\/([^/]+)$/, keys: ["id"] },
];

let currentPath =
  typeof window === "undefined" ? "/" : window.location.pathname;

const listeners = new Set<() => void>();

function setPath(path: string): void {
  currentPath = path;
  listeners.forEach(listener => listener());
}

/** Change the route. External callers use navigate(); hooks read currentPath. */
export function setRoute(path: string, replace = false): void {
  if (replace) {
    window.history.replaceState(null, "", path);
  } else {
    window.history.pushState(null, "", path);
  }
  setPath(path);
}

/** Navigate to an internal path. */
export function navigate(path: string, replace = false): void {
  setRoute(path, replace);
}

/** Subscribe to route changes. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current pathname. */
export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => currentPath);
}

/** Match the current path against the known routes and extract parameters. */
export function useParams(): Record<string, string> {
  const path = usePathname();
  for (const route of PARAM_ROUTES) {
    const match = path.match(route.pattern);
    if (match) {
      const params: Record<string, string> = {};
      route.keys.forEach((key, index) => {
        params[key] = decodeURIComponent(match[index + 1]);
      });
      return params;
    }
  }
  return {};
}

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => setPath(window.location.pathname));
}
