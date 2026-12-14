import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { patientFixture } from '../../../../testing/fixtures';
import { PatientFormComponent } from './patient-form.component';

describe('Patient registration and editing', () => {
  let fixture: ComponentFixture<PatientFormComponent>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  function setup(patientId?: string): void {
    TestBed.configureTestingModule({
      imports: [PatientFormComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap(patientId ? { patientId } : {})) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(PatientFormComponent);
  }
  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  it('does not send invalid forms to the backend', async () => {
    setup();
    fixture.componentInstance.savePatient();
    http.expectNone('/api/v1/patients');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('This field is required.');
  });

  it('trims required values, normalizes optional fields and prevents double submission', async () => {
    setup();
    fixture.componentInstance.form.patchValue({
      mrn: ' TEST-1001 ',
      firstName: ' Ada ',
      lastName: ' Morgan ',
      dateOfBirth: '1987-04-12',
      gender: 'FEMALE',
    });
    fixture.componentInstance.savePatient();
    fixture.componentInstance.savePatient();
    const request = http.expectOne('/api/v1/patients');
    expect(request.request.body).toEqual({
      mrn: 'TEST-1001',
      firstName: 'Ada',
      lastName: 'Morgan',
      dateOfBirth: '1987-04-12',
      gender: 'FEMALE',
      phone: null,
      email: null,
    });
    request.flush(patientFixture);
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/patients', patientFixture.id]);
  });

  it('shows duplicate MRN errors without losing the entered values', async () => {
    setup();
    fixture.componentInstance.form.patchValue({
      mrn: 'TEST-1001',
      firstName: 'Ada',
      lastName: 'Morgan',
      dateOfBirth: '1987-04-12',
    });
    fixture.componentInstance.savePatient();
    http
      .expectOne('/api/v1/patients')
      .flush({ message: 'Patient MRN already exists.' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(fixture.componentInstance.saveError()).toBe('Patient MRN already exists.');
    expect(fixture.componentInstance.form.controls.firstName.value).toBe('Ada');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('loads an edit form with a read-only MRN and sends the correct update DTO', async () => {
    setup(patientFixture.id);
    http.expectOne(`/api/v1/patients/${patientFixture.id}`).flush(patientFixture);
    await fixture.whenStable();
    expect(fixture.componentInstance.form.controls.mrn.disabled).toBe(true);
    fixture.componentInstance.form.controls.status.setValue('INACTIVE');
    fixture.componentInstance.savePatient();
    const request = http.expectOne(`/api/v1/patients/${patientFixture.id}`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.mrn).toBeUndefined();
    expect(request.request.body.status).toBe('INACTIVE');
    request.flush({ ...patientFixture, status: 'INACTIVE' });
  });
});
