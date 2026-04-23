# Promo Codes API

Backend service for managing promo codes and their activations.  
It includes CRUD operations for promo codes, an activation endpoint by `code + email`, a unified error format `{ message, code }`, and race condition protection for concurrent requests.

## Stack

- NestJS
- Prisma
- PostgreSQL
- TypeScript

## Installation and Run

1. Install dependencies:

```bash
npm install
```

Expected result: packages from `package.json` are installed.

2. Start PostgreSQL in Docker:

```bash
docker compose up -d
```

Expected result: the `promo-codes-db` container is running and listening on `localhost:5432`.

3. Prepare environment variables:

```bash
cp .env.example .env
```

Then update `DATABASE_URL` for your local database, for example:

```env
DATABASE_URL="postgresql://promo_user:promo_pass@localhost:5432/promo_codes"
```

4. Apply Prisma migrations:

```bash
npx prisma migrate dev
```

Expected result: the database schema is synchronized with `prisma/schema.prisma`.

5. Generate Prisma Client types:

```bash
npx prisma generate
```

Expected result: TypeScript types are generated in `node_modules/@prisma/client` based on `prisma/schema.prisma`.

7. Start the application:

```bash
npm run start:dev
```

Expected result: the API is available at `http://localhost:3000`.

8. Run unit/integration tests:

```bash
npm test
```

Expected result: all `*.spec.ts` tests pass.

9. Run e2e tests:

```bash
npm run test:e2e
```

Expected result: e2e scenarios for error format and concurrent activations pass.

## Swagger UI

After starting the app, the interactive API documentation is available at:

```
http://localhost:3000/docs
```

## Quick Smoke Check After Startup

```ts
const response = await fetch('http://localhost:3000/promo-codes');
const { data, meta } = await response.json();
console.log(Array.isArray(data)); // true
console.log(meta); // { count: number, take: number, skip: number }
```

## API

| Method   | Path               | Purpose                                     |
|----------|--------------------|---------------------------------------------|
| `POST`   | `/promo-codes`     | Create a promo code                         |
| `GET`    | `/promo-codes`     | Get the list of promo codes                 |
| `GET`    | `/promo-codes/:id` | Get a promo code by `id`                    |
| `PATCH`  | `/promo-codes/:id` | Update a promo code                         |
| `DELETE` | `/promo-codes/:id` | Delete a promo code                         |
| `POST`   | `/activations`     | Activate a promo code by `code` and `email` |

Activation request example:

```json
{
  "code": "WELCOME10",
  "email": "user@example.com"
}
```

Successful response example:

```json
{
  "data": {
    "id": 1,
    "promoCodeId": 1,
    "email": "user@example.com",
    "createdAt": "2026-04-22T10:00:00.000Z"
  }
}
```

## Activation Business Rules

For `POST /activations`, the service checks:

1. Promo code exists, otherwise `404` + `PROMO_NOT_FOUND`.
2. Promo code is not expired (`expiresAt > now`), otherwise `409` + `PROMO_EXPIRED`.
3. Activation limit is not reached (`activatedCount < activationLimit`), otherwise `409` + `PROMO_LIMIT_EXCEEDED`.
4. This email has not already activated this promo code, otherwise `409` + `PROMO_ALREADY_ACTIVATED`.

After successful activation, a record is created in `activations` and `promo_codes.activated_count` is incremented.

## Error Format

All errors use a unified contract:

```json
{
  "error": {
    "code": "PROMO_NOT_FOUND",
    "message": "Promo code not found"
  }
}
```

Typical codes:

- `VALIDATION_ERROR` — DTO validation errors.
- `PROMO_NOT_FOUND` — promo code not found.
- `PROMO_EXPIRED` — promo code expired.
- `PROMO_LIMIT_EXCEEDED` — activation limit exceeded.
- `PROMO_ALREADY_ACTIVATED` — duplicate activation for the same promo code and email.

The contract is verified in e2e tests: `test/error-format.e2e-spec.ts`.

## Race Condition Protection

Problem: with parallel requests, the same promo code could be activated beyond its limit or multiple times for the same email.

Current solution in the activation service:

1. `SELECT ... FOR UPDATE` is executed for the promo code row inside a PostgreSQL transaction.
2. While the transaction is open, concurrent requests wait for the lock to be released.
3. Limit/expiry checks and activation insert run sequentially inside the same transaction.
4. After activation creation, `activatedCount` is incremented atomically.

Additional database-level protection:

- unique `promo_codes.code`;
- composite unique index `@@unique([promoCodeId, email])` in `activations`.

Concurrent behavior is verified by e2e test `test/concurrent-activation.e2e-spec.ts`.
