# Lesson 1: Understand The First Working Screen

The goal is not to memorize the entire project. Start with one journey: open the patient directory and follow a single HTTP request. The visual design can be polished while the architecture stays small.

## 1. The Starting Point

`src/main.ts` bootstraps `App` with the providers in `app.config.ts`. A provider tells Angular which dependencies it can supply, such as the router or HttpClient.

`App` is the shell: branding, sidebar, topbar and a `router-outlet`. It does not fetch patient data or implement clinical workflows.

Standalone components declare their own template dependencies in `imports`. You do not need a separate AppModule or feature NgModule here. `RouterLink` makes internal links work; `DatePipe` formats dates; our IconComponent draws a small icon.

## 2. The Router Selects A Page

`app.routes.ts` maps URLs to components:

| URL                         | Component                 | Responsibility                    |
| --------------------------- | ------------------------- | --------------------------------- |
| `/patients`                 | PatientDirectoryComponent | List, search, filter, sort        |
| `/patients/new`             | PatientFormComponent      | Register a patient                |
| `/patients/:patientId/edit` | PatientFormComponent      | Edit existing demographics/status |
| `/patients/:patientId`      | PatientRecordComponent    | Details and document panel        |
| `/guide`                    | WorkspaceGuideComponent   | Explain how to use this milestone |

`loadComponent` loads page code when needed, rather than including every page in the initial bundle. Route titles update the browser title. Scroll restoration returns page navigation to the appropriate position.

## 3. A Model Is The API Shape

`patient.models.ts` contains TypeScript interfaces matching Spring's DTOs. An interface describes data; it does not fetch data, validate incoming JSON at runtime, or create a database table.

UUIDs and LocalDate/LocalDateTime values arrive as JSON strings. Nullable contact fields are typed `string | null`, so the template has to handle missing details honestly.

The frontend's Patient is a response shape, not a JPA entity. Backend business rules and persistence remain in Spring Boot.

## 4. A Service Makes The HTTP Call

In `patient.api.ts`:

```ts
private readonly http = inject(HttpClient);

list() {
  return this.http.get<Patient[]>(this.url);
}
```

`inject(HttpClient)` asks Angular's dependency injection system for its HTTP client. This serves the same general purpose as asking Spring for a dependency, but uses Angular's API.

The returned Observable describes the HTTP request. The component subscribes to start it and handle success/error. We do not manually use fetch, repeat URLs in templates, or call FastAPI/Ollama directly from the browser.

## 5. Signals Hold View State

In `patient-directory.component.ts`:

```ts
readonly patients = signal<Patient[]>([]);
readonly search = signal('');
```

Think of a signal as a small observable box. `patients()` reads its current value; `patients.set(response)` replaces it. Angular tracks template reads and updates the view when those values change.

`loading` and `error` are separate signals. Loading is not a zero-record result, and a failed request is not an empty database. The template deliberately shows different states for each.

`computed()` derives values from other signals. `visiblePatients` combines the list, search, status filter and sort order. We do not maintain another mutable filtered list or manually synchronize counts after each keystroke.

Filtering is presentation behavior. It does not change patient status or modify PostgreSQL. Current APIs return full lists, so this first implementation filters in the browser; server pagination can replace that later.

## 6. The Template Describes The View

In `patient-directory.component.html`:

```html
@if (loading()) {
<!-- Loading presentation -->
} @else if (patients().length === 0) {
<!-- Empty presentation -->
} @for (patient of visiblePatients(); track patient.id) {
<!-- One table row -->
}
```

`@if` chooses a state. `@for` repeats markup. `track patient.id` gives Angular a stable identity for each row.

`{{ patient.firstName }}` inserts text, `[routerLink]` binds a value to a directive, and `(input)` reacts to an event. These three concepts are enough to read much of this milestone's markup.

The template does not build HTTP requests. It calls focused component methods such as `updateSearch` or `loadPatients`.

## 7. Follow One Real Request

```text
Browser opens /patients
  -> Router loads PatientDirectoryComponent
  -> loadPatients() calls PatientApi.list()
  -> HttpClient sends GET /api/v1/patients
  -> Angular dev proxy forwards to Spring Boot :8080
  -> PatientController calls PatientApplicationService
  -> Repository adapter reads PostgreSQL
  -> Spring returns PatientResponse[]
  -> subscription puts response into patients signal
  -> computed counts/filter recalculate
  -> template displays the rows
```

`takeUntilDestroyed` disconnects the subscription when its component is destroyed. `finalize` clears the loading flag after success, error or cancellation. The explicit loading guard prevents duplicate refresh requests.

Before the router mounts, `provideAppInitializer` restores the session. `SessionService` uses signals for username and editing permission. `sessionInterceptor` adds the current CSRF header to API writes. The browser sends the session cookie automatically. Spring checks permissions and supplies the audit username.

## 8. Forms Are A Separate Lesson

`PatientFormComponent` uses a typed reactive FormGroup. Each FormControl holds a value and validators. The HTML binds controls with `formControlName`.

On submit, the component marks fields touched, checks validity, creates the appropriate request DTO and calls PatientApi. It trims required values, converts blank optional contacts to null, and does not send MRN in an update because the backend does not allow changing it.

The form keeps entered values if the server rejects a duplicate MRN. A client-valid form is not proof that the server will accept it; backend validation remains authoritative. A saving flag prevents repeated submissions.

## 9. Small Components Compose A Page

PatientRecordComponent loads patient details. Its template passes an ID to the document panel:

```html
<ma-patient-documents [patientId]="record.id" />
```

`PatientDocumentsComponent` declares `input.required<string>()` to receive that ID. It handles only that patient's document list, selection, upload and download. Its effect reloads the list when the input changes and cleans up the previous request.

DocumentApi sends a FormData body with `file` and `documentType`. The browser sets the multipart boundary. Download uses a Blob and the metadata's original filename. Angular does not store the PDF or compute an authoritative checksum; Spring owns those responsibilities.

## 10. The Design Is Independent Of The Data Logic

`styles.scss` holds shared theme tokens, typefaces, buttons, fields and basic page layout. Each component's SCSS controls its specific layout.

The clinic-oriented palette uses deep teal, quiet greens and warm white. Self-hosted DM Sans and Manrope keep type consistent without a third-party font request. Decorative shapes are CSS, not medical images. Animation is limited to page entry/loading and respects reduced-motion preferences.

Native links, buttons, labelled inputs, table headings, focus states and real error/empty states are part of the design. Mobile uses a compact navigation drawer and an internally scrolling table. This is not a claim of completed accessibility certification.

## 11. Learn By Making One Small Change

1. Change the directory subtitle in its HTML. Notice that no API code changes.
2. Change `--accent` in styles.scss. Notice how shared buttons/branding follow the token.
3. Read `visiblePatients`. Predict which patients match a name or MRN before trying the search.
4. Run `npm run test:ci`. Read the filtering test, then add a case for a partial surname.
5. Trace the registration request in browser developer tools using synthetic data. Compare its body with PatientCreateRequest in Spring Boot.

The next lesson should explain the directory component line by line before adding the document processing and QA workspace. We can improve visual details incrementally without introducing a large state-management framework.

## Official References

- [Angular first-app tutorial](https://angular.dev/tutorials/first-app)
- [Angular version compatibility](https://angular.dev/reference/versions)
- [Reactive forms](https://angular.dev/guide/forms/reactive-forms)
- [HttpClient setup](https://angular.dev/guide/http/setup)
- [HTTP testing](https://angular.dev/guide/http/testing)
- [Angular testing overview](https://angular.dev/guide/testing)

These references explain the framework. The files above show how those concepts are used in our own project.
