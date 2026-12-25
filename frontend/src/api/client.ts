/** A failed request. Its message is written for the user, so components can show it as it is. */
export class ApiError extends Error {
    constructor(
        /** 0 when no answer arrived. */
        readonly status: number,
        readonly code: string,
        message: string,
    ) {
        super(message);
        this.name = "ApiError";
    }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

/** Reads `{ error: { code, message } }`. A proxy in front of the API can answer with HTML instead. */
async function toApiError(response: Response): Promise<ApiError> {
    const body: unknown = await response.json().catch(() => undefined);
    const error = isObject(body) ? body.error : undefined;
    if (isObject(error) && typeof error.code === "string" && typeof error.message === "string") {
        return new ApiError(response.status, error.code, error.message);
    }
    return new ApiError(
        response.status,
        "UNEXPECTED_RESPONSE",
        "The server did not answer correctly. Please try again.",
    );
}

/** Sends a request to the API. The session cookie goes along because the address is the same. */
export async function request(path: string, init?: RequestInit): Promise<Response> {
    let response: Response;
    try {
        response = await fetch(`/api${path}`, init);
    } catch {
        throw new ApiError(
            0,
            "NO_CONNECTION",
            "The server cannot be reached. Check your connection and try again.",
        );
    }
    if (!response.ok) throw await toApiError(response);
    return response;
}
