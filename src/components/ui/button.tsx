import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-md)] text-xs font-semibold transition-all duration-200 select-none disabled:pointer-events-none disabled:opacity-50 border',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border-[color:color-mix(in_oklab,var(--color-primary)_70%,black)] shadow-[0_10px_24px_rgba(37,99,235,0.22)] hover:shadow-[0_14px_28px_rgba(37,99,235,0.28)] hover:-translate-y-px active:translate-y-0 active:scale-[0.98]',
        secondary:
          'bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)] shadow-sm hover:bg-[var(--color-surface-2)] hover:border-zinc-400/60 hover:shadow-md hover:-translate-y-px active:translate-y-0 active:scale-[0.98]',
        ghost:
          'bg-transparent border-transparent hover:bg-[var(--color-ghost-hover)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
        danger:
          'bg-[var(--color-danger)] hover:bg-[var(--color-danger-hover)] text-[var(--color-text)] border-[var(--color-danger-hover)] shadow-sm hover:shadow-md hover:-translate-y-px active:translate-y-0 active:scale-[0.98]',
      },
      size: {
        sm: 'h-[var(--space-7)] px-[var(--space-3)]',
        md: 'h-[var(--space-8)] px-[var(--space-3-5)]',
        lg: 'h-[var(--space-9)] px-[var(--space-4)] text-sm',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);

Button.displayName = 'Button';

export { buttonVariants };
