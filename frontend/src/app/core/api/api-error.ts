import { HttpErrorResponse } from '@angular/common/http';

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
}

export function apiErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'Something went wrong. Please try again.';
  }
  if (error.status === 413) {
    return 'This upload exceeds the server limit. Choose a smaller PDF.';
  }
  if (typeof error.error?.message === 'string') {
    return error.error.message;
  }
  if (error.status === 0 || error.status === 502 || error.status === 504) {
    return 'We could not reach the backend. Check that Spring Boot is running on port 8080.';
  }
  return 'The request could not be completed. Please try again.';
}

export async function downloadErrorMessage(error: unknown): Promise<string> {
  // A PDF request can fail with a JSON error body delivered as a Blob.
  if (
    error instanceof HttpErrorResponse &&
    error.error instanceof Blob &&
    error.error.type.includes('json')
  ) {
    try {
      const response: Partial<ApiErrorResponse> = JSON.parse(await error.error.text());
      if (typeof response.message === 'string') return response.message;
    } catch {
      return apiErrorMessage(error);
    }
  }
  return apiErrorMessage(error);
}
