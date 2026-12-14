import { DocumentType } from './data-access/document.models';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  LAB_REPORT: 'Lab report',
  PRESCRIPTION: 'Prescription',
  DISCHARGE_SUMMARY: 'Discharge summary',
  REFERRAL: 'Referral',
  INSURANCE: 'Insurance',
  CONSENT_FORM: 'Consent form',
  IDENTIFICATION: 'Identification',
  OTHER: 'Other document',
};

export function documentFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
