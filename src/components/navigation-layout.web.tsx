import type { ComponentProps } from 'react';
import { Link, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Menu } from '@base-ui/react/menu';
import { CircleUserRound, ChevronsUpDown } from 'lucide-react';
import { cn } from '../lib/utils';
import { BrandMark } from './brand-mark';
import { MAIN_NAV, MORE_NAV, isCurrentPath, type NavigationLayoutProps, type NavItem } from './nav-items';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from './shadcn/sidebar';

export function NavigationLayout({ children, account }: NavigationLayoutProps) {
  return (
    <SidebarProvider>
      <AppSidebar account={account} />
      <SidebarInset className="bg-white">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        <MobileSidebarTrigger />
      </SidebarInset>
    </SidebarProvider>
  );
}

function MobileSidebarTrigger() {
  const { isMobile } = useSidebar();
  if (!isMobile) return null;

  return <SidebarTrigger className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-20 size-11 shadow-sm" />;
}

function AppSidebar({ account }: Pick<NavigationLayoutProps, 'account'>) {
  const { isMobile, state } = useSidebar();
  const collapsed = state === 'collapsed' && !isMobile;

  return (
    <Sidebar>
      <SidebarHeader
        className={cn(
          'h-16 flex-row items-center justify-between border-b border-sidebar-border px-3',
          collapsed && 'justify-center px-0',
        )}
      >
        {!collapsed ? <BrandMark /> : null}
        {!isMobile ? <SidebarTrigger className={collapsed ? 'size-8' : undefined} /> : null}
      </SidebarHeader>
      <SidebarContent aria-label="Основна навигация" className="gap-2 py-2">
        <NavGroup items={MAIN_NAV} />
        <NavGroup items={MORE_NAV} title="Градски услуги" />
      </SidebarContent>
      <SidebarFooter className="pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <ProfileMenu account={account} />
      </SidebarFooter>
    </Sidebar>
  );
}

function ProfileMenu({ account }: Pick<NavigationLayoutProps, 'account'>) {
  const pathname = usePathname();
  const { isMobile, state, setOpenMobile } = useSidebar();
  const collapsed = state === 'collapsed' && !isMobile;
  const active = pathname === '/profile';

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={`Профил на ${account.name}`}
        title={account.name}
        className={cn(
          'flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-sidebar-accent data-[popup-open]:bg-sidebar-accent',
          active && 'bg-sidebar-accent',
          collapsed && 'justify-center px-0',
        )}
      >
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-field text-xs font-semibold text-brand-ink">
          {account.initials || <CircleUserRound size={18} />}
        </span>
        {!collapsed ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-brand-ink">{account.name}</span>
              {account.city ? <span className="block truncate text-xs text-brand-slate">{account.city}</span> : null}
            </span>
            <ChevronsUpDown size={16} aria-hidden="true" className="shrink-0 text-brand-slate" />
          </>
        ) : null}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side={collapsed ? 'right' : 'top'} align="start" sideOffset={6} className="z-[60]">
          <Menu.Popup
            data-slot="profile-menu"
            aria-label="Меню на профила"
            className="min-w-40 rounded-lg border border-sidebar-border bg-white p-1 shadow-md outline-none"
          >
            <Menu.LinkItem
              render={<NavLink href="/profile" />}
              closeOnClick
              onClick={(event) => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setOpenMobile(false);
              }}
              aria-current={active ? 'page' : undefined}
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-brand-ink outline-none data-[highlighted]:bg-sidebar-accent"
            >
              <CircleUserRound size={16} aria-hidden="true" />
              Профил
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function NavGroup({ items, title }: { items: NavItem[]; title?: string }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarGroup>
      {title ? <SidebarGroupLabel className="uppercase tracking-wide">{title}</SidebarGroupLabel> : null}
      <SidebarMenu>
        {items.map((item) => {
          const active = isCurrentPath(pathname, item.path);
          return (
            <SidebarMenuItem key={item.path}>
              <SidebarMenuButton
                render={<NavLink href={item.path} />}
                isActive={active}
                tooltip={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={(event) => {
                  if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setOpenMobile(false);
                }}
              >
                <div aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center">
                  <Ionicons name={item.icon} size={19} color="currentColor" />
                </div>
                <span className="truncate group-data-[collapsible=icon]:sr-only">{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}

function NavLink({ href, ...props }: ComponentProps<'a'> & { href: NavItem['path'] }) {
  return <Link href={href} asChild><a {...props} /></Link>;
}
