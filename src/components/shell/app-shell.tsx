"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Settings,
  ShieldCheck,
  Ticket,
  UserCog,
  UserRound,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { hadSession, useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { PERMISSIONS } from "@/lib/types";
import { Avatar, cn, IconButton } from "@/components/ui/core";
import { Menu, MenuItem } from "@/components/ui/menu";
import { Splash } from "@/components/ui/splash";
import { NotificationBell } from "./notification-bell";
import { PreferenceToggles } from "./preferences";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown only to users holding this permission. */
  permission?: string;
  /** Shown only to users without the permission (their personal counterpart of a manager page). */
  unlessPermission?: string;
}

const navItems: NavItem[] = [
  { href: "/dashboard", label: "nav.dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "nav.tasks", icon: ClipboardList },
  { href: "/tickets", label: "nav.tickets", icon: Ticket },
  { href: "/reports", label: "nav.reports", icon: BarChart3 },
  { href: "/employees", label: "nav.employees", icon: UsersRound, permission: PERMISSIONS.employeesReadAll },
  { href: "/profile", label: "nav.myProfile", icon: UserRound, unlessPermission: PERMISSIONS.employeesReadAll },
  { href: "/users", label: "nav.users", icon: UserCog, permission: PERMISSIONS.usersManage },
  { href: "/activity", label: "nav.activity", icon: Activity },
  { href: "/settings", label: "nav.settings", icon: Settings, permission: PERMISSIONS.settingsManage },
];

const collapsedKey = "its.sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { status, user, can, logout } = useAuth();
  const { t, dir } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(hadSession() ? "/login?expired=1" : "/login");
    } else if (user?.mustChangePassword) {
      router.replace("/change-password");
    }
  }, [status, user, router]);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(collapsedKey) === "1");
    } catch {
      // Storage unavailable: start expanded.
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (status !== "authenticated" || !user || user.mustChangePassword) return <Splash />;

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(collapsedKey, next ? "1" : "0");
    } catch {
      // Not saved: lasts for this visit.
    }
  };

  const items = navItems.filter(
    (item) => (!item.permission || can(item.permission)) && (!item.unlessPermission || !can(item.unlessPermission)),
  );
  // In RTL the sidebar is on the right, so "collapse" points the other way.
  const collapseTowardsStart = dir === "rtl" ? ChevronsRight : ChevronsLeft;
  const expandTowardsEnd = dir === "rtl" ? ChevronsLeft : ChevronsRight;

  const nav = (compact: boolean) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label={t("nav.menu")}>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            title={compact ? t(item.label) : undefined}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
              compact && "justify-center px-0",
              active ? "bg-primary text-primary-fg" : "text-muted hover:bg-neutral-soft hover:text-fg",
            )}
          >
            <Icon className="size-[18px] shrink-0" aria-hidden />
            {compact ? <span className="sr-only">{t(item.label)}</span> : <span className="truncate">{t(item.label)}</span>}
          </Link>
        );
      })}
    </nav>
  );

  const brand = (compact: boolean) => (
    <Link href="/dashboard" className={cn("flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4", compact && "justify-center px-0")}>
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-fg">
        <ShieldCheck className="size-[18px]" aria-hidden />
      </span>
      {compact ? null : <span className="truncate text-sm font-semibold tracking-tight">{t("app.name")}</span>}
    </Link>
  );

  return (
    <div className="min-h-dvh bg-bg">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 start-0 z-30 hidden flex-col border-e border-line bg-surface transition-[width] duration-200 lg:flex",
          collapsed ? "w-[72px]" : "w-64",
        )}
      >
        {brand(collapsed)}
        {nav(collapsed)}
        <div className={cn("border-t border-line p-3", collapsed && "flex justify-center")}>
          <IconButton
            label={collapsed ? t("nav.expand") : t("nav.collapse")}
            icon={collapsed ? expandTowardsEnd : collapseTowardsStart}
            onClick={toggleCollapsed}
          />
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label={t("common.close")} className="absolute inset-0 bg-black/45" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] animate-fade flex-col border-e border-line bg-surface">
            <div className="flex items-center justify-between pe-2">
              <div className="min-w-0 flex-1">{brand(false)}</div>
              <IconButton label={t("common.close")} icon={X} onClick={() => setMobileOpen(false)} />
            </div>
            {nav(false)}
          </aside>
        </div>
      ) : null}

      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200", collapsed ? "lg:ps-[72px]" : "lg:ps-64")}>
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-line bg-surface/90 px-3 backdrop-blur sm:px-5">
          <IconButton label={t("nav.menu")} icon={MenuIcon} className="lg:hidden" onClick={() => setMobileOpen(true)} />
          <div className="flex-1" />
          <PreferenceToggles />
          <NotificationBell />
          <Menu
            trigger={(props) => (
              <button
                type="button"
                {...props}
                aria-label={t("topbar.account")}
                className="ms-1 flex items-center gap-2 rounded-lg p-1 pe-2 transition-colors hover:bg-neutral-soft"
              >
                <Avatar name={user.fullName} size="sm" />
                <span className="hidden max-w-40 text-start sm:block">
                  <span className="block truncate text-sm font-medium leading-tight">{user.fullName}</span>
                  <span className="block truncate text-[11px] leading-tight text-muted">{t(`roles.${user.role}`)}</span>
                </span>
              </button>
            )}
          >
            {(close) => {
              const go = (href: string) => () => {
                close();
                router.push(href);
              };
              return (
                <>
                  <div className="border-b border-line px-2.5 pb-2 pt-1 sm:hidden">
                    <p className="truncate text-sm font-medium">{user.fullName}</p>
                    <p className="truncate text-xs text-muted">{t(`roles.${user.role}`)}</p>
                  </div>
                  <MenuItem icon={UserRound} onClick={go("/profile")}>
                    {t("nav.profile")}
                  </MenuItem>
                  <MenuItem icon={KeyRound} onClick={go("/change-password")}>
                    {t("topbar.changePassword")}
                  </MenuItem>
                  <MenuItem icon={Users} onClick={go("/login?switch=1")}>
                    {t("topbar.switchUser")}
                  </MenuItem>
                  <MenuItem
                    icon={LogOut}
                    danger
                    onClick={() => {
                      close();
                      void logout();
                    }}
                  >
                    {t("topbar.logout")}
                  </MenuItem>
                </>
              );
            }}
          </Menu>
        </header>

        {/* Keyed by user: after "Switch user" every page starts fresh instead of keeping the last person's filters. */}
        <main key={user.id} className="mx-auto w-full max-w-[1400px] flex-1 px-3 py-5 sm:px-5 lg:px-7">
          {children}
        </main>
      </div>
    </div>
  );
}
