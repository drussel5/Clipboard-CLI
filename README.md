# Clipboard-CLI

A self-hosted **Pastebin + snippet manager + environment variable vault** with a CLI-friendly REST API. Designed for developers who live in the terminal.

## Features

- **Code Snippets** — CRUD with automatic syntax detection for 12+ languages
- **Encrypted Secrets** — AES-256-GCM encrypted key-value storage (environment variable vault)
- **Shareable Links** — Time-limited, view-limited share URLs for snippets
- **Token Auth** — JWT-based authentication, designed for `curl` and scripts
- **Clean REST API** — JSON responses with consistent structure, pagination, filtering

## Quick Start

```bash
# Clone and install
git clone <repo-url> clipboard-cli && cd clipboard-cli
npm install

# Configure (or use defaults for local dev)
cp .env.example .env

# Start the server
npm run dev

# Or build and run in production
npm run build && npm start
```

The server starts at `http://localhost:3000` by default.

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `HOST` | `0.0.0.0` | Bind address |
| `JWT_SECRET` | random | Secret for signing JWT tokens |
| `JWT_EXPIRY` | `7d` | Token expiration time |
| `ENCRYPTION_KEY` | random | 32-byte hex key (64 chars) for AES-256-GCM |
| `DB_PATH` | `./data/clipboard.db` | SQLite database path |
| `DEFAULT_LINK_EXPIRY_HOURS` | `24` | Default share link expiry |
| `MAX_LINK_EXPIRY_HOURS` | `720` | Maximum share link expiry (30 days) |

## API Reference

All responses follow the format:
```json
{
  "success": true,
  "data": { ... },
  "meta": { ... }
}
```

Error responses:
```json
{
  "success": false,
  "error": "Description of the error"
}
```

### Authentication

#### Register
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "dev", "password": "supersecret123"}'
```

#### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "dev", "password": "supersecret123"}'
```

Response:
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": { "id": "uuid", "username": "dev" }
  }
}
```

Save the token:
```bash
export CB_TOKEN="eyJhbGciOiJIUzI1NiIs..."
```

#### Check Current User
```bash
curl http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer $CB_TOKEN"
```

---

### Snippets

#### Create Snippet
```bash
# Language is auto-detected if not provided
curl -X POST http://localhost:3000/api/snippets \
  -H "Authorization: Bearer $CB_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Docker cleanup",
    "content": "docker system prune -af --volumes",
    "tags": ["docker", "cleanup"]
  }'
```

#### Pipe from stdin
```bash
cat script.py | curl -X POST http://localhost:3000/api/snippets \
  -H "Authorization: Bearer $CB_TOKEN" \
  -H "Content-Type: application/json" \
  -d @<(jq -n --arg c "$(cat -)" '{"title": "piped snippet", "content": $c}')
```

#### List Snippets
```bash
# Paginated, filterable
curl "http://localhost:3000/api/snippets?page=1&limit=10&language=python&search=flask" \
  -H "Authorization: Bearer $CB_TOKEN"
```

Query parameters:
- `page` — Page number (default: 1)
- `limit` — Items per page (default: 20, max: 100)
- `search` — Full-text search in title and content
- `language` — Filter by detected language
- `tag` — Filter by tag

#### Get Snippet
```bash
curl http://localhost:3000/api/snippets/<id> \
  -H "Authorization: Bearer $CB_TOKEN"
```

#### Update Snippet
```bash
curl -X PUT http://localhost:3000/api/snippets/<id> \
  -H "Authorization: Bearer $CB_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Updated title", "tags": ["new-tag"]}'
```

#### Delete Snippet
```bash
curl -X DELETE http://localhost:3000/api/snippets/<id> \
  -H "Authorization: Bearer $CB_TOKEN"
```

---

### Secrets (Encrypted Vault)

All secret values are encrypted with AES-256-GCM before storage. Only the key names are visible in listings.

#### Store a Secret
```bash
curl -X POST http://localhost:3000/api/secrets \
  -H "Authorization: Bearer $CB_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"key": "PROD_DATABASE_URL", "value": "postgres://user:pass@host:5432/db"}'
```

Storing to an existing key updates the value (upsert).

#### List Secret Keys
```bash
curl http://localhost:3000/api/secrets \
  -H "Authorization: Bearer $CB_TOKEN"
```

Returns keys only — values are never listed in bulk.

#### Retrieve a Secret
```bash
curl http://localhost:3000/api/secrets/PROD_DATABASE_URL \
  -H "Authorization: Bearer $CB_TOKEN"
```

#### Use in Scripts
```bash
# Inject secret into environment
export DATABASE_URL=$(curl -s http://localhost:3000/api/secrets/PROD_DATABASE_URL \
  -H "Authorization: Bearer $CB_TOKEN" | jq -r '.data.value')
```

#### Delete a Secret
```bash
curl -X DELETE http://localhost:3000/api/secrets/PROD_DATABASE_URL \
  -H "Authorization: Bearer $CB_TOKEN"
```

---

### Share Links

Create temporary, optionally view-limited public URLs for your snippets.

#### Create Share Link
```bash
curl -X POST http://localhost:3000/api/share \
  -H "Authorization: Bearer $CB_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"snippet_id": "<id>", "expires_in_hours": 48, "max_views": 10}'
```

Parameters:
- `snippet_id` — Required, the snippet to share
- `expires_in_hours` — Optional (default: 24, max: 720)
- `max_views` — Optional, limit number of views

#### Access Shared Snippet (No Auth)
```bash
curl http://localhost:3000/api/share/<token>
```

#### List Your Share Links
```bash
curl http://localhost:3000/api/share \
  -H "Authorization: Bearer $CB_TOKEN"
```

#### Revoke Share Link
```bash
curl -X DELETE http://localhost:3000/api/share/<link-id> \
  -H "Authorization: Bearer $CB_TOKEN"
```

---

### Health Check
```bash
curl http://localhost:3000/api/health
```

---

## Development

```bash
npm run dev        # Start with ts-node (hot reload not included)
npm run build      # Compile TypeScript
npm run lint       # Run ESLint
npm test           # Run test suite
```

## Tech Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript (strict mode)
- **Framework**: Express.js
- **Database**: SQLite via better-sqlite3
- **Auth**: JWT (jsonwebtoken) + bcrypt
- **Encryption**: Node.js crypto (AES-256-GCM)
- **Testing**: Jest + Supertest

## Architecture

```
src/
├── config/         # Environment + app configuration
├── database/       # SQLite connection + schema initialization
├── middleware/     # Auth, validation, error handling
├── routes/         # Express route handlers (auth, snippets, secrets, share)
├── types/          # TypeScript interfaces
├── utils/          # Encryption, token generation, language detection
├── app.ts          # Express app factory
└── index.ts        # Entry point
```

## License

MIT
