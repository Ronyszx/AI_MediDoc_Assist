import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { API_BASE_URL } from '../api/api-config';
import { SessionService } from './session.service';

export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(API_BASE_URL + '/')) return next(request);

  const session = inject(SessionService);
  const token = session.csrfToken();
  const write = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
  if (write && token) {
    request = request.clone({ setHeaders: { 'X-CSRF-TOKEN': token } });
  }
  if (request.url.startsWith(API_BASE_URL + '/auth/')) return next(request);

  return next(request).pipe(
    tap({
      error: (error: HttpErrorResponse) => {
        if (error.status === 401 && session.username() && session.csrfToken() === token) {
          session.endSession();
        }
      },
    }),
  );
};
