import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  BellIcon,
  CheckIcon,
  LogOutIcon,
  type LucideIcon,
  MonitorIcon,
  MoonIcon,
  MoreVerticalIcon,
  PaletteIcon,
  SunIcon,
  UserIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";

import DebugDialog from "#/components/debug-dialog";
import { NotificationBell } from "#/components/notification-bell";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "#/components/ui/sidebar";
import { TooltipProvider } from "#/components/ui/tooltip";
import { useAuth } from "#/lib/providers/auth";
import { useServer } from "#/lib/providers/server";
import type { UserProfileResponse } from "#/lib/server/user";

export type NavigationItem = { href: string; icon: LucideIcon; label: string };

type ShellProps = {
  children: ReactNode;
  items: NavigationItem[];
  /** Names the area under the logo, such as "Administration". */
  label: string;
  /** Leads from this area to the other one, for people who can use both. */
  switchTo?: NavigationItem;
};

const themes = [
  { icon: SunIcon, label: "Light", value: "light" },
  { icon: MoonIcon, label: "Dark", value: "dark" },
  { icon: MonitorIcon, label: "System", value: "system" },
];

/** Finds the most specific item for a path, so "Find Users" does not also mark "Community". */
function getActiveItem(items: NavigationItem[], path: string) {
  return items
    .filter(({ href }) => path === href || path.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

function AccountSummary({ email, profile }: { email?: string; profile: UserProfileResponse | null }) {
  const name = profile?.displayName || email;

  return (
    <>
      <Avatar>
        {profile?.avatarId && <AvatarImage alt="" src={`/assets/${profile.avatarId}/view`} />}
        <AvatarFallback>{name?.charAt(0).toUpperCase()}</AvatarFallback>
      </Avatar>
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{name}</span>
        <span className="truncate text-xs text-muted-foreground">{email}</span>
      </div>
    </>
  );
}

function ShellLayout({ children, items, label, switchTo }: ShellProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  const { claims, logout } = useAuth();
  const { api } = useServer();
  const { setTheme, theme } = useTheme();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const active = getActiveItem(items, pathname);

  useEffect(() => {
    let isCurrent = true;
    api.user
      .getProfile()
      .then((result) => isCurrent && setProfile(result))
      .catch((error) => console.error("Failed to load the profile:", error));
    return () => {
      isCurrent = false;
    };
  }, [api.user]);

  // The menu covers the page on a phone, so it closes once it has led somewhere.
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);

  const handleLogout = async () => {
    try {
      await logout();
      void navigate({ to: "/" });
    } catch {
      toast.error("Could not sign you out. Please try again.");
    }
  };

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader role="banner">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild size="lg">
                <Link to="/">
                  <div className="flex aspect-square size-8 items-center justify-center">
                    <img alt="" className="size-7" src="/icon.png" />
                  </div>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-extrabold tracking-tight">Printly</span>
                    <span className="truncate text-xs text-muted-foreground">{label}</span>
                  </div>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <nav aria-label={label}>
                <SidebarMenu>
                  {items.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild isActive={item === active} tooltip={item.label}>
                        <Link aria-current={item === active ? "page" : undefined} to={item.href}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </nav>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton
                    aria-label="Account Menu"
                    className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                    size="lg"
                  >
                    <AccountSummary email={claims?.email} profile={profile} />
                    <MoreVerticalIcon className="ml-auto" />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
                  side={isMobile ? "top" : "right"}
                  sideOffset={4}
                >
                  <DropdownMenuLabel className="flex items-center gap-2 px-1 py-1.5 font-normal text-foreground">
                    <AccountSummary email={claims?.email} profile={profile} />
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {switchTo && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link to={switchTo.href}>
                          <switchTo.icon />
                          {switchTo.label}
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuGroup>
                    <DropdownMenuItem asChild>
                      <Link to="/account">
                        <UserIcon />
                        Account
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/notifications">
                        <BellIcon />
                        Notifications
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        <PaletteIcon />
                        Theme
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent>
                        {themes.map((item) => (
                          <DropdownMenuItem key={item.value} onClick={() => setTheme(item.value)}>
                            <item.icon />
                            {item.label}
                            {theme === item.value && <CheckIcon aria-label="Selected" className="ml-auto" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </DropdownMenuGroup>
                  <DebugDialog />
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOutIcon />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="h-svh min-w-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-sidebar px-4">
          <SidebarTrigger className="-ml-1" />
          <span className="truncate text-sm font-medium md:hidden">{active?.label}</span>
          <NotificationBell className="ml-auto" />
        </header>
        <div className="min-h-0 flex-1 overflow-auto p-4 [view-transition-name:content] has-data-full-bleed:overflow-hidden has-data-full-bleed:p-0! md:p-6 lg:p-8">
          {children}
        </div>
      </SidebarInset>
    </>
  );
}

/** Frames a signed-in area with its sidebar, account menu, and notifications. */
export function AppShell(props: ShellProps) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <ShellLayout {...props} />
      </SidebarProvider>
    </TooltipProvider>
  );
}
