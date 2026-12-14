import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { downloadErrorMessage } from '../../../core/api/api-error';
import { DocumentApi } from '../data-access/document.api';
import { MedicalDocument } from '../data-access/document.models';

@Component({
  selector: 'ma-original-pdf',
  templateUrl: './original-pdf.component.html',
  styleUrl: './original-pdf.component.scss',
})
export class OriginalPdfComponent implements AfterViewInit {
  private readonly api = inject(DocumentApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private loadingTask?: PDFDocumentLoadingTask;
  private reader?: PDFDocumentProxy;
  readonly document = input.required<MedicalDocument>();
  readonly closed = output<void>();
  readonly downloadUrl = signal('');
  readonly page = signal(0);
  readonly total = signal(0);
  readonly rendering = signal(false);
  readonly error = signal('');

  constructor() {
    this.destroyRef.onDestroy(() => {
      void this.loadingTask?.destroy();
      if (this.downloadUrl()) URL.revokeObjectURL(this.downloadUrl());
    });
  }

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
    this.load();
  }

  load(): void {
    this.error.set('');
    this.api
      .download(this.document().id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => void this.open(blob),
        error: async (error) => this.error.set(await downloadErrorMessage(error)),
      });
  }

  private async open(blob: Blob): Promise<void> {
    try {
      if (blob.type.split(';')[0] !== 'application/pdf') {
        this.error.set('The server did not return a PDF.');
        return;
      }
      this.downloadUrl.set(URL.createObjectURL(blob));
      const [pdfjs, data] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        blob.arrayBuffer(),
      ]);
      if (this.destroyRef.destroyed) return;
      const assets = new URL('assets/pdfjs/', window.document.baseURI).href;
      pdfjs.GlobalWorkerOptions.workerSrc = assets + 'pdf.worker.min.mjs';
      this.loadingTask = pdfjs.getDocument({
        data,
        cMapUrl: assets + 'cmaps/',
        standardFontDataUrl: assets + 'standard_fonts/',
        wasmUrl: assets + 'wasm/',
        iccUrl: assets + 'iccs/',
      });
      this.reader = await this.loadingTask.promise;
      if (this.destroyRef.destroyed) return;
      this.total.set(this.reader.numPages);
      await this.showPage(1);
    } catch {
      if (!this.destroyRef.destroyed)
        this.error.set('The PDF could not be previewed. You can download the original file.');
    }
  }

  async showPage(number: number): Promise<void> {
    if (!this.reader || this.rendering() || number < 1 || number > this.total()) return;
    this.rendering.set(true);
    try {
      const page = await this.reader.getPage(number);
      if (this.destroyRef.destroyed) return;
      const canvas = this.canvas().nativeElement;
      const natural = page.getViewport({ scale: 1 });
      const width = Math.max(1, this.dialog().nativeElement.clientWidth - 32);
      const scale = Math.min(
        (width * Math.min(window.devicePixelRatio || 1, 2)) / natural.width,
        4096 / Math.max(natural.width, natural.height),
      );
      const viewport = page.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      if (this.destroyRef.destroyed) return;
      this.page.set(number);
      canvas.parentElement?.scrollTo(0, 0);
    } catch {
      if (!this.destroyRef.destroyed)
        this.error.set('This page could not be displayed. You can download the original file.');
    } finally {
      this.rendering.set(false);
    }
  }
}
