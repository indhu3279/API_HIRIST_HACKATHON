import { ApiError } from "./http.js";
import { recordProviderCall } from "./provider-activity.js";

export interface StructuredGeneration<T> {
  purpose: string;
  system: string;
  input: unknown;
  validate: (value: unknown) => T;
  summarize: (value: T) => string;
  signal?: AbortSignal;
}

export async function generateStructured<T>(request: StructuredGeneration<T>): Promise<T> {
  const base = process.env.DIVYAM_BASE_URL?.trim();
  const model = process.env.DIVYAM_MODEL?.trim();
  const key = process.env.DIVYAM_API_KEY?.trim();
  let endpoint: URL;
  try {
    if (!base || !model || !key) throw new Error();
    endpoint = new URL(base.replace(/\/+$/, ""));
    const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(
      endpoint.hostname,
    );
    if (
      endpoint.protocol !== "https:" &&
      !(loopback && endpoint.protocol === "http:")
    )
      throw new Error();
    if (
      endpoint.username ||
      endpoint.password ||
      endpoint.search ||
      endpoint.hash
    )
      throw new Error();
    const apiPath = endpoint.pathname.replace(/\/+$/, "") || "/v1";
    endpoint.pathname = apiPath.endsWith("/chat/completions")
      ? apiPath
      : apiPath + "/chat/completions";
  } catch {
    throw new ApiError(
      503,
      "DIVYAM_UNAVAILABLE",
      "Divyam.AI is unavailable. Check the server configuration and retry.",
      true,
    );
  }

  return recordProviderCall({
    provider: "Divyam.AI", operation: "chat/completions", purpose: request.purpose,
    summarize: request.summarize,
    describeError: (error) => error instanceof ApiError ? error.code : "DIVYAM_UNAVAILABLE",
  }, () => requestStructured(endpoint, model, key, request));
}

async function requestStructured<T>(
  endpoint: URL, model: string, key: string, { system, input, validate, signal }: StructuredGeneration<T>,
): Promise<T> {
  const deadline = AbortSignal.timeout(30_000);
  const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  let response: Response;
  let payload: unknown;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      redirect: "error",
      signal: requestSignal,
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: JSON.stringify(input) },
        ],
      }),
    });
    if (response.ok) {
      const body = await response.text();
      if (body.length > 200_000)
        throw new ApiError(
          502,
          "PROVIDER_RESPONSE_INVALID",
          "Divyam.AI returned an invalid result. Try again.",
          true,
        );
      try {
        payload = JSON.parse(body);
      } catch {
        payload = null;
      }
    } else {
      await response.body?.cancel().catch(() => {});
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (deadline.aborted)
      throw new ApiError(
        504,
        "UPSTREAM_TIMEOUT",
        "Divyam.AI took too long. Try again.",
        true,
      );
    throw new ApiError(
      503,
      "DIVYAM_UNAVAILABLE",
      "Could not reach Divyam.AI. Try again.",
      true,
    );
  }

  if (response.status === 429) {
    throw new ApiError(
      503,
      "UPSTREAM_RATE_LIMITED",
      "Divyam.AI is rate limited. Try again shortly.",
      true,
    );
  }
  if (!response.ok) {
    throw new ApiError(
      503,
      "DIVYAM_UNAVAILABLE",
      "Divyam.AI rejected the request. Check the server configuration and retry.",
      true,
    );
  }
  try {
    const content = (
      payload as { choices?: { message?: { content?: unknown } }[] } | null
    )?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.length > 24_000)
      throw new Error();
    return validate(JSON.parse(content));
  } catch {
    throw new ApiError(
      502,
      "PROVIDER_RESPONSE_INVALID",
      "Divyam.AI returned an invalid result. Try again.",
      true,
    );
  }
}
