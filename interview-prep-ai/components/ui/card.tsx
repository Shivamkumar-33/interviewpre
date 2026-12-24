import type { ComponentProps } from "react";
import { cn } from "@/src/lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-md border border-border bg-surface text-on-surface", className)} {...props} />;
}
