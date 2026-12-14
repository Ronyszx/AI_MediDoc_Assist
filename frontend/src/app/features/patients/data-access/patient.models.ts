export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'UNKNOWN';
export type PatientStatus = 'ACTIVE' | 'INACTIVE';

export interface Patient {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string | null;
  email: string | null;
  status: PatientStatus;
  createdAt: string;
  updatedAt: string | null;
}

export interface PatientCreateRequest {
  mrn: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string | null;
  email: string | null;
}

export interface PatientUpdateRequest extends Omit<PatientCreateRequest, 'mrn'> {
  status: PatientStatus;
}
