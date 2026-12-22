import { afterEach, describe, expect, it, vi } from "vitest";

import { hostedWaitlistUrl, joinWaitlist } from "./waitlist";

const target = {
  identityHost: "https://id.example.com",
  environmentId: "env_1",
};

const answer = (status: number, body: unknown) => {
  const fetchMock = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>();
  fetchMock.mockImplementation(
    async () =>
      new Response(typeof body === "string" ? body : JSON.stringify(body), {
        status,
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

afterEach(() => vi.unstubAllGlobals());

describe("joinWaitlist", () => {
  it("posts the normalized email to the environment, without cookies", async () => {
    const fetchMock = answer(200, { success: true });
    await joinWaitlist({
      ...target,
      email: "  Ada@Example.com ",
      captchaToken: "tok",
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("https://id.example.com/api/v1/waitlist/signup");
    expect(init.credentials).toBe("omit");
    expect(JSON.parse(String(init.body))).toEqual({
      email: "ada@example.com",
      environmentId: "env_1",
      recaptchaToken: "tok",
    });
  });

  it("does not send an invalid email", async () => {
    const fetchMock = answer(200, { success: true });
    await expect(
      joinWaitlist({ ...target, email: "ada@example" }),
    ).rejects.toMatchObject({ code: "invalid_email" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [400, { error: "CAPTCHA verification failed." }, "captcha"],
    [403, { error: "Disposable emails are not allowed" }, "rejected"],
    [500, { error: "Internal server error" }, "server"],
    [200, "<html>", "server"],
    [200, { success: false }, "server"],
  ])("maps a %i answer %j to %s", async (status, body, code) => {
    answer(status, body);
    await expect(
      joinWaitlist({ ...target, email: "ada@example.com" }),
    ).rejects.toMatchObject({ code });
  });

  it("reports an unreachable server as a network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(
      joinWaitlist({ ...target, email: "ada@example.com" }),
    ).rejects.toMatchObject({ code: "network" });
  });

  it("gives up after the timeout", async () => {
    vi.stubGlobal(
      "fetch",
      (_url: URL, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    );
    await expect(
      joinWaitlist({ ...target, email: "ada@example.com", timeoutMs: 5 }),
    ).rejects.toMatchObject({ code: "network" });
  });
});

describe("hostedWaitlistUrl", () => {
  it("allows http only for a local identity server", () => {
    expect(hostedWaitlistUrl("https://id.example.com/")).toBe(
      "https://id.example.com/waitlist",
    );
    expect(hostedWaitlistUrl("http://localhost:8787")).toBe(
      "http://localhost:8787/waitlist",
    );
    expect(() => hostedWaitlistUrl("http://id.example.com")).toThrow(/https/);
  });
});
