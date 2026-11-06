import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[5px] text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer shrink-0 select-none',
  {
    variants: {
      variant: {
        default:
          'skeuo-btn-primary text-white font-semibold shadow-2xs',
        secondary:
          'skeuo-btn bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 font-semibold border border-stone-300/90 dark:border-zinc-700 shadow-2xs',
        agentic:
          'skeuo-btn-agentic text-white font-semibold shadow-2xs',
        emerald:
          'skeuo-btn-emerald text-white font-semibold shadow-2xs',
        depressed:
          'skeuo-btn-depressed bg-amber-500/20 dark:bg-amber-500/25 text-amber-900 dark:text-amber-200 border border-amber-600/50 font-semibold',
        recessed:
          'skeuo-recessed bg-white/85 dark:bg-zinc-800/90 text-stone-700 dark:text-zinc-200 border border-stone-300/90 dark:border-zinc-700 hover:border-amber-500/70 dark:hover:border-amber-500/60 hover:text-stone-900 dark:hover:text-zinc-100',
        outline:
          'border border-stone-300/90 dark:border-zinc-700 bg-white/80 dark:bg-zinc-900/80 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 hover:text-stone-900 dark:hover:text-zinc-100',
        ghost:
          'text-stone-600 dark:text-zinc-400 hover:bg-stone-200/70 dark:hover:bg-zinc-800/70 hover:text-stone-900 dark:hover:text-zinc-100',
        destructive:
          'bg-rose-600 hover:bg-rose-700 text-white font-semibold border border-rose-700 shadow-2xs',
        link:
          'text-amber-700 dark:text-amber-300 underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        default: 'h-8 px-3 py-1.5',
        sm: 'h-7 px-2.5 py-1 text-xs',
        xs: 'h-6 px-2 py-0.5 text-[11px] rounded-[4px]',
        lg: 'h-9 px-4 py-2 text-xs',
        icon: 'h-7 w-7 p-0',
        'icon-sm': 'h-6 w-6 p-0 rounded-[4px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        data-slot="button"
        data-variant={variant || 'default'}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
