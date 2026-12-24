import { UserButton } from "@clerk/nextjs";
import { Card } from "@/components/ui/card";

export default function AccessUnavailable() {
  return (
    <Card className="mx-auto mt-8 max-w-xl p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-headline-md">Workspace access unavailable</h1>
        <UserButton />
      </div>
      <p className="mt-3 text-on-surface-secondary">Check your verified primary email or contact support.</p>
    </Card>
  );
}
