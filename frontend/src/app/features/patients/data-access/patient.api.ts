import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '../../../core/api/api-config';
import {
  Patient,
  PatientCreateRequest,
  PatientStatus,
  PatientUpdateRequest,
} from './patient.models';

@Injectable({ providedIn: 'root' })
export class PatientApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/patients`;

  list() {
    return this.http.get<Patient[]>(this.url);
  }

  getById(patientId: string) {
    return this.http.get<Patient>(`${this.url}/${patientId}`);
  }

  create(request: PatientCreateRequest) {
    return this.http.post<Patient>(this.url, request);
  }

  update(patientId: string, request: PatientUpdateRequest) {
    return this.http.put<Patient>(`${this.url}/${patientId}`, request);
  }

  changeStatus(patientId: string, status: PatientStatus) {
    return this.http.patch<Patient>(`${this.url}/${patientId}/status`, { status });
  }
}
