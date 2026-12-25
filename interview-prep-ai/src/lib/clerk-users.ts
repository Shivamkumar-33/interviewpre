import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { Prisma } from "../generated/prisma/client";
import { db } from "./db";

export async function retireUser(clerkId: string) {
  // A deletion can arrive before creation. Keep the identity reserved in either case.
  await db.$executeRaw`
    INSERT INTO app_private.users (clerk_id, deleted_at, updated_at)
    VALUES (${clerkId}, now(), now())
    ON CONFLICT (clerk_id) DO UPDATE SET deleted_at = now(), updated_at = now(),
      email = NULL, name = NULL, image_url = NULL, profile_version = NULL
    WHERE users.deleted_at IS NULL`;
}

export async function reconcileUser(clerkId: string) {
  const client = await clerkClient();
  let profile;
  try {
    profile = await client.users.getUser(clerkId);
  } catch (error) {
    if (isClerkAPIResponseError(error) && error.status === 404) return null;
    throw error;
  }
  if (profile.banned || profile.locked || profile.deprovisioned) return null;
  const primary = profile.emailAddresses.find(address => address.id === profile.primaryEmailAddressId);
  if (primary?.verification?.status !== "verified") return null;
  const email = primary.emailAddress.trim().toLowerCase();
  const name = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim() || "Member";
  const version = BigInt(profile.updatedAt);
  try {
    return await db.$transaction(async tx => {
      await tx.$executeRaw`
        INSERT INTO app_private.users (clerk_id, email, name, image_url, profile_version, updated_at)
        VALUES (${clerkId}, ${email}, ${name}, ${profile.hasImage ? profile.imageUrl : null}, ${version}, now())
        ON CONFLICT (clerk_id) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name,
          image_url = EXCLUDED.image_url, profile_version = EXCLUDED.profile_version, updated_at = now()
        WHERE users.deleted_at IS NULL AND users.profile_version < EXCLUDED.profile_version`;
      return tx.user.findFirst({
        where: { clerkId, deletedAt: null },
        select: { id: true, name: true },
      });
    }, { maxWait: 12_000, timeout: 10_000 });
  } catch (error) {
    // The email belongs to a different internal UUID. Never merge identities.
    if (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2010" && (error.meta?.code === "23505" ||
        (error.meta?.driverAdapterError as { cause?: { originalCode?: string } } | undefined)?.cause?.originalCode === "23505")) return null;
    throw error;
  }
}
