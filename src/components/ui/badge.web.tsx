import type { BadgeProps } from './types';
import { cn } from '../../lib/utils';
import { Badge as ShadcnBadge } from '../shadcn/badge';

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const variant = tone === 'success' ? 'default' : tone === 'primary' ? 'secondary' : 'outline';
  const warning = tone === 'warning' ? 'border-amber-200 bg-amber-50 text-amber-800' : undefined;

  return <ShadcnBadge variant={variant} className={cn('self-start rounded-full shadow-none', warning)}>{label}</ShadcnBadge>;
}
