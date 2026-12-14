import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { SessionService } from '../../../core/auth/session.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { IconComponent } from '../../../shared/ui/icon.component';
import { StatusPillComponent } from '../../../shared/ui/status-pill.component';
import { PatientApi } from '../data-access/patient.api';
import { Patient, PatientStatus } from '../data-access/patient.models';
import { patientAvatarTone, patientInitials } from '../patient.presentation';

@Component({
  selector: 'ma-patient-directory',
  imports: [RouterLink, DatePipe, TitleCasePipe, IconComponent, StatusPillComponent],
  templateUrl: './patient-directory.component.html',
  styleUrl: './patient-directory.component.scss',
})
export class PatientDirectoryComponent {
  readonly canEdit = inject(SessionService).canEdit;
  private readonly patientApi = inject(PatientApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly patients = signal<Patient[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly search = signal('');
  readonly statusFilter = signal<PatientStatus | 'ALL'>('ALL');
  readonly sort = signal<'RECENT' | 'NAME'>('RECENT');
  readonly activeCount = computed(
    () => this.patients().filter((patient) => patient.status === 'ACTIVE').length,
  );
  readonly inactiveCount = computed(() => this.patients().length - this.activeCount());
  readonly visiblePatients = computed(() => {
    const query = this.search().trim().toLowerCase();
    const status = this.statusFilter();
    const matches = this.patients().filter(
      (patient) =>
        (status === 'ALL' || patient.status === status) &&
        `${patient.firstName} ${patient.lastName} ${patient.mrn}`.toLowerCase().includes(query),
    );
    return matches.sort((a, b) =>
      this.sort() === 'NAME'
        ? `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`)
        : b.createdAt.localeCompare(a.createdAt),
    );
  });
  readonly initials = patientInitials;
  readonly avatarTone = patientAvatarTone;

  constructor() {
    this.loadPatients();
  }

  loadPatients(): void {
    if (!this.loading()) {
      this.loading.set(true);
      this.error.set(null);
      this.patientApi
        .list()
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.loading.set(false)),
        )
        .subscribe({
          next: (patients) => this.patients.set(patients),
          error: (error) => this.error.set(apiErrorMessage(error)),
        });
    }
  }

  updateSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  updateSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as 'RECENT' | 'NAME');
  }

  clearFilters(): void {
    this.search.set('');
    this.statusFilter.set('ALL');
  }
}
