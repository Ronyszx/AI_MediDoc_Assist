import { MedicalDocument } from '../app/features/documents/data-access/document.models';
import { Patient } from '../app/features/patients/data-access/patient.models';

// Fictional test fixtures, never loaded by the application or sent to the live backend.
export const patientFixture: Patient = {
  id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
  mrn: 'TEST-1001',
  firstName: 'Ada',
  lastName: 'Morgan',
  dateOfBirth: '1987-04-12',
  gender: 'FEMALE',
  phone: null,
  email: null,
  status: 'ACTIVE',
  createdAt: '2026-10-08T09:00:00',
  updatedAt: null,
};

export const documentFixture: MedicalDocument = {
  id: 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',
  patientId: patientFixture.id,
  originalFileName: 'sample-report.pdf',
  mimeType: 'application/pdf',
  fileSizeBytes: 2048,
  documentType: 'LAB_REPORT',
  status: 'UPLOADED',
  documentDate: null,
  description: null,
  uploadedAt: '2026-10-08T09:30:00',
  createdAt: '2026-10-08T09:30:00',
  updatedAt: null,
};
