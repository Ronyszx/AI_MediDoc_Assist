import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api-error';
import { IconComponent } from '../../../shared/ui/icon.component';
import { DocumentReviewApi, PassageSearchResult } from '../data-access/document-review.api';

@Component({
  selector: 'ma-passage-search',
  imports: [DecimalPipe, ReactiveFormsModule, IconComponent],
  templateUrl: './passage-search.component.html',
  styleUrl: './passage-search.component.scss',
})
export class PassageSearchComponent {
  private readonly api = inject(DocumentReviewApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly documentId = input.required<string>();
  readonly query = new FormControl('', { nonNullable: true });
  readonly searching = signal(false);
  readonly result = signal<PassageSearchResult | null>(null);
  readonly error = signal('');

  search(): void {
    if (this.searching()) return;
    const query = this.query.value.trim();
    this.result.set(null);
    if (!query) {
      this.error.set('Enter a phrase to search for.');
      return;
    }

    this.error.set('');
    this.searching.set(true);
    this.api
      .searchPassages(this.documentId(), query)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.searching.set(false)),
      )
      .subscribe({
        next: (result) => this.result.set(result),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }
}
