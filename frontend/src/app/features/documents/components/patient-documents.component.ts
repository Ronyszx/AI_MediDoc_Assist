import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { SessionService } from '../../../core/auth/session.service';
import { apiErrorMessage, downloadErrorMessage } from '../../../core/api/api-error';
import { IconComponent } from '../../../shared/ui/icon.component';
import { StatusPillComponent } from '../../../shared/ui/status-pill.component';
import { DocumentApi } from '../data-access/document.api';
import { DocumentType, MedicalDocument } from '../data-access/document.models';
import { DOCUMENT_TYPE_LABELS, documentFileSize } from '../document.presentation';
import { DocumentReviewComponent } from './document-review.component';

@Component({
  selector: 'ma-patient-documents',
  imports: [
    DatePipe,
    TitleCasePipe,
    ReactiveFormsModule,
    IconComponent,
    StatusPillComponent,
    DocumentReviewComponent,
  ],
  templateUrl: './patient-documents.component.html',
  styleUrl: './patient-documents.component.scss',
})
export class PatientDocumentsComponent {
  readonly canEdit = inject(SessionService).canEdit;
  private readonly documentApi = inject(DocumentApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadCount = signal(0);

  readonly patientId = input.required<string>();
  readonly documents = signal<MedicalDocument[]>([]);
  readonly reviewId = signal<string | null>(null);
  readonly loading = signal(true);
  readonly listError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly success = signal<string | null>(null);
  readonly uploadOpen = signal(false);
  readonly selectedFile = signal<File | null>(null);
  readonly uploading = signal(false);
  readonly downloadingId = signal<string | null>(null);
  readonly dragActive = signal(false);
  readonly documentType = new FormControl<DocumentType>('OTHER', { nonNullable: true });
  readonly documentTypes = Object.entries(DOCUMENT_TYPE_LABELS) as [DocumentType, string][];
  readonly typeLabels = DOCUMENT_TYPE_LABELS;
  readonly fileSize = documentFileSize;

  constructor() {
    effect((onCleanup) => {
      const patientId = this.patientId();
      this.reloadCount();
      this.loading.set(true);
      this.listError.set(null);
      this.documents.set([]);
      this.reviewId.set(null);
      const subscription = this.documentApi.listForPatient(patientId).subscribe({
        next: (documents) => {
          this.documents.set(documents);
          this.loading.set(false);
        },
        error: (error) => {
          this.listError.set(apiErrorMessage(error));
          this.loading.set(false);
        },
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  reloadDocuments(): void {
    this.reloadCount.update((count) => count + 1);
  }

  toggleUpload(): void {
    if (this.uploading()) return;
    this.uploadOpen.update((open) => !open);
    this.selectedFile.set(null);
    this.actionError.set(null);
    this.success.set(null);
  }

  chooseFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectFile(input.files?.item(0) ?? null);
    input.value = '';
  }

  allowDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragActive.set(true);
  }

  dropFile(event: DragEvent): void {
    event.preventDefault();
    this.dragActive.set(false);
    if (this.uploading()) return;
    const files = event.dataTransfer?.files;
    if (files && files.length > 1) {
      this.actionError.set('Choose one PDF at a time.');
      return;
    }
    this.selectFile(files?.item(0) ?? null);
  }

  selectFile(file: File | null): void {
    this.selectedFile.set(null);
    this.actionError.set(null);
    if (!file) return;
    if (
      !file.name.toLowerCase().endsWith('.pdf') ||
      (file.type && file.type !== 'application/pdf')
    ) {
      this.actionError.set('Only PDF documents are supported.');
    } else if (file.size === 0) {
      this.actionError.set('This PDF is empty. Choose another file.');
    } else if (file.size > 25 * 1024 * 1024) {
      this.actionError.set(
        'Choose a PDF smaller than 25 MB. The server also checks the total request size.',
      );
    } else {
      this.selectedFile.set(file);
    }
  }

  uploadDocument(): void {
    const file = this.selectedFile();
    if (!file || this.uploading()) return;
    this.uploading.set(true);
    this.actionError.set(null);
    this.documentApi
      .upload(this.patientId(), file, this.documentType.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.uploading.set(false)),
      )
      .subscribe({
        next: (document) => {
          this.documents.update((documents) => [document, ...documents]);
          this.selectedFile.set(null);
          this.uploadOpen.set(false);
          this.success.set('PDF uploaded and linked to this patient.');
        },
        error: (error) => this.actionError.set(apiErrorMessage(error)),
      });
  }

  downloadDocument(document: MedicalDocument): void {
    if (this.downloadingId()) return;
    this.downloadingId.set(document.id);
    this.actionError.set(null);
    this.documentApi
      .download(document.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.downloadingId.set(null)),
      )
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const link = window.document.createElement('a');
          link.href = url;
          link.download = document.originalFileName;
          window.document.body.appendChild(link);
          link.click();
          link.remove();
          this.success.set('PDF download requested. Check your browser downloads.');
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        error: async (error) => this.actionError.set(await downloadErrorMessage(error)),
      });
  }
}
