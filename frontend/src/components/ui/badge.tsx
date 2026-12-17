import * as React from 'react';
import { cn } from '@/lib/cn';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'danger' | 'neutral';
}

export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  const variants = {
    success: 'status-success',
    warning: 'status-warning',
    danger: 'status-danger',
    neutral: 'status-neutral',
  };

  return (
    <span
      className={cn(
        'status-pill',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
