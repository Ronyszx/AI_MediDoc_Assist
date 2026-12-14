import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, of, throwError } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-config';

export interface DocumentPassage {
  chunkId: string;
  chunkText: string;
}

export interface PassageSearchResult {
  documentId: string;
  query: string;
  modelName: string;
  matches: (DocumentPassage & { chunkIndex: number; similarityScore: number; modelName: string })[];
}

export interface AnswerSource {
  chunkId: string;
  chunkIndex: number;
  similarityScore: number;
  preview: string;
}

export interface DocumentAnswer {
  documentId: string;
  question: string;
  answer: string;
  modelName: string;
  sources: AnswerSource[];
  answeredAt: string;
}

@Injectable({ providedIn: 'root' })
export class DocumentReviewApi {
  private readonly http = inject(HttpClient);

  passages(id: string) {
    return this.http
      .get<DocumentPassage[]>(this.url(id, 'chunks'))
      .pipe(
        catchError((error: HttpErrorResponse) =>
          error.status === 404 && error.error?.error === 'Document Extraction Not Found'
            ? of([])
            : throwError(() => error),
        ),
      );
  }

  embeddedIds(id: string) {
    return this.http.get<{ chunkId: string }[]>(this.url(id, 'embeddings')).pipe(
      map((rows) => new Set(rows.map((row) => row.chunkId))),
      catchError((error: HttpErrorResponse) =>
        error.status === 404 && error.error?.error === 'Document Embeddings Not Found'
          ? of(new Set<string>())
          : throwError(() => error),
      ),
    );
  }

  extract(id: string) {
    return this.http.post(this.url(id, 'extract'), null);
  }

  chunk(id: string) {
    return this.http.post<DocumentPassage[]>(this.url(id, 'chunk'), null);
  }

  embed(id: string) {
    return this.http.post(this.url(id, 'embeddings'), null);
  }

  ask(id: string, question: string) {
    return this.http.post<DocumentAnswer>(this.url(id, 'questions'), { question, topK: 5 });
  }

  searchPassages(id: string, query: string) {
    return this.http.post<PassageSearchResult>(this.url(id, 'semantic-search'), { query, topK: 5 });
  }

  private url(id: string, action: string) {
    return `${API_BASE_URL}/documents/${id}/${action}`;
  }
}
