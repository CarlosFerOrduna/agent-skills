---
name: microservices
version: 0.5.27
description: Resilience between services - explicit timeouts, reused clients, retries by kind of failure, pausing failing dependencies, async messaging and idempotency - plus liveness and readiness health checks. Load when writing or reviewing calls to other services, external providers, Kafka, or queues.
---

# Microservices

Rules for every call that leaves the service. They describe the target: in an
existing service, "Change scope" in `working-agreements` decides what a task
fixes. Tests for failures, idempotency, and dead letters follow
`testing-standards`.

## Timeouts

- Every remote call sets an explicit timeout: HTTP, SMTP, provider SDKs, JWKS,
  Kafka, and the database (connection and statement timeouts). Never rely on
  the library default.
- Keep it short on reads. The length of a timeout is a tuning choice, not a
  protection against duplicates.

## Clients

- A client with an internal cache or pool (JWKS, HTTP, database) is created
  once and reused, never one per request.
- A client the service creates itself (Redis, for example) is closed on
  shutdown, after the workers that use it have finished. In NestJS, close it in
  `onApplicationShutdown` and make sure the workers finish in an earlier hook.
  Check which hook the installed library version uses: `@nestjs/bullmq` 11.0.4
  closes them in `onApplicationShutdown` too, so there the service has to drain
  them earlier itself; 12.1 does it in `onModuleDestroy`.

## Retries

Classify the failure before retrying:

- **Certainly not processed** (connection refused, 429): retry.
- **Unknown** (timeout, 408, dropped connection, 5xx): retry reads. Retry
  writes only when the receiver honors an idempotency key, or when it is
  documented that a duplicate is better than a loss (a notification, for
  example).
- **Moves money**: never retry without an idempotency key.
- **401 with a renewable token**: renew the token and retry once.
- **Permanent** (validation, every other 4xx): do not retry.

When retrying:

- Use exponential backoff with jitter and a maximum number of attempts, and
  honor `Retry-After` when the response includes it.
- In queues and consumers, a message that runs out of attempts goes to a DLQ.

## Failing dependencies

- In queues and workers, when a dependency keeps failing (broken credentials,
  provider down), pause that dependency and defer its jobs instead of burning
  attempts. Replicas share the paused state.
- Use a classic circuit breaker only for critical synchronous calls.

## Asynchrony and idempotency

- Go asynchronous (events, queues) by default when the caller does not need the
  answer right away.
- Delivery is at least once: every consumer and every stage is idempotent, with
  its own idempotency key.

## Health checks

- `/health/live` only tells that the process responds and checks no
  dependencies. The Docker healthcheck uses it.
- `/health/ready` checks the dependencies. It is the smoke test after every
  deploy.
