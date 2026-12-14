import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { SessionService } from '../../../core/auth/session.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { IconComponent } from '../../../shared/ui/icon.component';
import { StatusPillComponent } from '../../../shared/ui/status-pill.component';
import { PatientDocumentsComponent } from '../../documents/components/patient-documents.component';
import { PatientApi } from '../data-access/patient.api';
import { Patient } from '../data-access/patient.models';
import { patientInitials } from '../patient.presentation';

@Component({
  selector: 'ma-patient-record',
  imports: [
    DatePipe,
    TitleCasePipe,
    RouterLink,
    IconComponent,
    StatusPillComponent,
    PatientDocumentsComponent,
  ],
  templateUrl: './patient-record.component.html',
  styleUrl: './patient-record.component.scss',
})
export class PatientRecordComponent {
  readonly canEdit = inject(SessionService).canEdit;
  private readonly patientApi = inject(PatientApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly patient = signal<Patient | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly initials = patientInitials;

  constructor() {
    this.route.paramMap
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
          this.patient.set(null);
        }),
        switchMap((params) =>
          this.patientApi.getById(params.get('patientId')!).pipe(
            catchError((error) => {
              this.error.set(apiErrorMessage(error));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((patient) => {
        this.patient.set(patient);
        this.loading.set(false);
      });
  }
}
