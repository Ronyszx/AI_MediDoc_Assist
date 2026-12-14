import { SessionService } from '../auth/session.service';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { patientFixture, documentFixture } from '../../../testing/fixtures';
import { PatientApi } from '../../features/patients/data-access/patient.api';
import { DocumentApi } from '../../features/documents/data-access/document.api';
import { sessionInterceptor } from '../auth/session.interceptor';

describe('Spring Boot API contracts', () => {
  let http: HttpTestingController;
  let patients: PatientApi;
  let documents: DocumentApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([sessionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).restore().subscribe();
    http
      .expectOne('/api/v1/auth/session')
      .flush({ username: 'test', canEdit: true, csrfToken: 'test-token' });
    patients = TestBed.inject(PatientApi);
    documents = TestBed.inject(DocumentApi);
  });
  afterEach(() => http.verify());

  it('lists patients without adding an audit actor to reads', () => {
    patients.list().subscribe((result) => expect(result).toEqual([patientFixture]));
    const request = http.expectOne('/api/v1/patients');
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.has('X-Actor')).toBe(false);
    request.flush([patientFixture]);
  });

  it('gets one patient by ID', () => {
    patients.getById(patientFixture.id).subscribe();
    http.expectOne(`/api/v1/patients/${patientFixture.id}`).flush(patientFixture);
  });

  it('sends the session CSRF token when creating a patient', () => {
    const body = {
      mrn: 'TEST-1002',
      firstName: 'Ada',
      lastName: 'Morgan',
      dateOfBirth: '1987-04-12',
      gender: 'FEMALE' as const,
      phone: null,
      email: null,
    };
    patients.create(body).subscribe();
    const request = http.expectOne('/api/v1/patients');
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('X-CSRF-TOKEN')).toBe('test-token');
    expect(request.request.body).toEqual(body);
    request.flush(patientFixture);
  });

  it('uses PUT for demographic updates and PATCH for status changes', () => {
    const body = {
      firstName: 'Ada',
      lastName: 'Morgan',
      dateOfBirth: '1987-04-12',
      gender: 'FEMALE' as const,
      phone: null,
      email: null,
      status: 'INACTIVE' as const,
    };
    patients.update(patientFixture.id, body).subscribe();
    const update = http.expectOne(`/api/v1/patients/${patientFixture.id}`);
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual(body);
    update.flush(patientFixture);
    patients.changeStatus(patientFixture.id, 'INACTIVE').subscribe();
    const status = http.expectOne(`/api/v1/patients/${patientFixture.id}/status`);
    expect(status.request.method).toBe('PATCH');
    expect(status.request.body).toEqual({ status: 'INACTIVE' });
    expect(status.request.headers.get('X-CSRF-TOKEN')).toBe('test-token');
    status.flush(patientFixture);
  });

  it('lists only the selected patient documents', () => {
    documents.listForPatient(patientFixture.id).subscribe();
    http.expectOne(`/api/v1/patients/${patientFixture.id}/documents`).flush([documentFixture]);
  });

  it('uploads a multipart file and documentType without overriding its boundary', () => {
    const file = new File(['%PDF-1.7'], 'sample.pdf', { type: 'application/pdf' });
    documents.upload(patientFixture.id, file, 'LAB_REPORT').subscribe();
    const request = http.expectOne(`/api/v1/patients/${patientFixture.id}/documents/upload`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.get('file')).toEqual(file);
    expect(request.request.body.get('documentType')).toBe('LAB_REPORT');
    expect(request.request.headers.get('X-CSRF-TOKEN')).toBe('test-token');
    expect(request.request.headers.has('Content-Type')).toBe(false);
    request.flush(documentFixture);
  });

  it('downloads the PDF as a blob', () => {
    documents.download(documentFixture.id).subscribe();
    const request = http.expectOne(`/api/v1/documents/${documentFixture.id}/download`);
    expect(request.request.responseType).toBe('blob');
    expect(request.request.headers.get('Accept')).toBe('application/pdf, application/json');
    request.flush(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
  });
});
