import { Card as ShadcnCard } from '../shadcn/card';
import { cn } from '../../lib/utils';
import type { ReactNode } from 'react';

export function Card({ className, children }: { className?: string; children?: ReactNode }) {
  return <ShadcnCard className={cn('flex min-w-0 flex-col p-5 shadow-none', className)}>{children}</ShadcnCard>;
}
