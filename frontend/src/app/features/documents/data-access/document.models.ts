export type DocumentType =
  | 'LAB_REPORT'
  | 'PRESCRIPTION'
  | 'DISCHARGE_SUMMARY'
  | 'REFERRAL'
  | 'INSURANCE'
  | 'CONSENT_FORM'
  | 'IDENTIFICATION'
  | 'OTHER';

export interface MedicalDocument {
  id: string;
  patientId: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  documentType: DocumentType;
  status: 'UPLOADED' | 'ARCHIVED';
  documentDate: string | null;
  description: string | null;
  uploadedAt: string;
  createdAt: string;
  updatedAt: string | null;
}
