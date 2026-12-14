import { SessionService } from '../../../core/auth/session.service';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { documentFixture, patientFixture } from '../../../../testing/fixtures';
import { PatientDocumentsComponent } from './patient-documents.component';

describe('Patient document panel', () => {
  let fixture: ComponentFixture<PatientDocumentsComponent>;
  let http: HttpTestingController;
  const uploadUrl = `/api/v1/patients/${patientFixture.id}/documents/upload`;
  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [PatientDocumentsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).restore().subscribe();
    http
      .expectOne('/api/v1/auth/session')
      .flush({ username: 'test', canEdit: true, csrfToken: 'test-token' });
    fixture = TestBed.createComponent(PatientDocumentsComponent);
    fixture.componentRef.setInput('patientId', patientFixture.id);
    fixture.detectChanges();
    http.expectOne(`/api/v1/patients/${patientFixture.id}/documents`).flush([]);
    await fixture.whenStable();
  });
  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  it('renders an honest empty state', () => {
    expect(fixture.nativeElement.textContent).toContain('No documents yet');
  });

  it('hides both upload actions from reviewers', () => {
    TestBed.inject(SessionService).restore().subscribe();
    http
      .expectOne('/api/v1/auth/session')
      .flush({ username: 'read', canEdit: false, csrfToken: 'r' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Upload');
  });

  it('rejects unsupported extensions, incorrect MIME types and empty files', () => {
    const panel = fixture.componentInstance;
    panel.selectFile(new File(['text'], 'note.txt', { type: 'text/plain' }));
    expect(panel.selectedFile()).toBeNull();
    panel.selectFile(new File(['text'], 'note.pdf', { type: 'text/plain' }));
    expect(panel.selectedFile()).toBeNull();
    panel.selectFile(new File([], 'empty.pdf', { type: 'application/pdf' }));
    expect(panel.actionError()).toContain('empty');
  });

  it('rejects files above the configured frontend size limit', () => {
    const file = new File(['%PDF-1.7'], 'large.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: 25 * 1024 * 1024 + 1 });
    fixture.componentInstance.selectFile(file);
    expect(fixture.componentInstance.selectedFile()).toBeNull();
    expect(fixture.componentInstance.actionError()).toContain('25 MB');
  });

  it('uploads once, updates the list and clears selection after success', async () => {
    const panel = fixture.componentInstance;
    panel.uploadOpen.set(true);
    panel.selectFile(new File(['%PDF-1.7'], 'sample.pdf', { type: 'application/pdf' }));
    panel.documentType.setValue('LAB_REPORT');
    panel.uploadDocument();
    panel.uploadDocument();
    const request = http.expectOne(uploadUrl);
    expect(request.request.body.get('documentType')).toBe('LAB_REPORT');
    request.flush(documentFixture);
    await fixture.whenStable();
    expect(panel.documents()).toEqual([documentFixture]);
    expect(panel.selectedFile()).toBeNull();
    expect(panel.uploadOpen()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('sample-report.pdf');
  });

  it('retains the file so the user can retry a rejected upload', async () => {
    const panel = fixture.componentInstance;
    const file = new File(['%PDF-1.7'], 'sample.pdf', { type: 'application/pdf' });
    panel.selectFile(file);
    panel.uploadDocument();
    http.expectOne(uploadUrl).flush({}, { status: 413, statusText: 'Payload Too Large' });
    await fixture.whenStable();
    expect(panel.selectedFile()).toBe(file);
    expect(panel.uploading()).toBe(false);
    expect(panel.actionError()).toContain('server limit');
  });
});
