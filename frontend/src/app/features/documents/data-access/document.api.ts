import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '../../../core/api/api-config';
import { DocumentType, MedicalDocument } from './document.models';

@Injectable({ providedIn: 'root' })
export class DocumentApi {
  private readonly http = inject(HttpClient);

  listForPatient(patientId: string) {
    return this.http.get<MedicalDocument[]>(`${API_BASE_URL}/patients/${patientId}/documents`);
  }

  upload(patientId: string, file: File, documentType: DocumentType) {
    const body = new FormData();
    body.append('file', file);
    body.append('documentType', documentType);
    // The browser sets the multipart boundary; do not set Content-Type manually.
    return this.http.post<MedicalDocument>(
      `${API_BASE_URL}/patients/${patientId}/documents/upload`,
      body,
    );
  }

  download(documentId: string) {
    return this.http.get(`${API_BASE_URL}/documents/${documentId}/download`, {
      responseType: 'blob',
      headers: { Accept: 'application/pdf, application/json' },
    });
  }
}
