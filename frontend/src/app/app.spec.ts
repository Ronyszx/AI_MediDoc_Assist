import { provideHttpClient, HttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SessionService } from './core/auth/session.service';
import { sessionInterceptor } from './core/auth/session.interceptor';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('Workspace shell', () => {
  let http: HttpTestingController;
  let session: SessionService;
  const anonymous = { username: null, canEdit: false, csrfToken: 'before' };
  const editor = { username: 'editor', canEdit: true, csrfToken: 'after' };
  const endpoint = '/api/v1/auth/session';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([{ path: 'patients', children: [] }]),
        provideHttpClient(withInterceptors([sessionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
    session.restore().subscribe();
  });
  afterEach(() => http.verify());

  it('keeps records unmounted until sign-in, refreshes the CSRF token and signs out', () => {
    http.expectOne(endpoint).flush(anonymous);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('router-outlet')).toBeNull();
    element.querySelector<HTMLInputElement>('#username')!.value = 'editor';
    const password = element.querySelector<HTMLInputElement>('#password')!;
    password.value = 'test password';
    element.querySelector('form')!.requestSubmit();
    expect(password.value).toBe('');
    const login = http.expectOne('/api/v1/auth/login');
    expect(login.request.headers.get('X-CSRF-TOKEN')).toBe('before');
    expect(login.request.body.get('username')).toBe('editor');
    login.flush(null);
    http.expectOne(endpoint).flush(editor);
    fixture.detectChanges();
    expect(element.querySelector('router-outlet')).not.toBeNull();
    element.querySelector<HTMLButtonElement>('.topbar-right button')!.click();
    const logout = http.expectOne('/api/v1/auth/logout');
    expect(logout.request.headers.get('X-CSRF-TOKEN')).toBe('after');
    logout.flush(null);
    http.expectOne(endpoint).flush(anonymous);
    fixture.detectChanges();
    expect(element.querySelector('router-outlet')).toBeNull();
    expect(session.canEdit()).toBe(false);
  });

  it('returns to sign-in after the server expires the session without retrying the mutation', () => {
    http.expectOne(endpoint).flush(editor);
    TestBed.inject(HttpClient)
      .post('/api/v1/patients', {})
      .subscribe({ error: () => {} });
    const mutation = http.expectOne('/api/v1/patients');
    expect(mutation.request.headers.has('X-Actor')).toBe(false);
    mutation.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(session.username()).toBeNull();
    http.expectOne(endpoint).flush(anonymous);
  });

  it('recovers a fresh token after a rejected login without displaying any records', () => {
    http.expectOne(endpoint).flush(anonymous);
    session.signIn('editor', 'wrong');
    http.expectOne('/api/v1/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(endpoint).flush({ ...anonymous, csrfToken: 'replacement' });
    expect(session.username()).toBeNull();
    expect(session.csrfToken()).toBe('replacement');
    expect(session.message()).toContain('username and password');
  });

  it('does not send session tokens to other origins', () => {
    http.expectOne(endpoint).flush(editor);
    const url = 'https://example.test/api/v1/patients';
    TestBed.inject(HttpClient).post(url, {}).subscribe();
    const request = http.expectOne(url);
    expect(request.request.headers.has('X-CSRF-TOKEN')).toBe(false);
    request.flush(null);
  });

  it('renders the brand and honest development labels', async () => {
    http.expectOne(endpoint).flush(editor);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.brand')?.textContent).toContain('MediAssist');
    expect(element.textContent).toContain('LOCAL DEMO');
    expect(element.textContent).toContain('Not for clinical decisions');
  });

  it('toggles navigation and closes it on Escape', async () => {
    http.expectOne(endpoint).flush(editor);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.componentInstance.toggleMenu();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.sidebar.is-open')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(fixture.componentInstance.menuOpen()).toBe(false);
  });
});
