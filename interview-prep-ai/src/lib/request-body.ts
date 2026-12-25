export class RequestBodyError extends Error {
  readonly status: 400 | 413;

  constructor(status: 400 | 413) {
    super(status === 413 ? "Request body is too large." : "Expected a valid request body.");
    this.status = status;
  }
}

export async function readBody(request: Request, limit = 256 * 1024) {
  const reader = request.body?.getReader();
  if (!reader) throw new RequestBodyError(400);
  try {
    let bytes = 0;
    let body = "";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return body + decoder.decode();
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel().catch(() => {});
        throw new RequestBodyError(413);
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    if (error instanceof RequestBodyError) throw error;
    throw new RequestBodyError(400);
  } finally {
    reader.releaseLock();
  }
}
