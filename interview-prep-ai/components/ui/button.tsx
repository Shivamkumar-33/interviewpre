import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/src/lib/utils";

export const buttonVariants = cva(
  "inline-flex min-h-10 items-center justify-center gap-2 rounded px-4 text-label-lg transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
  { variants: { variant: {
    default: "bg-primary text-on-primary hover:bg-primary-hover",
    outline: "border border-border bg-surface text-on-surface hover:bg-surface-hover",
    ghost: "text-on-surface-secondary hover:bg-surface-hover hover:text-on-surface",
  } }, defaultVariants: { variant: "default" } },
);

export function Button({ className, variant, type = "button", ...props }: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...props} />;
}
