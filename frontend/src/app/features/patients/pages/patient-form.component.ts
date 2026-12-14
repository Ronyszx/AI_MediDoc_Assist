import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, finalize, of, switchMap, tap } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api-error';
import { IconComponent } from '../../../shared/ui/icon.component';
import { PatientApi } from '../data-access/patient.api';
import { Gender, PatientStatus } from '../data-access/patient.models';
import { localToday, pastOrPresentDate, trimmedRequired } from '../patient-form.validators';

@Component({
  selector: 'ma-patient-form',
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  templateUrl: './patient-form.component.html',
  styleUrl: './patient-form.component.scss',
})
export class PatientFormComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly patientApi = inject(PatientApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly patientId = signal<string | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly saveError = signal<string | null>(null);
  readonly today = localToday();
  readonly form = this.formBuilder.nonNullable.group({
    mrn: ['', [trimmedRequired, Validators.maxLength(50)]],
    firstName: ['', [trimmedRequired, Validators.maxLength(100)]],
    lastName: ['', [trimmedRequired, Validators.maxLength(100)]],
    dateOfBirth: ['', [Validators.required, pastOrPresentDate]],
    gender: ['UNKNOWN' as Gender, Validators.required],
    phone: ['', Validators.maxLength(20)],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    status: ['ACTIVE' as PatientStatus, Validators.required],
  });

  constructor() {
    this.route.paramMap
      .pipe(
        tap((params) => {
          const id = params.get('patientId');
          this.patientId.set(id);
          this.loading.set(!!id);
          this.loadError.set(null);
          this.saveError.set(null);
          this.form.reset();
          if (id) {
            this.form.controls.mrn.disable();
          } else {
            this.form.controls.mrn.enable();
          }
        }),
        switchMap((params) => {
          const id = params.get('patientId');
          return id
            ? this.patientApi.getById(id).pipe(
                catchError((error) => {
                  this.loadError.set(apiErrorMessage(error));
                  return of(null);
                }),
              )
            : of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((patient) => {
        if (patient) {
          this.form.patchValue({
            ...patient,
            phone: patient.phone ?? '',
            email: patient.email ?? '',
          });
        }
        this.loading.set(false);
      });
  }

  savePatient(): void {
    if (this.saving() || this.loading() || this.loadError()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }
    const { mrn, status, ...values } = this.form.getRawValue();
    const details = {
      ...values,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      phone: values.phone.trim() || null,
      email: values.email.trim() || null,
    };
    const id = this.patientId();
    const request = id
      ? this.patientApi.update(id, { ...details, status })
      : this.patientApi.create({ ...details, mrn: mrn.trim() });

    this.saving.set(true);
    this.saveError.set(null);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (patient) => void this.router.navigate(['/patients', patient.id]),
        error: (error) => this.saveError.set(apiErrorMessage(error)),
      });
  }

  fieldError(field: keyof typeof this.form.controls): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.hasError('required')) return 'This field is required.';
    if (control.hasError('maxlength')) return 'This value is too long.';
    if (control.hasError('email')) return 'Enter a valid email address.';
    if (control.hasError('birthDate')) return 'Enter a valid date that is not in the future.';
    return 'Please check this value.';
  }
}
