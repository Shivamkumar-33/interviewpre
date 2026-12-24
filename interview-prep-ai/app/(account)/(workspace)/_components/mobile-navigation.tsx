"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import Brand from "@/app/_components/brand";
import AppSidebar from "./app-sidebar";
import { buttonVariants } from "@/components/ui/button";

export default function MobileNavigation() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={buttonVariants({ variant: "outline", className: "size-10 px-0 lg:hidden" })} aria-label="Open navigation"><Menu size={20} /></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-[min(320px,90vw)] overflow-y-auto border-r border-border bg-sidebar">
          <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
          <Dialog.Description className="sr-only">Navigate to a workspace page.</Dialog.Description>
          <div className="flex h-16 items-center justify-between border-b border-border px-4">
            <Brand href="/dashboard" />
            <Dialog.Close aria-label="Close navigation" className={buttonVariants({ variant: "ghost", className: "size-10 px-0" })}><X size={20} /></Dialog.Close>
          </div>
          <AppSidebar onNavigate={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
