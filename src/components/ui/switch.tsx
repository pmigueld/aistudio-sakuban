import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const switchVariants = cva(
  'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        default: '',
        agentic: '',
        emerald: '',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface SwitchProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'>,
    VariantProps<typeof switchVariants> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  (
    {
      className,
      variant = 'default',
      checked: controlledChecked,
      defaultChecked = false,
      onCheckedChange,
      onClick,
      ...props
    },
    ref
  ) => {
    const [uncontrolledChecked, setUncontrolledChecked] = React.useState(defaultChecked);
    const isChecked =
      controlledChecked !== undefined ? controlledChecked : uncontrolledChecked;

    const activeBgClass =
      variant === 'agentic'
        ? 'bg-purple-600 dark:bg-purple-500'
        : variant === 'emerald'
        ? 'bg-emerald-600 dark:bg-emerald-500'
        : 'bg-amber-600 dark:bg-amber-500';

    const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
      const next = !isChecked;
      if (controlledChecked === undefined) {
        setUncontrolledChecked(next);
      }
      onCheckedChange?.(next);
      onClick?.(e);
    };

    return (
      <button
        type="button"
        role="switch"
        aria-checked={isChecked}
        data-slot="switch"
        data-state={isChecked ? 'checked' : 'unchecked'}
        ref={ref}
        onClick={handleToggle}
        className={cn(
          switchVariants({ variant }),
          isChecked ? activeBgClass : 'bg-stone-300 dark:bg-zinc-700',
          className
        )}
        {...props}
      >
        <span
          data-slot="switch-thumb"
          className={cn(
            'pointer-events-none block h-4 w-4 rounded-full bg-white shadow-xs transition-transform',
            isChecked ? 'translate-x-4' : 'translate-x-0.5'
          )}
        />
      </button>
    );
  }
);
Switch.displayName = 'Switch';

export { Switch, switchVariants };
