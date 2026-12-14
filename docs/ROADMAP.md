# MediAssist release roadmap

Updated 13 December 2026. Target: a reproducible single-clinic demo using fictional data. Keep small UI improvements below release work. A milestone is complete when its failure cases work and a new developer can repeat its checks.

## Working baseline

- [x] Patient directory, registration and editing. Upload and download local PDFs with a stored SHA-256 digest.
- [x] PDFBox text extraction, ordered overlapping chunks, BGE-M3 embeddings, pgvector search, Ollama answers with retrievable source passages. Angular can prepare a report, ask questions, search passages and open the original PDF.
- [x] Named PostgreSQL accounts, editor and reviewer API permissions, session sign-in/out, CSRF protection, authenticated audit attribution and PDF access events. [Run and verify locally](WORKSPACE.md).
- [x] Handled extraction errors keep a retryable FAILED row. Chunk/embedding start and failure events survive handled batch rollbacks. Embedding error handlers omit input and provider error bodies.
- [x] Isolated backend regression test from sign-in through a sourced answer, including failure/retry. It uses real PDFBox, Flyway and pgvector but substitutes both AI providers. This checks integration, not answer quality.

## Release blockers, in order

1. **Repeatable startup and delivery.** Review and check in the currently untracked Angular app, tests and scripts. Keep real records, local storage, logs, model files and raw experiment output out of Git. Verify the new GitHub Actions workflow on a clean runner for Maven, Angular, FastAPI validation and the isolated database test. Verify a fresh clone on a second machine and a browser-driven synthetic workflow with the actual BGE-M3 and Qwen services. Track dependency audit results and update vulnerable packages.
2. **Access boundaries and privacy.** Both roles currently see every record. Decide who can access each case, enforce assignments across lists, direct IDs, links, downloads, text, search and questions, and test with two disjoint users. Add account recovery/disablement, immediate session revocation, login throttling, cross-tab logout and idle screen locking. Audit sensitive reads and denied requests without storing clinical text. Review legacy metadata-only creation, generated OpenAPI docs and model endpoints before any network exposure.
3. **Processing reliability.** Move slow PDF and model work outside long database transactions. Add concurrency control, timeouts, retry limits, persisted progress and recovery from crashes or failed commits. Verify checksum on read, reconcile files after failed writes and reject empty/image-only PDFs with a clear explanation. Test two simultaneous preparations and a model outage against the same document. No duplicate data or lost failure history.
4. **Answer and source reliability.** Build a held-out synthetic set covering explicit vs investigated conditions, contradictions, absent facts and competing dates. Score retrieval coverage, unsupported claims, abstention and citation correctness separately. Preserve page references at extraction and verify quoted passages against the original. Do not equate retrieval scores with clinical confidence. Do not enable experimental QA modes solely because an example looks better.
5. **Operations and recovery.** Separate development and deployment configuration, secure secrets, restrict model services, establish HTTPS, protected storage, retention policy, redacted monitoring and backups. Demonstrate a restore of PostgreSQL and the matching PDFs. Review authorization, privacy, accessibility and clinical risks independently before considering real data.

## Deferred UI and optional work

- [ ] Direct jumps to a cited PDF page and text highlighting after reliable source locations exist.
- [ ] Refine navigation, tables, copy, responsive layout and empty states. Add server pagination when record volume requires it.
- [ ] Later scope decisions: OCR for scans, cloud storage, summaries, knowledge graph and chat history. None is needed for the local text-PDF workflow.

Keep this list current when finishing a milestone. Record the command, what it proved and what still depends on a live provider.
