export function isSameOrigin(request: Request) {
  const configured = process.env.APP_ORIGIN;
  if (!configured) return false;
  try {
    return request.headers.get("origin") === new URL(configured).origin;
  } catch {
    return false;
  }
}
