---
name: nestjs-code-style
version: 0.5.28
description: TypeScript / NestJS code style - symbol, directory, and file naming with responsibility suffixes, general code conventions, import style, type/enum/constant placement, configuration, and repository methods that express business intent. Load when writing or reviewing TypeScript / NestJS code.
---

# NestJS Code Style

## Tools

- ESLint for linting, Prettier for formatting.
- Run linting before committing (`npm run lint` or the project equivalent).

## Principles

- Prefer simple, explicit, maintainable solutions over unnecessary abstractions.
- Prefer the simplest structure that satisfies the requirement.

## Naming conventions

### Symbols

- Functions and variables: `camelCase`.
- Classes, components, types, interfaces, enums: `PascalCase`.
- Descriptive names in English; avoid unnecessary abbreviations.

### Directories

- Lowercase `kebab-case`; directories represent architectural responsibility
  when applicable: `constants/`, `controllers/`, `decorators/`, `dto/`,
  `entities/`, `filters/`, `guards/`, `jobs/`, `repositories/`, `services/`,
  `strategies/`, `types/`, `utils/`.

### Files

- Lowercase `kebab-case` with the most specific **responsibility suffix**:
  `.controller.ts`, `.service.ts`, `.repository.ts`, `.guard.ts`, `.filter.ts`,
  `.decorator.ts`, `.dto.ts`, `.entity.ts`, `.strategy.ts`, `.processor.ts`,
  `.scheduler.ts`, `.constant.ts`, `.util.ts`, `.module.ts`, `.spec.ts`, and
  `index.ts` for barrels.
- Examples: `user-profile.controller.ts`, `orders.service.ts`,
  `create-user.dto.ts`, `jwt-auth.strategy.ts`, `app.module.ts`.
- File names must remain meaningful without opening the file; do not encode
  implementation details or arbitrary abbreviations.

## General conventions

- Functions have a clear, well-defined responsibility.
- Review existing components and modules before implementing new functionality;
  follow established patterns.
- Do not assume a library is available: check `package.json` first, and do not
  add dependencies without a clear reason.
- Declare in `package.json` every package the code imports directly, even when
  it already arrives as a transitive dependency.
- No emojis inside source-code files.

## Comments

- Readability first: names carry intent. Before adding a comment, make the
  code express the idea itself — extract to a function with a descriptive name
  (`hasExpiredLicense`, not `// verifica si expiro`). The comment is the
  **last recourse**, only when the **why** cannot be carried by the code.
- **JSDoc/TypeDoc are always English**: they document the public contract, not
  the file's prose, so surrounding Spanish inline comments do not change the
  language of API docs. In a mixed file, JSDoc stays English.
- Do not mirror doc blocks from Spanish codebases; write the contract in
  English from scratch.

  Avoid:

  ```ts
  /** Obtiene el usuario por id y devuelve su perfil. */
  getUserProfile(id: string): Promise<UserProfile>
  ```

  Keep:

  ```ts
  /** Returns the user profile for the given id. */
  getUserProfile(id: string): Promise<UserProfile>
  ```

- Inline `//` comments stay **Spanish** and only explain the **why** (domain
  rationale, ordering traps); never restate the **what** line by line.

## Imports

- Use **relative imports within a module** (`../module`, `../../feature/user`) so
  each file is self-contained and moves with its module.
- Use the project's **path alias** (`@/`, `@app/`) for anything that crosses a
  service or module boundary, where a relative path would be deep and fragile
  (`../../../shared`).
- When a folder has an `index.ts`, import from the barrel, never from a file
  inside it: relative within the module, the path alias across modules.
- A file never imports the barrel of its own folder (a cycle): it imports the
  sibling file directly.
- When a module's `utils/` or `types/` folder has no barrel and files outside
  it import from it, create the barrel. When the barrel exists but lacks the
  file being imported, add its export line.

  Avoid:

  ```ts
  import { OrderText } from '../utils/order-text.util';
  ```

  Keep:

  ```ts
  import { OrderText } from '../utils';
  ```

- Import a CommonJS module that exports a function with a default import
  (`import cookieParser from 'cookie-parser'`), with `esModuleInterop: true`
  in `tsconfig.json`.
- The build and the test runner must agree on module interop. SWC applies it
  by default and `ts-jest` follows `tsconfig.json`, so without
  `esModuleInterop` the same import works in one and fails in the other.
  `allowSyntheticDefaultImports` alone only hides the type error.
- Enabling `esModuleInterop` in an existing project is its own change: review
  every `import * as` of a module that exports a function.

## TypeScript types

- Place `type`, `interface`, and `enum` definitions inside the appropriate
  `types/` directories.
- Do not colocate shared types with the classes that consume them when a
  `types/` location exists.

## Type assertions

- No `as` assertions, including `(await x) as T`: narrow the type instead with
  a type guard (`typeof`, `instanceof`, `in`) or a predicate
  (`isUser(value): value is User`).
- `as const` is not a cast and stays allowed (see Constants). For a literal
  that must match a type, use `satisfies`.
- Tests are exempt (`*.spec.ts` and `test/`): mocks and fixtures may use `as`,
  for example `repo as jest.Mocked<UserRepository>`.

## Function parameters

- Three or more parameters go in a single object parameter with a named type,
  placed in `types/` or derived with `Pick<>` from an existing type.
- Signatures fixed by a framework or library are exempt: DI constructors,
  middleware `(req, res, next)`, callbacks such as `reduce`.

  Avoid:

  ```ts
  createSession(userId: string, casinoId: string, deviceId: string)
  ```

  Keep:

  ```ts
  createSession({ userId, casinoId, deviceId }: CreateSessionParams)
  ```

## Utilities and repeated logic

- Utilities are classes with static methods, one class per `.util.ts` file.
  The class name is a noun, the method a verb: `Currency.format(amount)` in
  `currency.util.ts`.
- The same expression or block written twice or more becomes a helper:
  - in one file, a private static method of that class;
  - across files of the same module, a utility in the module's `utils/` (for
    example, a catch → message → redirect block copied between controllers);
  - across modules, it is not extracted in the task: record it in
    `docs/tech-debt.md` ("Change scope" in `working-agreements`).

  Avoid:

  ```ts
  const name = (form.name ?? '').trim();
  const email = (form.email ?? '').trim();
  ```

  Keep:

  ```ts
  const name = ContactService.clean(form.name);
  const email = ContactService.clean(form.email);

  /** Returns the trimmed value, or an empty string when it is missing. */
  private static clean(value?: string): string {
    return (value ?? '').trim();
  }
  ```

## Enums

- When a value exists across multiple sources (TypeScript, database, seeds,
  contracts), keep all representations **synchronized**: update all sources in
  the same change.

## Constants

- Group related constants together using a class with static members or an
  `as const` object with a derived type.
- Avoid unrelated standalone exports when constants belong to the same domain.

## Configuration

- Joi validation schemas are the source of truth for env vars, validation, and
  defaults; validate environment config at startup.
- Sensitive config may be encrypted at rest with AES-256-GCM (`CRYPT_KEY` as a
  base64 32-byte key). Never log decrypted values.

## Repositories

- Repository methods express **business intent**, not the generic ORM API:
  prefer `findResumable`, `applyTerminal` over `findOneWhere...`.
- Repositories hide persistence implementation details from the application and
  domain layers.

## Separate the call from its interpretation

- An awaited (or otherwise meaningful) call that feeds a validation, a default,
  or a derivation should first be assigned to a variable named after what it
  returns; the validation/assignment happens on that variable in a separate
  statement. Do not fuse the call into `??`, `||`, `===`, or an inline
  argument.

  Avoid:

  ```ts
  const isNewUser = (await this.redisService.sadd(usersKey, String(params.userId))) === 1;
  const userId = (await this.redisService.get(usersKey)) ?? 1;
  ```

  Keep:

  ```ts
  const insertCount = await this.redisService.sadd(usersKey, String(params.userId));
  const isNewUser = insertCount === 1;

  const existing = await this.redisService.get(usersKey);
  const userId = existing ?? 1;
  ```

  The raw result stays available for inspection and several derivations (log +
  decision, branching), and the intent reads from the derived names. A
  `??`/`||` default is only honest once it sits on an assigned raw result; a
  default applied to a coded count (SADD returning 1 or 0) usually masks the
  wrong thing, since that call never returns `null`.

- The rule also covers synchronous calls: when the result has a meaning of its
  own (a key, a lookup, a parsed or trimmed value), name it before passing it
  on (`const channelKey = this.keyOf(channel)`). Only plain type conversions
  (`String(id)`, `Number(value)`) may stay inline.
- The same goes for arguments: a call is never passed as an argument to
  another call; assign its result to a constant named after its role first.

  Avoid:

  ```ts
  throw OrderRedirect.withError(url, ErrorMessage.of(error, fallback));
  ```

  Keep:

  ```ts
  const message = ErrorMessage.of(error, fallback);
  throw OrderRedirect.withError(url, message);
  ```

  Exempt: a plain `return f()`, property access (`user.id`), the type
  conversions above, and an object literal property whose value is a single
  call (`title: Text.of('x')`), so a view object does not fill up with
  constants.
- The same goes for positional access to a reply: do not chain indexes
  (`replies?.[1]?.[1]`); assign each step to a variable named after its role
  (`incrReply`).

- Do not stretch this into ceremony: a call already stored in its own variable
  before a simple check needs no extra indirection. The rule targets calls
  embedded in a compound expression.

## Ternaries

- No nested ternaries, and no ternary that chooses between two calls: use an
  early return, or a small private method with JSDoc when the choice sits
  inside an expression. A ternary choosing between two plain values stays
  (`const label = isActive ? 'Active' : 'Inactive'`).

  Avoid:

  ```ts
  const receipt = isRetry
    ? await this.paymentClient.retry(paymentId)
    : await this.paymentClient.charge(paymentId);

  const tier = total > 1000 ? 'gold' : total > 100 ? 'silver' : 'bronze';
  ```

  Keep:

  ```ts
  const receipt = await this.submit(paymentId, isRetry);
  const tier = PaymentService.tierOf(total);

  /** Retries a failed payment, or charges it for the first time. */
  private submit(paymentId: string, isRetry: boolean): Promise<Receipt> {
    if (isRetry) {
      return this.paymentClient.retry(paymentId);
    }

    return this.paymentClient.charge(paymentId);
  }

  /** Maps an order total to its loyalty tier. */
  private static tierOf(total: number): LoyaltyTier {
    if (total > 1000) {
      return 'gold';
    }

    if (total > 100) {
      return 'silver';
    }

    return 'bronze';
  }
  ```

## Arrow functions

- An arrow function keeps a concise body (no braces) only when it fits on one
  line. When the body breaks across lines, use braces and `return`.

  Avoid:

  ```ts
  const renewable = subscriptions.filter((subscription) =>
    subscription.expiresAt > now && subscription.status === SubscriptionStatus.Active,
  );
  ```

  Keep:

  ```ts
  const renewable = subscriptions.filter((subscription) => {
    return subscription.expiresAt > now && subscription.status === SubscriptionStatus.Active;
  });
  ```
