import { NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { reconcileUser, retireUser } from "@/src/lib/clerk-users";

import { readBody, RequestBodyError } from "@/src/lib/request-body";

function validIdentity(id: unknown): id is string {
  return typeof id === "string" && /^user_[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export async function POST(request: Request) {
  const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!signingSecret) return new Response(null, { status: 503 });
  const limit = 256 * 1024;
  if (Number(request.headers.get("content-length")) > limit) return new Response(null, { status: 413 });
  let event;
  try {
    event = await verifyWebhook(new NextRequest(request.url, {
      method: "POST", headers: request.headers, body: await readBody(request, limit),
    }), { signingSecret });
  } catch (error) {
    return new Response(null, { status: error instanceof RequestBodyError ? error.status : 400 });
  }
  try {
    if (event.type === "user.deleted") {
      if (!validIdentity(event.data.id)) return new Response(null, { status: 400 });
      await retireUser(event.data.id);
    } else if (event.type === "user.created" || event.type === "user.updated") {
      if (!validIdentity(event.data.id)) return new Response(null, { status: 400 });
      await reconcileUser(event.data.id);
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
