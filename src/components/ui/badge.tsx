import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold backdrop-blur-md",
  {
    variants: {
      variant: {
        default:
          "border-cyan-200/70 bg-cyan-100/70 text-cyan-900 dark:border-cyan-300/20 dark:bg-cyan-900/45 dark:text-cyan-100",
        success:
          "border-emerald-200/70 bg-emerald-100/70 text-emerald-900 dark:border-emerald-300/20 dark:bg-emerald-900/45 dark:text-emerald-100",
        warning:
          "border-amber-200/70 bg-amber-100/70 text-amber-900 dark:border-amber-300/20 dark:bg-amber-900/45 dark:text-amber-100",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof badgeVariants>) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
