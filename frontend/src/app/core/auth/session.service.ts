import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, of, switchMap, tap } from 'rxjs';
import { API_BASE_URL } from '../api/api-config';

interface WorkspaceSession {
  username: string | null;
  canEdit: boolean;
  csrfToken: string;
}

const AUTH_URL = API_BASE_URL + '/auth';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = signal<WorkspaceSession | null>(null);

  readonly username = computed(() => this.session()?.username ?? null);
  readonly canEdit = computed(() => !!this.username() && this.session()?.canEdit === true);
  readonly csrfToken = computed(() => this.session()?.csrfToken);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly logoutFailed = signal(false);

  restore() {
    this.busy.set(true);
    this.message.set('');
    return this.fetchSession().pipe(
      catchError(() => {
        this.session.set(null);
        this.message.set(
          'Cannot connect to the workspace. Check that the updated backend is running.',
        );
        return of(null);
      }),
      finalize(() => this.busy.set(false)),
    );
  }

  signIn(username: string, password: string): void {
    if (this.busy() || !this.csrfToken() || !username.trim() || !password) return;
    this.busy.set(true);
    this.message.set('');
    const form = new HttpParams().set('username', username.trim()).set('password', password);
    this.http
      .post<void>(AUTH_URL + '/login', form)
      .pipe(
        // Authentication rotates the session and invalidates the anonymous CSRF token.
        switchMap(() => this.fetchSession()),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        error: (error: HttpErrorResponse) => {
          this.session.set(null);
          if (error.status === 401) {
            this.restore().subscribe((session) => {
              if (session && !session.username)
                this.message.set('Check your username and password and try again.');
            });
            return;
          }
          this.message.set('Sign-in could not be completed. Reconnect and try again.');
        },
      });
  }

  signOut(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.http.post<void>(AUTH_URL + '/logout', null).subscribe({
      next: () => this.endSession(),
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) {
          this.endSession();
          return;
        }
        this.busy.set(false);
        this.logoutFailed.set(true);
        this.message.set('Sign-out was not confirmed. Reconnect and try signing out again.');
      },
    });
  }

  endSession(): void {
    this.session.set(null);
    this.logoutFailed.set(false);
    void this.router.navigateByUrl('/patients', { replaceUrl: true });
    this.restore().subscribe();
  }

  private fetchSession() {
    return this.http.get<WorkspaceSession>(AUTH_URL + '/session').pipe(
      tap((session) => {
        if (!session?.csrfToken) throw new Error('Invalid session response');
        this.session.set(session);
      }),
    );
  }
}
