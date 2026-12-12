import { Progress as ShadcnProgress } from '../shadcn/progress';

export function Progress({ value, accessibilityLabel }: { value: number; accessibilityLabel?: string }) {
  return <ShadcnProgress value={Math.min(100, Math.max(0, value))} aria-label={accessibilityLabel} className="bg-brand-field" />;
}
