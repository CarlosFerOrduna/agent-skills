---
name: observability
version: 0.5.27
description: Structured logs, sensitive data in logs, trace propagation, metrics, and OpenTelemetry traces. Load when writing or reviewing logs, metrics, instrumentation, or error handling that logs, and when adding traces to a service.
---

# Observability

These rules describe the target: in an existing service, "Change scope" in
`working-agreements` decides what a task fixes.

## Structured logs

- Data goes in named fields. `msg` is a fixed text with no interpolated data,
  so equal events group together. Event names do not have to be `snake_case`.
- Log errors so that message and stack survive: use the logger's error
  serializer (the `err` key in Pino), never an `Error` inside a generic object
  such as `meta: { error }`.
- With nestjs-pino, `logger.error('msg', err)` silently drops the error. Pass
  a single object: `logger.error({ msg: 'Payment failed', err })`.
- HTTP client errors (Axios, for example) are the exception: they carry the
  request, with its `Authorization` header and body. Log a short reason
  (`status`, `code`), or `err` only when the logger redacts the request
  (`config`, `request`, and the same two inside `response`).
- Keep the logger the service already uses (Pino, Winston); never migrate it
  inside another task.
- Log fields that become labels (in Loki, for example) follow the cardinality
  rule in "Metrics": `trace_id` and every other ID stay as fields, never as
  labels.

## Sensitive data

- Log identifiers (tenant, event, channel, IDs), never full payloads, template
  parameters, recipients, links with tokens, or credentials.
- Configure redaction in the logger (`redact` in Pino) for the known sensitive
  fields as a second barrier. It covers only the listed fields, not free text,
  so it does not replace the previous rule.
- Cover both with separate tests: one checks that the entry points do not log
  sensitive fields; the other checks the redaction by writing through the real
  logger configuration. A test that captures logs before they reach the logger
  does not cover redaction.

## Trace propagation

- Use the W3C `traceparent` header. The entry point validates the incoming one
  and generates a new one when it is missing or invalid.
- Propagate it as a header in HTTP, as a message header in Kafka, and inside
  each job's data in queues.
- The log field is named `trace_id`.
- Business IDs (`x-correlation-id`, `batchId`) are something else: keep them,
  and never use them in place of `trace_id`.
- With OpenTelemetry, generation, validation, and propagation belong to
  OpenTelemetry; do it by hand only for a leg without instrumentation. A
  service that does not propagate traces yet gets them as "OpenTelemetry
  traces" says, not inside another task.

## Metrics

- Counter for what only goes up, gauge for what goes up and down, histogram for
  durations.
- Names carry the unit as a suffix (`_seconds`, `_bytes`), and counters end in
  `_total`.
- Labels come from a bounded set: the route as a template, never user IDs or
  full URLs. A label such as `tenant` is allowed only when the set is small and
  known, and the project layer says so.
- Report percentiles, never averages. Tell error latency apart with a label, or
  measure it separately.
- Measure duration from the earliest point of the request, so a guard rejection
  has one too. Measured in an interceptor, 401 and 403 report 0 and pull the
  percentiles down.
- Prioritize business outcome metrics, not only technical ones.

## OpenTelemetry traces

### When to add them

- A new service starts with OpenTelemetry, included in the initial plan the
  user approves.
- An existing service without it (no `@opentelemetry/*` in `package.json`) gets
  it when the user asks, in its own task. Inside another task, do not install
  it: mention it in the final report.

### Adding them to an existing service

- Go flow by flow, not by isolated service: start with the services on the same
  path, because one without instrumentation in the middle can break the trace.
- Initialize the SDK in its own file, loaded before any other module. Loaded
  later, auto-instrumentation does not hook the libraries already imported.
- Before writing code, check which of the service's libraries
  auto-instrumentation covers, in the installed versions. Propagate by hand
  what it does not cover (often the queues).
- `service.name` and the environment come from configuration, and the export
  starts turned off when there is no backend yet.
- Connect it to the logger the service already uses, so every log inside a
  trace carries `trace_id`. Existing logs, metrics, and business IDs keep their
  names.
- On shutdown, the service flushes the pending spans, with a time limit.
- It is done when a service test enters with a known `traceparent` and finds
  the same `trace_id` in the logs and in what goes out (HTTP, message, or job).

### Using them

- Auto-instrumentation first (HTTP, database, Redis, Kafka, queues). Manual
  spans only for business steps it does not show.
- Asynchronous work does not break the trace: the consumer and the worker
  continue the context that comes in the message or the job, also on retries.
- The destination comes from configuration. Without a backend, propagation and
  `trace_id` in the logs still work.
- Sampling is configurable and honors the decision that comes in `traceparent`.
- Span attributes follow "Sensitive data": no tokens in URLs, no payloads, no
  recipients.
- When the exporter fails or the backend is down, the service keeps working.
