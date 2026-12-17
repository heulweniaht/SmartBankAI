import * as React from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
}

export function Card({ className, padded = true, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'panel',
        padded ? 'panel-pad' : '',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
