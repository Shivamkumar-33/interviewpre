import "server-only";
import { auth } from "@clerk/nextjs/server";
import { reconcileUser } from "./clerk-users";
import { cache } from "react";

export const applicationUser = cache(async function () {
  const { userId } = await auth();
  if (!userId) return { status: 401 } as const;
  const user = await reconcileUser(userId);
  if (!user) return { status: 403 } as const;
  return { status: 200, user, clerkId: userId } as const;
});
