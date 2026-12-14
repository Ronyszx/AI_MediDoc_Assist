import { SessionService } from '../../../core/auth/session.service';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { patientFixture } from '../../../../testing/fixtures';
import { Patient } from '../data-access/patient.models';
import { PatientDirectoryComponent } from './patient-directory.component';

describe('Patient directory', () => {
  let fixture: ComponentFixture<PatientDirectoryComponent>;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PatientDirectoryComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).restore().subscribe();
    http
      .expectOne('/api/v1/auth/session')
      .flush({ username: 'test', canEdit: true, csrfToken: 'test-token' });
    fixture = TestBed.createComponent(PatientDirectoryComponent);
  });
  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  async function load(patients: Patient[]): Promise<void> {
    http.expectOne('/api/v1/patients').flush(patients);
    await fixture.whenStable();
  }

  it('renders real response data and derived counts', async () => {
    await load([patientFixture]);
    expect(fixture.nativeElement.textContent).toContain('Ada Morgan');
    expect(fixture.componentInstance.activeCount()).toBe(1);
    expect(fixture.componentInstance.inactiveCount()).toBe(0);
  });

  it('filters by name, MRN and patient status', async () => {
    const inactive: Patient = {
      ...patientFixture,
      id: 'other-id',
      mrn: 'TEST-2002',
      firstName: 'Sam',
      status: 'INACTIVE',
    };
    await load([patientFixture, inactive]);
    fixture.componentInstance.search.set('test-2002');
    expect(fixture.componentInstance.visiblePatients()).toEqual([inactive]);
    fixture.componentInstance.search.set('ada');
    expect(fixture.componentInstance.visiblePatients()).toEqual([patientFixture]);
    fixture.componentInstance.clearFilters();
    fixture.componentInstance.statusFilter.set('INACTIVE');
    expect(fixture.componentInstance.visiblePatients()).toEqual([inactive]);
  });

  it('renders an empty state instead of invented patient records', async () => {
    await load([]);
    expect(fixture.nativeElement.textContent).toContain('Your first patient starts here');
    expect(fixture.nativeElement.querySelector('tbody')).toBeNull();
  });

  it('blocks duplicate requests while loading and allows retry after failure', async () => {
    fixture.componentInstance.loadPatients();
    http.expectOne('/api/v1/patients').error(new ProgressEvent('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('port 8080');
    fixture.componentInstance.loadPatients();
    await load([patientFixture]);
    expect(fixture.componentInstance.error()).toBeNull();
  });
});
