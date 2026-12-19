import {
  navigate,
  setRoute,
  usePathname as usePathnameBase,
  useParams as useParamsBase,
} from "@/lib/router";

export function useRouter() {
  return {
    push: (href: string) => navigate(href),
    replace: (href: string) => setRoute(href, true),
    back: () => window.history.back(),
    forward: () => window.history.forward(),
  };
}

export function usePathname(): string {
  return usePathnameBase();
}

export function useParams<T extends Record<string, unknown>>(): T {
  return useParamsBase() as T;
}

export function redirect(path: string): never {
  setRoute(path, true);
  throw new Error(`REDIRECT:${path}`);
}
