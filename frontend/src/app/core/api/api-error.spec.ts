import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage, downloadErrorMessage } from './api-error';

describe('API error presentation', () => {
  it('explains a backend connection failure', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('port 8080');
  });
  it('preserves a consistent backend error message', () => {
    expect(
      apiErrorMessage(
        new HttpErrorResponse({ status: 409, error: { message: 'Patient MRN already exists.' } }),
      ),
    ).toBe('Patient MRN already exists.');
  });
  it('explains an oversized request', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 413 }))).toContain('server limit');
  });
  it('does not render an arbitrary HTML error page', () => {
    expect(
      apiErrorMessage(new HttpErrorResponse({ status: 500, error: '<html>stack trace</html>' })),
    ).not.toContain('<html>');
  });

  it('reads the standard API error from a failed binary download', async () => {
    const body = new Blob([], { type: 'application/json' });
    Object.defineProperty(body, 'text', {
      value: async () => '{"message":"Stored document file not found"}',
    });
    const error = new HttpErrorResponse({ status: 404, error: body });
    expect(await downloadErrorMessage(error)).toBe('Stored document file not found');
  });

  it('falls back safely for a malformed binary error', async () => {
    const body = new Blob([], { type: 'application/json' });
    Object.defineProperty(body, 'text', { value: async () => 'not json' });
    expect(
      await downloadErrorMessage(new HttpErrorResponse({ status: 500, error: body })),
    ).toContain('try again');
  });
});
