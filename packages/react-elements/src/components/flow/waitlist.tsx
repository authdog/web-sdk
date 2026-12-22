"use client";

import * as React from "react";

import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import {
  hostedWaitlistUrl,
  joinWaitlist,
  WaitlistError,
  type WaitlistTarget,
} from "../../lib/waitlist";

export type WaitlistAppearance = {
  elements?: {
    root?: string;
    form?: string;
    input?: string;
    button?: string;
    error?: string;
    success?: string;
  };
};

export interface WaitlistProps extends WaitlistTarget {
  /** Accessible name of the email field. */
  label?: string;
  placeholder?: string;
  submitLabel?: React.ReactNode;
  /** Button text while the request runs. */
  pendingLabel?: React.ReactNode;
  /** Replaces the form once the email is on the list. */
  successMessage?: React.ReactNode;
  /** Reword or translate an error. Defaults to the error's own message. */
  formatError?: (error: WaitlistError) => React.ReactNode;
  /** Text of the link to the hosted page, shown when a CAPTCHA is needed. */
  hostedLinkLabel?: React.ReactNode;
  /** Runs your CAPTCHA widget and returns its token. */
  getCaptchaToken?: () => Promise<string>;
  onSuccess?: (email: string) => void;
  onError?: (error: WaitlistError) => void;
  className?: string;
  appearance?: WaitlistAppearance;
}

/**
 * Email registration on your own page: the address goes straight onto the
 * environment's Authdog waitlist, with no redirect.
 *
 * Before JavaScript loads the form submits to the hosted waitlist page. Every
 * part carries a `data-slot`, so it can be styled with plain CSS as well as
 * through `appearance`.
 */
export const Waitlist = ({
  identityHost,
  environmentId,
  label = "Email address",
  placeholder = "you@example.com",
  submitLabel = "Join the waitlist",
  pendingLabel = "Joining…",
  successMessage = "You're on the list. We'll email you when a spot opens.",
  formatError = (error) => error.message,
  hostedLinkLabel = "Continue on the sign-up page",
  getCaptchaToken,
  onSuccess,
  onError,
  className,
  appearance,
}: WaitlistProps) => {
  const [pending, setPending] = React.useState(false);
  const [joined, setJoined] = React.useState(false);
  const [error, setError] = React.useState<WaitlistError | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const successRef = React.useRef<HTMLParagraphElement>(null);
  const submitting = React.useRef(false);
  const errorId = React.useId();
  const elements = appearance?.elements;
  const hostedUrl = hostedWaitlistUrl(identityHost);

  // The form is gone by then, so move focus (and screen readers) to the answer.
  React.useEffect(() => {
    if (joined) successRef.current?.focus();
  }, [joined]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    const email = (inputRef.current?.value ?? "").trim();
    setPending(true);
    setError(null);

    let failure: WaitlistError | null = null;
    try {
      let captchaToken: string | undefined;
      if (getCaptchaToken) {
        try {
          captchaToken = await getCaptchaToken();
        } catch {
          throw new WaitlistError("captcha", "Please complete the CAPTCHA.");
        }
      }
      await joinWaitlist({ identityHost, environmentId, email, captchaToken });
    } catch (cause) {
      failure =
        cause instanceof WaitlistError
          ? cause
          : new WaitlistError(
              "server",
              "Something went wrong. Please try again.",
            );
    }

    submitting.current = false;
    setPending(false);
    if (failure) {
      setError(failure);
      inputRef.current?.focus();
      onError?.(failure);
    } else {
      setJoined(true);
      onSuccess?.(email);
    }
  };

  return (
    <div
      data-slot="waitlist"
      className={cn("w-full max-w-md", elements?.root, className)}
    >
      {joined ? (
        <p
          ref={successRef}
          role="status"
          tabIndex={-1}
          data-slot="waitlist-success"
          className={cn(
            "text-center text-base font-medium text-foreground outline-none",
            elements?.success,
          )}
        >
          {successMessage}
        </p>
      ) : (
        <form
          method="get"
          action={hostedUrl}
          onSubmit={(event) => void submit(event)}
          aria-busy={pending}
          data-slot="waitlist-form"
          className={cn(
            "flex items-center gap-2 rounded-full border border-input bg-background p-1 transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20",
            elements?.form,
          )}
        >
          <input
            ref={inputRef}
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder={placeholder}
            readOnly={pending}
            aria-label={label}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            data-slot="waitlist-input"
            className={cn(
              // 16px text keeps iOS from zooming into the field.
              "h-10 min-w-0 flex-1 border-0 bg-transparent pl-4 pr-2 text-base text-foreground outline-none placeholder:text-muted-foreground",
              elements?.input,
            )}
          />
          <Button
            type="submit"
            disabled={pending}
            data-slot="waitlist-button"
            className={cn(
              "h-10 shrink-0 rounded-full px-5 shadow-none hover:shadow-none",
              elements?.button,
            )}
          >
            {pending ? pendingLabel : submitLabel}
          </Button>
        </form>
      )}
      {error ? (
        <p
          id={errorId}
          role="alert"
          data-slot="waitlist-error"
          className={cn(
            "mt-3 text-center text-sm text-destructive",
            elements?.error,
          )}
        >
          {formatError(error)}
          {error.code === "captcha" && !getCaptchaToken ? (
            <>
              {" "}
              <a href={hostedUrl} className="underline underline-offset-4">
                {hostedLinkLabel}
              </a>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
};
