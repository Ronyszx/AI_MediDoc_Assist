# Run the local workspace

Use fictional or properly redacted fixtures only. Sign-in is for one shared development workspace. Both roles can read every patient. The local database credentials, storage and model servers are for development only.

## First launch

Start Docker Desktop. From the repository root, start the database if it is not already running. The updated Compose file publishes PostgreSQL on loopback. Existing containers retain their previous port binding until recreated. Do not remove the data volume.

```sh
docker compose -f infra/compose/docker-compose.postgres.yml up -d
```

Use Java 21 and Maven. Stop any previous backend in its terminal or IDE before starting the updated one. Use the same database and storage location as your previous run. The script defaults to the repository's `storage/documents` even though Maven runs in `backend/`. Set `DOCUMENT_STORAGE_ROOT` to an absolute path first if your existing PDFs are elsewhere.

```sh
bash scripts/start-backend.sh --create-account
```

Enter a lowercase username, choose `EDITOR` for the first account and type a unique password twice. The username begins with a letter or digit and can contain lowercase letters, digits, dot, underscore and hyphen (maximum 64 characters). Use 12 or more characters, at most 72 UTF-8 bytes. Input is hidden for passwords. Do not share or commit passwords.

Flyway V10 creates the accounts table. The server stores a BCrypt hash and never overwrites an existing account. Wait for the account creation log. No default account, signup route or bypass exists. Stop the one-time launch with Ctrl+C and restart normally to remove bootstrap secrets from the running environment:

```sh
bash scripts/start-backend.sh
```

To add another account, repeat the one-time launch with a different name. For an IDE, the equivalent one-time environment variables are `MEDIASSIST_BOOTSTRAP_USERNAME`, `MEDIASSIST_BOOTSTRAP_PASSWORD` and `MEDIASSIST_BOOTSTRAP_ROLE`. Remove them after the first launch. Do not store credentials in shared run configurations. Accounts persist across restarts. Sessions do not.

From a second terminal at the repository root, use Node 24 (see `frontend/.nvmrc`):

```sh
cd frontend
npm ci
npm start
```

Visit [the workspace](http://127.0.0.1:4200). Angular proxies relative `/api` calls to Spring on port 8080. Keep the same hostname throughout testing. Only indexing and retrieval require [FastAPI on port 8001](../services/embedding-service/README.md). Answers also require [Ollama and Qwen](architecture/Local_Qwen_Setup.md). Keep these internal services on loopback.

## Permissions

| Operation | Reviewer | Editor |
| --- | --- | --- |
| Read patients and documents, download PDFs, read text and passages | Yes | Yes |
| Search and ask questions about prepared documents | Yes | Yes |
| Create or edit patients, upload, create metadata, change status | No | Yes |
| Extract, chunk and generate embeddings | No | Yes |
| Read OpenAPI and Swagger | No | Yes |

Spring checks each request. The browser hides unauthorized actions for convenience. Audit events use the authenticated username. PDF downloads are recorded when the server releases a resource, not when a browser finishes receiving bytes. Account changes take effect on the next login. Sign out before leaving the workstation. The server expires inactive sessions after 20 minutes. An already rendered page can remain visible until the next request.

## API clients and Postman

Keep the cookie jar enabled for one origin, e.g. `http://127.0.0.1:8080`. Use the Spring endpoints directly. The old `X-Actor` header is ignored.

1. GET `/api/v1/auth/session`. Save `csrfToken` in memory. An anonymous response has a null username.
2. POST `/api/v1/auth/login` with that value in `X-CSRF-TOKEN` and a form URL-encoded body with `username` and `password`. Expect 204. Do not send credentials in the URL.
3. GET `/api/v1/auth/session` again. Check the username and `canEdit`. Use the refreshed token for every POST, PATCH and PUT, including multipart uploads. The session cookie is HttpOnly.
4. GET `/api/v1/patients`. Try a synthetic upload as an editor. A reviewer should receive 403 when attempting to write. Anonymous reads should return 401. Swagger is viewable at `/swagger-ui` with an editor session on the same host. Use Postman or Angular for writes requiring the CSRF header.
5. POST `/api/v1/auth/logout` with the current token. Expect 204. Start from step 1 before another login.

The local HTTP default uses a SameSite=Lax cookie. Set `SESSION_COOKIE_SECURE=true` when serving exclusively over HTTPS. See [Spring session CSRF handling](https://docs.spring.io/spring-security/reference/6.5/servlet/exploits/csrf.html) and [request authorization](https://docs.spring.io/spring-security/reference/6.5/servlet/authorization/authorize-http-requests.html).

## Verification

Run the following from the repository root. The isolated test needs Docker, OpenSSL and Maven. It starts a throwaway pgvector container on an ephemeral loopback port and uses a temporary document directory. It does not need the local application or AI servers.

```sh
mvn -f backend/pom.xml clean test
bash scripts/test-pipeline.sh
npm --prefix frontend run test:ci
npm --prefix frontend run build
python3 -m unittest discover -s docs/evaluation
```

In `services/embedding-service` activate the virtual environment, install `requirements-test.txt` and run `python -m unittest test_privacy`. The two privacy checks simulate failure without loading weights.

For live synthetic evaluations, the scripts in `docs/evaluation` prompt for an account or use `MEDIASSIST_EVAL_USERNAME` and `MEDIASSIST_EVAL_PASSWORD`. Use an editor for uploads and the same username for rechecks. Comparison scripts default to port 8081, so pass `--base-url http://127.0.0.1:8080` for a standard launch. Older actor-only evaluation records are historical. Run new cohorts in an isolated checkout and database because the evaluation runner writes reports and retains synthetic records. Do not commit credentials, session cookies or sensitive reports.
