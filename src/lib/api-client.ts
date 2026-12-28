export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  const payload = (await res.json().catch(() => ({}))) as ApiResponse<T>;

  if (!res.ok || !payload.ok) {
    throw new ApiClientError(
      payload.error || `Request failed (${res.status})`,
      res.status,
      payload.code
    );
  }

  return payload.data as T;
}

export async function uploadFile(
  file: File | Blob,
  category: 'PROFILE_PHOTO' | 'EXPENSE_RECEIPT',
  filename?: string
): Promise<{ id: string; url: string; originalName: string; mimeType: string; sizeBytes: number }> {
  const formData = new FormData();
  if (file instanceof File) {
    formData.append('file', file);
  } else {
    formData.append('file', file, filename || 'photo.jpg');
  }
  formData.append('category', category);

  return apiFetch('/api/files/upload', {
    method: 'POST',
    body: formData,
  });
}
