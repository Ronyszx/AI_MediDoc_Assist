import { Patient } from './data-access/patient.models';

export function patientInitials(patient: Pick<Patient, 'firstName' | 'lastName'>): string {
  return `${patient.firstName.charAt(0)}${patient.lastName.charAt(0)}`.toUpperCase();
}

export function patientAvatarTone(patientId: string): string {
  const tones = ['mint', 'blue', 'sand', 'rose'];
  const sum = [...patientId].reduce((total, character) => total + character.charCodeAt(0), 0);
  return tones[sum % tones.length];
}
