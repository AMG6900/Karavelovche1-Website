import { useRef } from 'react';
import type { PanelDialogProps } from './types';
import { Dialog, DialogContent, DialogTitle } from '../shadcn/dialog';
import { cn } from '../../lib/utils';

export function PanelDialog({ open, onClose, title, width = 'normal', children }: PanelDialogProps) {
  const trigger = useRef<HTMLElement | null>(null);
  const sidebar = width === 'sidebar';

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          if (trigger.current?.isConnected) {
            event.preventDefault();
            trigger.current.focus();
          }
        }}
        className={cn(
          'flex flex-col gap-0 overflow-hidden rounded-xl border-brand-border p-0',
          sidebar
            ? 'left-0 top-0 h-dvh w-[min(19rem,100vw)] max-w-none translate-x-0 translate-y-0 rounded-none'
            : 'max-h-[calc(100dvh-2rem)] w-[calc(100%_-_2rem)]',
          width === 'normal' && 'max-w-md',
          width === 'wide' && 'max-w-xl',
        )}
      >
        <DialogTitle className="border-b border-brand-border px-5 py-5 pr-14 leading-normal text-brand-ink">
          {title}
        </DialogTitle>
        <div className={cn('flex min-h-0 flex-col overflow-y-auto', sidebar ? 'flex-1 pt-3' : 'gap-3 p-5')}>
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
