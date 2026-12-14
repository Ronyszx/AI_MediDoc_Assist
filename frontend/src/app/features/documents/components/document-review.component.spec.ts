import { SessionService } from '../../../core/auth/session.service';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { documentFixture } from '../../../../testing/fixtures';
import { sessionInterceptor } from '../../../core/auth/session.interceptor';
import { DocumentReviewComponent } from './document-review.component';

describe('Document review', () => {
  const base = `/api/v1/documents/${documentFixture.id}`;
  const rows = [
    { chunkId: 'earlier', chunkText: 'An earlier entry.' },
    { chunkId: 'later', chunkText: 'The full passage about the investigation.' },
  ];
  let fixture: ComponentFixture<DocumentReviewComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DocumentReviewComponent],
      providers: [
        provideHttpClient(withInterceptors([sessionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).restore().subscribe();
    http
      .expectOne('/api/v1/auth/session')
      .flush({ username: 'test', canEdit: true, csrfToken: 'test-token' });
    fixture = TestBed.createComponent(DocumentReviewComponent);
    fixture.componentRef.setInput('document', documentFixture);
    fixture.detectChanges();
  });
  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  it('prepares a new upload on request, stops on a failed stage, and resumes indexing on retry', () => {
    http
      .expectOne(base + '/chunks')
      .flush({ error: 'Document Extraction Not Found' }, { status: 404, statusText: 'Not Found' });
    const panel = fixture.componentInstance;
    expect(panel.stage()).toBe('prepare');
    panel.prepare();
    panel.prepare();
    http.expectOne({ method: 'POST', url: base + '/extract' }).flush({});
    http.expectOne({ method: 'POST', url: base + '/chunk' }).flush(rows);
    http
      .expectOne({ method: 'POST', url: base + '/embeddings' })
      .flush(
        { message: 'Embedding service unavailable' },
        { status: 503, statusText: 'Unavailable' },
      );
    expect(panel.stage()).toBe('prepare');
    expect(panel.error()).toContain('Embedding service');
    panel.prepare();
    http.expectOne({ method: 'POST', url: base + '/embeddings' }).flush({});
    expect(panel.stage()).toBe('ready');
  });

  it('tells reviewers when an editor needs to prepare the document', () => {
    TestBed.inject(SessionService).restore().subscribe();
    http
      .expectOne('/api/v1/auth/session')
      .flush({ username: 'read', canEdit: false, csrfToken: 'r' });
    http
      .expectOne(base + '/chunks')
      .flush({ error: 'Document Extraction Not Found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('An editor needs to prepare');
    fixture.componentInstance.prepare();
    http.expectNone(base + '/extract');
  });

  it('requires all passages to have embeddings', () => {
    http.expectOne(base + '/chunks').flush(rows);
    http.expectOne(base + '/embeddings').flush([rows[1]]);
    expect(fixture.componentInstance.stage()).toBe('prepare');
  });

  it('submits a passage search in the selected document and keeps the response in rank order', async () => {
    http.expectOne(base + '/chunks').flush(rows);
    http.expectOne(base + '/embeddings').flush(rows);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const searchMode = Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent.trim() === 'Search passages',
    )!;
    searchMode.click();
    fixture.detectChanges();
    expect(searchMode.getAttribute('aria-pressed')).toBe('true');
    const form = root.querySelector<HTMLFormElement>('form[role="search"]')!;
    const input = form.querySelector('input')!;
    const submit = () =>
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    submit();
    http.expectNone(base + '/semantic-search');
    input.value = '  follow-up  ';
    input.dispatchEvent(new Event('input'));
    expect(submit()).toBe(false);
    submit();
    const request = http.expectOne({ method: 'POST', url: base + '/semantic-search' });
    expect(request.request.body).toEqual({ query: 'follow-up', topK: 5 });
    expect(request.request.headers.get('X-CSRF-TOKEN')).toBe('test-token');
    request.flush({
      documentId: documentFixture.id,
      query: 'follow-up',
      modelName: 'test',
      matches: [
        { ...rows[1], chunkIndex: 14, similarityScore: 0.79, modelName: 'test' },
        { ...rows[0], chunkIndex: 0, similarityScore: 0.63, modelName: 'test' },
      ],
    });
    await fixture.whenStable();
    expect(Array.from(root.querySelectorAll('blockquote'), (p) => p.textContent)).toEqual([
      rows[1].chunkText,
      rows[0].chunkText,
    ]);
    expect(root.textContent).toContain('Document passage 15');
    submit();
    http
      .expectOne(base + '/semantic-search')
      .flush(
        { message: 'Embedding service unavailable' },
        { status: 503, statusText: 'Unavailable' },
      );
    await fixture.whenStable();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Embedding service unavailable',
    );
    expect(root.querySelectorAll('blockquote')).toHaveLength(0);
    submit();
    http.expectOne(base + '/semantic-search').flush({ query: 'follow-up', matches: [] });
    await fixture.whenStable();
    expect(root.textContent).toContain('No passages returned');
  });

  it('preserves a document lookup error instead of offering preparation', () => {
    http
      .expectOne(base + '/chunks')
      .flush(
        { error: 'Medical Document Not Found', message: 'Document unavailable' },
        { status: 404, statusText: 'Not Found' },
      );
    expect(fixture.componentInstance.stage()).toBe('unavailable');
    expect(fixture.componentInstance.error()).toBe('Document unavailable');
  });

  it('opens the full passage by source ID even when retrieval order differs from document order', async () => {
    http.expectOne(base + '/chunks').flush(rows);
    http.expectOne(base + '/embeddings').flush(rows);
    const panel = fixture.componentInstance;
    panel.question.setValue('   ');
    panel.ask();
    http.expectNone(base + '/questions');
    panel.question.setValue('  What was investigated?  ');
    fixture.detectChanges();
    const submit = new Event('submit', { bubbles: true, cancelable: true });
    fixture.nativeElement.querySelector('form').dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
    const request = http.expectOne({ method: 'POST', url: base + '/questions' });
    expect(request.request.body).toEqual({ question: 'What was investigated?', topK: 5 });
    expect(request.request.headers.get('X-CSRF-TOKEN')).toBe('test-token');
    request.flush({
      documentId: documentFixture.id,
      question: 'What was investigated?',
      answer: 'Investigation [Chunk 1]. Unknown [Chunk 9].',
      modelName: 'test-model',
      answeredAt: '2026-10-12T10:00:00',
      sources: [
        { chunkId: 'later', chunkIndex: 84, preview: 'The full...', similarityScore: 0.62 },
      ],
    });
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('button.citation')).toHaveLength(1);
    el.querySelector<HTMLButtonElement>('button.citation')!.click();
    expect(el.querySelector('details')!.open).toBe(true);
    expect(el.querySelector('blockquote')!.textContent).toBe(rows[1].chunkText);
  });

  it('returns from the original PDF to the same expanded source and releases its URL', async () => {
    // jsdom does not implement the native PDF viewer or modal dialog behavior.
    const dialogPrototype = HTMLDialogElement.prototype;
    const originalShowModal = Object.getOwnPropertyDescriptor(dialogPrototype, 'showModal');
    Object.defineProperty(dialogPrototype, 'showModal', {
      configurable: true,
      value() {
        this.open = true;
      },
    });
    const release = vi.fn();
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL() {
          return 'blob:http://localhost/test-pdf';
        }
        static override revokeObjectURL = release;
      },
    );
    try {
      http.expectOne(base + '/chunks').flush(rows);
      http.expectOne(base + '/embeddings').flush(rows);
      fixture.componentInstance.answer.set({
        documentId: documentFixture.id,
        question: 'What was recorded?',
        answer: 'Investigation [Chunk 1].',
        answeredAt: '2026-10-12T10:00:00',
        modelName: 'test-model',
        sources: [
          { chunkId: 'later', chunkIndex: 84, preview: 'The full...', similarityScore: 0.62 },
        ],
      });
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      root.querySelector<HTMLButtonElement>('.citation')!.click();
      const source = root.querySelector('details')!;
      const opener = source.querySelector('button')!;
      http.expectNone(base + '/download');
      opener.click();
      fixture.detectChanges();
      const request = http.expectOne({ method: 'GET', url: base + '/download' });
      expect(request.request.responseType).toBe('blob');
      request.flush(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(root.querySelector('dialog a')?.getAttribute('href')).toBe(
          'blob:http://localhost/test-pdf',
        );
      });
      root.querySelector('dialog')!.dispatchEvent(new Event('close'));
      fixture.detectChanges();
      expect(root.querySelector('dialog')).toBeNull();
      expect(root.querySelector('details')).toBe(source);
      expect(source.open).toBe(true);
      expect(document.activeElement).toBe(opener);
      expect(release).toHaveBeenCalledWith('blob:http://localhost/test-pdf');
    } finally {
      vi.unstubAllGlobals();
      if (originalShowModal) Object.defineProperty(dialogPrototype, 'showModal', originalShowModal);
      else Reflect.deleteProperty(dialogPrototype, 'showModal');
    }
  });
});
