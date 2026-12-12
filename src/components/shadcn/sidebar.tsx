// Adapted from the shadcn Base UI sidebar (base-vega) for the Expo web shell.
import * as React from 'react';
import { Button } from '@base-ui/react/button';
import { Dialog } from '@base-ui/react/dialog';
import { Tooltip } from '@base-ui/react/tooltip';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { PanelLeft, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const DESKTOP_QUERY = '(min-width: 768px)';

type SidebarState = {
  state: 'expanded' | 'collapsed';
  isMobile: boolean;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  toggleSidebar: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
};

const SidebarContext = React.createContext<SidebarState | null>(null);

export function useSidebar() {
  const sidebar = React.useContext(SidebarContext);
  if (!sidebar) throw new Error('SidebarProvider is required.');
  return sidebar;
}

export function SidebarProvider({ className, children, style, ...props }: React.ComponentProps<'div'>) {
  const [open, setOpen] = React.useState(true);
  const [openMobile, setOpenMobile] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const update = () => {
      setIsMobile(!media.matches);
      if (media.matches) setOpenMobile(false);
    };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const toggleSidebar = React.useCallback(() => {
    if (isMobile) setOpenMobile((current) => !current);
    else setOpen((current) => !current);
  }, [isMobile]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || (!event.ctrlKey && !event.metaKey) || event.key !== 'b') return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      toggleSidebar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebar]);

  const context = React.useMemo<SidebarState>(() => ({
    state: open ? 'expanded' : 'collapsed',
    isMobile,
    openMobile,
    setOpenMobile,
    toggleSidebar,
    triggerRef,
  }), [open, isMobile, openMobile, toggleSidebar]);

  return (
    <SidebarContext.Provider value={context}>
      <Tooltip.Provider delay={250}>
        <div
          data-slot="sidebar-wrapper"
          className={cn('flex h-dvh min-h-0 w-full overflow-hidden', className)}
          style={{ '--sidebar-width': '16rem', '--sidebar-width-icon': '3rem', ...style } as React.CSSProperties}
          {...props}
        >
          {children}
        </div>
      </Tooltip.Provider>
    </SidebarContext.Provider>
  );
}

export function Sidebar({ children }: { children: React.ReactNode }) {
  const { isMobile, state, openMobile, setOpenMobile, triggerRef } = useSidebar();

  if (isMobile) {
    return (
      <Dialog.Root open={openMobile} onOpenChange={setOpenMobile}>
        <Dialog.Portal>
          <Dialog.Backdrop
            data-slot="sheet-overlay"
            className="fixed inset-0 z-50 bg-black/50 transition-opacity data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 motion-reduce:transition-none"
          />
          <Dialog.Popup
            data-slot="sidebar"
            data-mobile="true"
            finalFocus={triggerRef}
            className="fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-full flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-lg outline-none transition-transform data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full motion-reduce:transition-none"
          >
            <Dialog.Title className="sr-only">Навигация</Dialog.Title>
            <Dialog.Description className="sr-only">Раздели и услуги в е-Град</Dialog.Description>
            {children}
            <Dialog.Close
              aria-label="Затвори навигацията"
              className="absolute right-3 top-3 inline-flex size-10 items-center justify-center rounded-lg hover:bg-sidebar-accent"
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  return (
    <div
      data-slot="sidebar"
      data-state={state}
      data-collapsible={state === 'collapsed' ? 'icon' : undefined}
      className="group hidden shrink-0 text-sidebar-foreground md:block"
    >
      <div
        data-slot="sidebar-gap"
        className="relative w-[var(--sidebar-width)] transition-[width] duration-200 group-data-[collapsible=icon]:w-[var(--sidebar-width-icon)] motion-reduce:transition-none"
      />
      <div
        data-slot="sidebar-container"
        className="fixed inset-y-0 left-0 z-10 flex h-dvh w-[var(--sidebar-width)] flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 group-data-[collapsible=icon]:w-[var(--sidebar-width-icon)] motion-reduce:transition-none"
      >
        {children}
      </div>
    </div>
  );
}

export function SidebarInset({ className, ...props }: React.ComponentProps<'main'>) {
  return <main data-slot="sidebar-inset" className={cn('relative flex min-w-0 flex-1 flex-col', className)} {...props} />;
}

export function SidebarHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="sidebar-header" className={cn('flex shrink-0 flex-col gap-2 p-2', className)} {...props} />;
}

export function SidebarFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn('shrink-0 border-t border-sidebar-border p-2', className)}
      {...props}
    />
  );
}

export function SidebarContent({ className, ...props }: React.ComponentProps<'nav'>) {
  return <nav data-slot="sidebar-content" className={cn('flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden', className)} {...props} />;
}

export function SidebarGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="sidebar-group" className={cn('relative flex w-full min-w-0 flex-col p-2', className)} {...props} />;
}

export function SidebarGroupLabel({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group-label"
      className={cn('flex h-8 shrink-0 items-center rounded-md px-2 text-xs font-medium text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden', className)}
      {...props}
    />
  );
}

export function SidebarMenu({ className, ...props }: React.ComponentProps<'ul'>) {
  return <ul data-slot="sidebar-menu" className={cn('flex w-full min-w-0 flex-col gap-1', className)} {...props} />;
}

export function SidebarMenuItem({ className, ...props }: React.ComponentProps<'li'>) {
  return <li data-slot="sidebar-menu-item" className={cn('relative', className)} {...props} />;
}

export function SidebarMenuButton({
  render, isActive, tooltip, className, ...props
}: useRender.ComponentProps<'a'> & { isActive: boolean; tooltip: string }) {
  const { state, isMobile } = useSidebar();
  const collapsed = state === 'collapsed' && !isMobile;
  const item = useRender({
    defaultTagName: 'a',
    props: mergeProps<'a'>({
      className: cn(
        'flex h-10 w-full items-center gap-2.5 overflow-hidden rounded-lg px-2.5 text-left text-sm font-medium',
        'ring-sidebar-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        'data-[active]:bg-sidebar-accent data-[active]:font-semibold data-[active]:text-sidebar-accent-foreground',
        'group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0',
        className,
      ),
    }, props),
    render: <Tooltip.Trigger render={render} />,
    state: { slot: 'sidebar-menu-button', sidebar: 'menu-button', active: isActive },
  });

  return (
    <Tooltip.Root disabled={!collapsed}>
      {item}
      <Tooltip.Portal>
        <Tooltip.Positioner side="right" sideOffset={8} className="z-50">
          <Tooltip.Popup data-slot="tooltip-content" className="rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium text-background">
            {tooltip}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function SidebarTrigger({ className }: { className?: string }) {
  const { triggerRef, state, isMobile, openMobile, toggleSidebar } = useSidebar();
  const expanded = isMobile ? openMobile : state === 'expanded';
  const label = isMobile ? 'Отвори навигацията' : expanded ? 'Свий навигацията' : 'Разгъни навигацията';

  return (
    <Button
      ref={triggerRef}
      type="button"
      data-slot="sidebar-trigger"
      aria-label={label}
      aria-expanded={expanded}
      aria-haspopup={isMobile ? 'dialog' : undefined}
      title={label}
      onClick={toggleSidebar}
      className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-sidebar-border bg-white hover:bg-sidebar-accent', className)}
    >
      <PanelLeft size={19} aria-hidden="true" />
    </Button>
  );
}
