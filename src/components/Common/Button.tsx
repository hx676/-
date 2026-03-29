import type { ComponentType, MouseEventHandler, ReactNode } from 'react';
import { memo } from 'react';
import { Button as UiButton } from '../ui/button';
import { cn } from '@/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = {
  children?: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
  variant?: ButtonVariant;
  icon?: ComponentType<{ size?: number | string; className?: string }>;
  disabled?: boolean;
  title?: string;
};

export const Button = memo<ButtonProps>(
  ({
    children,
    onClick,
    className = '',
    variant = 'primary',
    icon: Icon,
    disabled = false,
    title = '',
  }) => {
    return (
      <UiButton
        onClick={onClick}
        disabled={disabled}
        title={title}
        variant={variant}
        className={cn(className)}
      >
        {Icon && <Icon size={14} className={children ? 'mr-1.5' : ''} />}
        {children}
      </UiButton>
    );
  },
);
