import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { EMPTY, finalize, map, of, switchMap, tap } from 'rxjs';
import { SessionService } from '../../../core/auth/session.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { IconComponent } from '../../../shared/ui/icon.component';
import {
  DocumentAnswer,
  DocumentPassage,
  DocumentReviewApi,
} from '../data-access/document-review.api';
import { MedicalDocument } from '../data-access/document.models';
import { PassageSearchComponent } from './passage-search.component';
import { OriginalPdfComponent } from './original-pdf.component';

@Component({
  selector: 'ma-document-review',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    IconComponent,
    PassageSearchComponent,
    OriginalPdfComponent,
  ],
  templateUrl: './document-review.component.html',
  styleUrl: './document-review.component.scss',
})
export class DocumentReviewComponent implements OnInit {
  readonly canEdit = inject(SessionService).canEdit;
  private readonly api = inject(DocumentReviewApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sourceDetails = viewChildren<ElementRef<HTMLDetailsElement>>('sourceDetails');
  readonly document = input.required<MedicalDocument>();
  readonly closed = output<void>();
  readonly pdfOpener = signal<HTMLButtonElement | null>(null);
  readonly question = new FormControl('', { nonNullable: true });
  readonly stage = signal<'checking' | 'unavailable' | 'prepare' | 'ready'>('checking');
  readonly mode = signal<'question' | 'search'>('question');
  readonly activity = signal('');
  readonly error = signal('');
  readonly answer = signal<DocumentAnswer | null>(null);
  private readonly passages = signal<DocumentPassage[]>([]);
  readonly passageText = computed(
    () => new Map(this.passages().map((p) => [p.chunkId, p.chunkText])),
  );
  readonly answerParts = computed(() => {
    const result = this.answer();
    if (!result) return [];
    // The prompt numbers sources by retrieval order, independently of their document indices.
    return result.answer.split(/(\[Chunk \d+\])/gi).map((text) => {
      const match = /^\[Chunk (\d+)\]$/i.exec(text);
      const number = match ? Number(match[1]) : 0;
      return { text, citation: number >= 1 && number <= result.sources.length ? number : null };
    });
  });

  ngOnInit(): void {
    this.checkReadiness();
  }

  checkReadiness(): void {
    const id = this.document().id;
    this.stage.set('checking');
    this.error.set('');
    this.api
      .passages(id)
      .pipe(
        tap((passages) => this.passages.set(passages)),
        switchMap((passages) =>
          passages.length
            ? this.api.embeddedIds(id).pipe(map((ids) => passages.every((p) => ids.has(p.chunkId))))
            : of(false),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (ready) => this.stage.set(ready ? 'ready' : 'prepare'),
        error: (error) => {
          this.error.set(apiErrorMessage(error));
          this.stage.set('unavailable');
        },
      });
  }

  prepare(): void {
    if (!this.canEdit() || this.stage() !== 'prepare' || this.activity()) return;
    const id = this.document().id;
    this.error.set('');
    const existing = this.passages();
    this.activity.set(existing.length ? 'Indexing passages...' : 'Extracting PDF text...');
    const passages = existing.length
      ? of(existing)
      : this.api.extract(id).pipe(
          switchMap(() => {
            this.activity.set('Creating passages...');
            return this.api.chunk(id);
          }),
        );
    passages
      .pipe(
        tap((rows) => this.passages.set(rows)),
        switchMap((rows) => {
          if (!rows.length) {
            this.error.set('No readable passages were extracted. Try a PDF with selectable text.');
            return EMPTY;
          }
          this.activity.set('Indexing passages...');
          return this.api.embed(id);
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.activity.set('')),
      )
      .subscribe({
        next: () => this.stage.set('ready'),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  ask(): void {
    if (this.stage() !== 'ready' || this.activity()) return;
    const question = this.question.value.trim();
    this.error.set('');
    if (!question || question.length > 1000) {
      this.error.set('Enter a question between 1 and 1,000 characters.');
      return;
    }
    this.answer.set(null);
    this.activity.set('Reading the retrieved passages...');
    this.api
      .ask(this.document().id, question)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.activity.set('')),
      )
      .subscribe({
        next: (answer) => this.answer.set(answer),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  openCitation(number: number): void {
    const details = this.sourceDetails()[number - 1]?.nativeElement;
    if (details) {
      details.open = true;
      details.querySelector('summary')?.focus();
    }
  }
}
