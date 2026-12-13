/** An error that maps directly to an HTTP status and a safe, client-facing message. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** RevenueCat or Claude failed; maps to 502. `detail` is for logs only (never contains ids or keys). */
export class UpstreamError extends HttpError {
  constructor(
    readonly upstream: "revenuecat" | "claude",
    readonly detail: string,
  ) {
    super(502, upstream === "claude" ? "explanation service unavailable" : "entitlement service unavailable");
    this.name = "UpstreamError";
  }
}
