import type { ReactNode } from 'react';

export type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'sm' | 'default';
  disabled?: boolean;
  className?: string;
  accessibilityLabel?: string;
  pressed?: boolean;
};

export type BadgeProps = { label: string; tone?: 'neutral' | 'primary' | 'success' | 'warning' };

export type PanelDialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  width?: 'normal' | 'wide' | 'sidebar';
  children: ReactNode;
};
