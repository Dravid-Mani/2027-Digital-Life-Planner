import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[#6D28D9] text-white shadow-sm hover:bg-[#5B21B6] active:scale-[0.99]',
        secondary:
          'bg-slate-100 text-[#172033] hover:bg-slate-200/80',
        outline:
          'border border-slate-200 bg-white/90 text-[#172033] hover:bg-slate-50',
        ghost: 'text-[#172033] hover:bg-slate-100/80',
        destructive:
          'bg-rose-600 text-white hover:bg-rose-700',
      },
      size: {
        default: 'min-h-[44px] px-4 py-2',
        sm: 'min-h-[36px] px-3 py-1.5 text-xs',
        lg: 'min-h-[48px] px-6 py-3 text-base',
        icon: 'min-h-[44px] min-w-[44px] p-2',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
