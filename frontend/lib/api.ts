import type { FormDto, PageDto, SubmissionDto, SubmissionSummaryDto, FormSummaryDto } from "@/types/form";

export interface ApiError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  fieldErrors: Record<string, string>;
}

export class ApiRequestError extends Error {
  status: number;
  fieldErrors: Record<string, string>;
  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api").replace(/\/$/, "");

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${base}${path.startsWith("/") ? path : `/${path}`}`, {
      ...init,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError(
      "Can’t reach the API. Confirm the Spring Boot server is running at the configured URL.",
      0
    );
  }

  if (response.status === 204 || response.status === 200 && response.headers.get("content-length") === "0") {
    return undefined as T;
  }

  const text = await response.text();
  let payload: unknown;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = payload as Partial<ApiError> | null;
    throw new ApiRequestError(
      error?.message || `Request failed (${response.status}).`,
      response.status,
      error?.fieldErrors || {}
    );
  }

  return payload as T;
}

export const apiClient = {
  login: (username: string, password: string) =>
    api<{ username: string; role: "ADMIN" | "USER" }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  logout: () => api<void>("/auth/logout", { method: "POST" }),
  me: () => api<{ username: string; role: "ADMIN" | "USER" }>("/auth/me"),
  activeForm: (includeInactive = false) =>
    api<FormDto>(`/forms/active${includeInactive ? "?includeInactive=true" : ""}`),
  publicForm: (id: string) => api<FormDto>(`/forms/public/${encodeURIComponent(id)}`),
  publishForm: (id: string) =>
    api<FormDto>(`/forms/${encodeURIComponent(id)}/publish`, { method: "POST" }),
  forms: (page = 0, size = 20) => api<PageDto<FormSummaryDto>>(`/forms?page=${page}&size=${size}`),
  form: (id: string) => api<FormDto>(`/forms/${encodeURIComponent(id)}`),
  createForm: (value: Partial<FormDto>) =>
    api<FormDto>("/forms", { method: "POST", body: JSON.stringify(value) }),
  updateForm: (id: string, value: Partial<FormDto>) =>
    api<FormDto>(`/forms/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(value),
    }),
  deleteForm: (id: string) => api<void>(`/forms/${encodeURIComponent(id)}`, { method: "DELETE" }),
  deactivateSection: (formId: string, sectionId: string) =>
    api<void>(
      `/forms/${encodeURIComponent(formId)}/sections/${encodeURIComponent(sectionId)}/deactivate`,
      { method: "PATCH" }
    ),
  deactivateQuestion: (formId: string, questionId: string) =>
    api<void>(
      `/forms/${encodeURIComponent(formId)}/questions/${encodeURIComponent(questionId)}/deactivate`,
      { method: "PATCH" }
    ),
  submissions: (page = 0, size = 20) =>
    api<PageDto<SubmissionSummaryDto>>(`/submissions?page=${page}&size=${size}`),
  submission: (id: string) => api<SubmissionDto>(`/submissions/${encodeURIComponent(id)}`),
  submit: (answers: Array<{ accessKey: string; value: string | number | string[] | null }>) =>
    api<SubmissionDto>("/submissions", { method: "POST", body: JSON.stringify({ answers }) }),
  submitToForm: (
    formId: string,
    answers: Array<{ accessKey: string; value: string | number | string[] | null }>
  ) =>
    api<SubmissionDto>(`/submissions/${encodeURIComponent(formId)}`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
};
