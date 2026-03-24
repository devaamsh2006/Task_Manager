import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border border-cyan-200/80 bg-gradient-to-r from-cyan-500/90 to-sky-500/90 text-white shadow-[0_8px_24px_rgba(14,165,233,0.35)] backdrop-blur hover:from-cyan-400 hover:to-sky-400 dark:border-cyan-300/30",
        secondary:
          "border border-amber-200/70 bg-gradient-to-r from-amber-300/90 to-orange-300/90 text-slate-900 shadow-[0_8px_22px_rgba(251,191,36,0.35)] backdrop-blur hover:from-amber-200 hover:to-orange-200",
        outline:
          "border border-white/55 bg-white/45 text-slate-800 backdrop-blur-md hover:bg-white/65 dark:border-white/20 dark:bg-slate-900/40 dark:text-slate-100 dark:hover:bg-slate-900/60",
        ghost:
          "text-slate-700 hover:bg-white/45 hover:backdrop-blur-md dark:text-slate-200 dark:hover:bg-slate-800/45",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
