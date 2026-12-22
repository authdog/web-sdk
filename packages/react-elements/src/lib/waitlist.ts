/**
 * Waitlist registration against an Authdog environment, without React, so
 * static sites can use it too (`@authdog/react-elements/lib/waitlist`).
 */

export interface WaitlistTarget {
  /** Identity host of the environment, e.g. `https://id.example.com`. */
  identityHost: string;
  /** Public Authdog environment id. */
  environmentId: string;
}

export interface JoinWaitlistOptions extends WaitlistTarget {
  email: string;
  displayName?: string;
  /** Token from the CAPTCHA widget, when the environment requires one. */
  captchaToken?: string;
  /** Give up after this many milliseconds. Defaults to 15000. */
  timeoutMs?: number;
}

export type WaitlistErrorCode =
  | "invalid_email"
  /** The environment requires a CAPTCHA token and none, or a bad one, was sent. */
  | "captcha"
  /** The environment refused the address (domain rules, disposable email…). */
  | "rejected"
  /** No readable answer: offline, timed out, or origin not allowed by CORS. */
  | "network"
  | "server";

export class WaitlistError extends Error {
  readonly code: WaitlistErrorCode;

  constructor(code: WaitlistErrorCode, message: string) {
    super(message);
    this.name = "WaitlistError";
    this.code = code;
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const identityUrl = (identityHost: string, path: string): URL => {
  const url = new URL(path, identityHost);
  // Emails are personal data: plain http is only for a local identity server.
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))
  ) {
    throw new Error("identityHost must use https");
  }
  return url;
};

/** Hosted waitlist page: works without JavaScript and shows any CAPTCHA. */
export const hostedWaitlistUrl = (identityHost: string): string =>
  identityUrl(identityHost, "/waitlist").toString();

/**
 * Adds an email to the environment's waitlist. Resolves when it is on the list
 * (also if it already was) and throws a {@link WaitlistError} otherwise.
 */
export const joinWaitlist = async ({
  identityHost,
  environmentId,
  email,
  displayName,
  captchaToken,
  timeoutMs = 15_000,
}: JoinWaitlistOptions): Promise<void> => {
  const url = identityUrl(identityHost, "/api/v1/waitlist/signup");
  const address = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(address)) {
    throw new WaitlistError("invalid_email", "Enter a valid email address.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  let result: { success?: boolean; error?: unknown } | null;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      signal: controller.signal,
      body: JSON.stringify({
        email: address,
        environmentId,
        displayName: displayName?.trim() || undefined,
        recaptchaToken: captchaToken,
      }),
    });
    result = await response.json().catch((error: unknown) => {
      // A timeout while reading is a network failure, not a bad answer.
      if (controller.signal.aborted) throw error;
      return null;
    });
  } catch {
    throw new WaitlistError(
      "network",
      "We couldn't reach the server. Please try again.",
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.ok && result?.success) return;

  const message = typeof result?.error === "string" ? result.error : "";
  if (response.status >= 400 && response.status < 500 && message) {
    throw new WaitlistError(
      /captcha/i.test(message) ? "captcha" : "rejected",
      message,
    );
  }
  throw new WaitlistError("server", "Something went wrong. Please try again.");
};
