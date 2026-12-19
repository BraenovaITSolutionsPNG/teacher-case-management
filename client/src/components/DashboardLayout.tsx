import { useAuth } from "@/_core/hooks/useAuth";
import { OrganisationLogos } from "@/components/OrganisationLogos";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/useMobile";
import { useRouteNavigate } from "@/hooks/useRouteNavigate";
import {
  BookOpen,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  Loader2,
  LogOut,
  PanelLeft,
  Search,
  Settings,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";
import { can, canAny, dashboardFor, type Capability } from "@shared/access";
import type { DashboardVariant } from "@shared/access";
import type { Role } from "@shared/roles";
import { ROLE_LABELS } from "@shared/roles";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "./ui/command";
import { cn } from "@/lib/utils";

type MenuItem = {
  icon: typeof LayoutDashboard;
  label: string;
  path: string;
  description?: string;
  requires?: Capability;
  requiresAny?: readonly Capability[];
  hiddenFor?: readonly DashboardVariant[];
};

type MenuSection = {
  label: string;
  items: MenuItem[];
};

const menuSections: MenuSection[] = [
  {
    label: "Workspace",
    items: [
      { icon: LayoutDashboard, label: "Overview", path: "/", description: "Dashboard and monitoring" },
      { icon: ClipboardList, label: "Case register", path: "/cases", hiddenFor: ["director"], description: "All matters" },
      { icon: FilePlus2, label: "Register matter", path: "/cases/new", requires: "matter:register", hiddenFor: ["director"], description: "Create a new case" },
      { icon: ShieldCheck, label: "Reports", path: "/reports", requires: "report:view", description: "Briefs and compliance" },
    ],
  },
  {
    label: "System",
    items: [
      { icon: Settings, label: "Settings", path: "/settings", description: "Account and preferences" },
      {
        icon: Wrench,
        label: "Administration",
        path: "/admin",
        description: "Users and platform controls",
        requiresAny: ["platform:users", "platform:oversight", "platform:audit", "platform:stats"],
      },
      { icon: BookOpen, label: "Guide", path: "/guide", description: "How to use the platform" },
    ],
  },
];

function permittedSections(role: Role | undefined): MenuSection[] {
  const variant = dashboardFor(role);
  return menuSections
    .map(section => ({
      ...section,
      items: section.items.filter(item => {
        if (item.hiddenFor?.includes(variant)) return false;
        if (item.requiresAny) return canAny(role, item.requiresAny);
        return !item.requires || can(role, item.requires);
      }),
    }))
    .filter(section => section.items.length > 0);
}

function permittedItems(role: Role | undefined) {
  return permittedSections(role).flatMap(section => section.items);
}

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 280;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The sidebar width is remembered per browser.
  //
  // The stored value is restored in an effect, not in a `useState` initializer,
  // and the `typeof window` guard that used to be there was not what it looked
  // like: an initializer runs on the server *and* on the browser's hydration
  // render, so the guard separated "server" from "client" without separating
  // "first render" from "after mount". The server emitted
  // `--sidebar-width:280px` and the hydration render emitted the officer's saved
  // width, React 19 failed hydration on that style attribute and re-rendered the
  // tree-on every page load, for every officer who had ever resized the
  // sidebar. It is also an impure render, reading storage during render.
  //
  // Restoring after mount makes the first client render match the server's and
  // the stored width appear immediately afterwards, which is what the comment
  // here used to claim happened. The width is a layout preference, so the
  // one-frame default costs nothing.
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);

  // Whether the stored width has been read yet.
  //
  // The write effect below runs on the same commit as the restore, so without
  // this it would persist `DEFAULT_WIDTH` straight over the stored value before
  // the restore's state update had been applied. State rather than a ref so the
  // write effect cannot observe the flag until a render has happened.
  const [widthRestored, setWidthRestored] = useState(false);

  const { loading, user, signingOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_WIDTH_KEY);
      const parsed = saved ? parseInt(saved, 10) : NaN;
      if (Number.isFinite(parsed)) setSidebarWidth(parsed);
    } catch {
      // Storage unavailable: the width is simply not remembered.
    }
    setWidthRestored(true);
  }, []);

  useEffect(() => {
    // Never before the restore has run-see `widthRestored`.
    if (!widthRestored) return;
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
    } catch {
      // Storage unavailable: the width simply is not remembered.
    }
  }, [sidebarWidth, widthRestored]);

  // A signed-out officer is sent to the sign-in page rather than shown a second
  // one here. This used to render its own "Sign in to continue" panel with a
  // button that called `startLogin()`-which meant there were two different
  // sign-in screens, and neither could reach the username/password form: the
  // button threw whenever the identity provider was unconfigured. One sign-in
  // page, at /login, is the only place credentials are entered.
  useEffect(() => {
    if (loading || user) return;
    // Plain `/login`, deliberately: the officer lands on the overview when they
    // sign back in, rather than on whatever they were looking at when their
    // session lapsed. See `LANDING_PATH`.
    router.replace("/login");
  }, [loading, user, router]);

  if (loading && !signingOut) {
    // Not while signing out. `loading` folds the sign-out mutation in, and the
    // skeleton it would show is a page of grey boxes for a page the officer has
    // just asked to leave-which is exactly what `signingOut` exists to let a
    // screen distinguish, and exactly the thing the platform's own loader,
    // already covering the viewport at this point, is there to replace.
    return <DashboardLayoutSkeleton />;
  }

  if (!user) {
    // The redirect above is already in flight; this is what it looks like for
    // the moment before the route changes.
    return (
      // Announced, because this is the platform telling an officer their session
      // has ended rather than the screen simply failing to draw-and because it
      // can sit here for as long as the redirect takes, which is exactly the
      // sort of wait that needs saying out loud.
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen items-center justify-center"
      >
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Taking you to the sign-in page…
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
}: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const location = usePathname();
  const navigate = useRouteNavigate();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const sections = permittedSections(user?.role);
  const permitted = sections.flatMap(s => s.items);
  const activeMenuItem = permitted.find(item => item.path === location);
  const isMobile = useIsMobile();
  const roleLabel = user?.role ? ROLE_LABELS[user.role as Role] ?? user.role : "Officer";

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="icon"
          className="border-r border-slate-200/80 bg-white text-slate-900"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-auto gap-0 border-b border-slate-200/80 px-3 py-3">
            <div className="flex items-center gap-3">
              <button
                onClick={toggleSidebar}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
              {!isCollapsed ? (
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-800">
                    TSC Papua New Guinea
                  </p>
                  <p className="truncate text-sm font-semibold tracking-tight text-slate-900">
                    Provincial Matters
                  </p>
                </div>
              ) : null}
            </div>
            {!isCollapsed ? (
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-2" aria-label="Organisation logos">
                <OrganisationLogos markClassName="h-9 flex-1" />
              </div>
            ) : null}
          </SidebarHeader>

          <SidebarContent className="gap-0 px-2 py-3">
            {sections.map(section => (
              <div key={section.label} className="mb-4 last:mb-0">
                {!isCollapsed ? (
                  <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    {section.label}
                  </p>
                ) : null}
                <SidebarMenu className="gap-1">
                  {section.items.map(item => {
                    const isActive = location === item.path;
                    return (
                      <SidebarMenuItem key={item.path}>
                        <SidebarMenuButton
                          isActive={isActive}
                          asChild
                          tooltip={item.label}
                          className={cn(
                            "h-10 rounded-md px-3 font-medium text-slate-600 transition-colors duration-fast",
                            "hover:bg-slate-100 hover:text-slate-900",
                            "data-[active=true]:bg-sky-50 data-[active=true]:text-sky-900 data-[active=true]:shadow-[inset_3px_0_0_0_#0369a1]"
                          )}
                        >
                          <Link href={item.path}>
                            <item.icon className={cn("h-4 w-4", isActive ? "text-sky-700" : "text-slate-500")} />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </div>
            ))}
          </SidebarContent>

          <SidebarFooter className="border-t border-slate-200/80 p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex w-full items-center gap-3 rounded-lg border border-transparent px-2 py-2 text-left transition-colors hover:border-slate-200 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
                  <Avatar className="h-9 w-9 shrink-0 border border-slate-200">
                    {user?.avatarKey ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/files/${user.avatarKey}`}
                        alt={user.name ? `${user.name}'s photo` : "Officer photo"}
                        width={36}
                        height={36}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <AvatarFallback className="bg-sky-100 text-xs font-semibold text-sky-800">
                        {user?.name?.charAt(0).toUpperCase() || "U"}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                    <p className="truncate text-sm font-medium leading-none text-slate-900">
                      {user?.name || "-"}
                    </p>
                    <p className="mt-1.5 truncate text-xs text-slate-500">{roleLabel}</p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem asChild>
                  <Link href="/settings" className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 h-full w-1 cursor-col-resize transition-colors hover:bg-sky-200 ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset className="bg-[#f6f9fc]">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-white/85">
          <div className="flex min-w-0 items-center gap-3">
            {isMobile ? <SidebarTrigger className="h-9 w-9 rounded-md border border-slate-200 bg-white" /> : null}
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Case management workspace
              </p>
              <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                {activeMenuItem?.label ?? "Overview"}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setPaletteOpen(true)}
              className="h-9 gap-2 border-slate-200 bg-slate-50 px-3 text-sm text-slate-600 hover:bg-white hover:text-slate-900"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Go to section</span>
              <span className="sm:hidden">Go to</span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 font-sans text-[10px] text-slate-500 md:inline">
                ⌘K
              </kbd>
            </Button>
            <div className="hidden items-center gap-2 border-l border-slate-200 pl-3 md:flex" aria-label="Organisation logos">
              <OrganisationLogos markClassName="h-8 w-10" sizes="40px" width={40} height={32} />
            </div>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </SidebarInset>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={permitted}
        onNavigate={path => {
          setPaletteOpen(false);
          navigate(path);
        }}
      />
    </>
  );
}

/**
 * ⌘K navigation. The list is the same capability-filtered set the sidebar shows,
 * so the two can never disagree about what this officer may open.
 */
function CommandPalette({
  open,
  onOpenChange,
  items,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: { icon: typeof LayoutDashboard; label: string; path: string; description?: string }[];
  onNavigate: (path: string) => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Go to"
      description="Jump to a section of the platform."
      className="sm:max-w-lg"
    >
      <CommandInput placeholder="Type a section name…" />
      <CommandList>
        <CommandEmpty>No matching section.</CommandEmpty>
        <CommandGroup heading="Navigate">
          {items.map(item => (
            <CommandItem
              key={item.path}
              value={`${item.label} ${item.path} ${item.description ?? ""}`}
              onSelect={() => onNavigate(item.path)}
              className="flex items-center gap-3 py-2.5"
            >
              <item.icon className="h-4 w-4 text-slate-500" />
              <div className="min-w-0">
                <p className="text-sm text-slate-900">{item.label}</p>
                {item.description ? <p className="text-xs text-slate-500">{item.description}</p> : null}
              </div>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
