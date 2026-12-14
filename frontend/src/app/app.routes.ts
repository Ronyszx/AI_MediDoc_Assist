import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { SessionService } from './core/auth/session.service';

const editorOnly: CanActivateFn = () =>
  inject(SessionService).canEdit() || inject(Router).parseUrl('/patients');

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'patients' },
  {
    path: 'patients',
    title: 'Patients | MediAssist',
    loadComponent: () =>
      import('./features/patients/pages/patient-directory.component').then(
        (m) => m.PatientDirectoryComponent,
      ),
  },
  {
    path: 'patients/new',
    canActivate: [editorOnly],
    title: 'Register Patient | MediAssist',
    loadComponent: () =>
      import('./features/patients/pages/patient-form.component').then(
        (m) => m.PatientFormComponent,
      ),
  },
  {
    path: 'patients/:patientId/edit',
    canActivate: [editorOnly],
    title: 'Edit Patient | MediAssist',
    loadComponent: () =>
      import('./features/patients/pages/patient-form.component').then(
        (m) => m.PatientFormComponent,
      ),
  },
  {
    path: 'patients/:patientId',
    title: 'Patient Record | MediAssist',
    loadComponent: () =>
      import('./features/patients/pages/patient-record.component').then(
        (m) => m.PatientRecordComponent,
      ),
  },
  {
    path: 'guide',
    title: 'Workspace Guide | MediAssist',
    loadComponent: () =>
      import('./features/guide/workspace-guide.component').then((m) => m.WorkspaceGuideComponent),
  },
  { path: '**', redirectTo: 'patients' },
];
