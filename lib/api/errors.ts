export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** NestJS errors: { statusCode, message: string | string[], code? }. */
export async function toApiError(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status}).`;
  let code: string | undefined;
  try {
    const body = (await res.json()) as {
      message?: unknown;
      code?: unknown;
    };
    if (typeof body.message === "string") message = body.message;
    else if (Array.isArray(body.message) && typeof body.message[0] === "string")
      message = body.message[0];
    if (typeof body.code === "string") code = body.code;
  } catch {
    // Not JSON: keep the generic message.
  }
  return new ApiError(res.status, message, code);
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.name === "AbortError")
    return "The server took too long. Try again.";
  return "Can't reach the server. Check your connection.";
}

/**
 * For screens that only read: hide backend validation text such as
 * "tz must be an IANA time zone name" and keep the network messages.
 */
export function friendlyLoadError(error: unknown): string {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401)
    return "Couldn't load your boards. Pull down to try again.";
  return errorMessage(error);
}
