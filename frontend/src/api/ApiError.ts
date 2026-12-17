interface ProblemDetails {
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
}

/** An error from the data source, carrying the HTTP status and any RFC 9457 problem details. */
export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string | undefined;
  readonly fieldErrors: Readonly<Record<string, readonly string[]>>;

  constructor(status: number, problem: ProblemDetails = {}) {
    const title = problem.title ?? defaultTitle(status);
    super(problem.detail ? `${title} ${problem.detail}` : title);
    this.name = 'ApiError';
    this.status = status;
    this.title = title;
    this.detail = problem.detail;
    this.fieldErrors = problem.errors ?? {};
  }

  get isConflict() {
    return this.status === 409;
  }

  /** Messages for a field. Keys are matched case-insensitively: the API uses C# property names. */
  messagesFor(field: string): readonly string[] {
    const key = Object.keys(this.fieldErrors).find((k) => k.toLowerCase() === field.toLowerCase());
    return key ? (this.fieldErrors[key] ?? []) : [];
  }
}

function defaultTitle(status: number) {
  if (status === 0) return 'Could not reach the server.';
  if (status >= 500) return 'The server had a problem. Please try again.';
  return 'The request could not be completed.';
}
