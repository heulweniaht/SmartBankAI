import * as React from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
}

export function Input({ className, label, error, type = 'text', leftIcon, ...props }: InputProps) {
  const generatedId = React.useId();
  const id = props.id ?? generatedId;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="field">
      {label && (
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary/60">
            {leftIcon}
          </span>
        )}
        <input
          id={id}
          type={type}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={cn(
            'field-control',
            leftIcon ? 'pl-9' : 'pl-3',
          )}
          {...props}
        />
      </div>
      {error && (
        <p id={errorId} className="field-error">{error}</p>
      )}
    </div>
  );
}
