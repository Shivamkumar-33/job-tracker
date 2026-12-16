# AGENTS.md

## 1. Project Overview

CareerPilot is a full-stack Job Tracker application that allows users to manage and track their job applications securely.

### Technology Stack

- Frontend: React, Vite, React Router
- Backend: Node.js, Express.js
- Database: Supabase PostgreSQL
- Authentication: JWT and bcrypt
- Database Driver: pg

## 2. General Development Rules

- Understand the existing architecture before modifying code.
- Write simple, clean, readable, and maintainable code.
- Follow existing project conventions and folder structure.
- Prefer modern, stable, and supported coding practices.
- Avoid unnecessary complexity, abstractions, and dependencies.
- Follow DRY, KISS, and separation of concerns principles.
- Do not modify unrelated files.
- Do not introduce features outside the requested scope.
- Preserve existing functionality unless explicitly instructed otherwise.
- Ask before making major architectural changes.

## 3. Sensitive Files and Credential Protection

- Never read, open, modify, copy, or display `.env` files.
- Never access `.env.local`, `.env.production`, `.env.development`, or other environment files containing credentials.
- Never access private keys, credential files, or secret configuration files.
- Use `.env.example` exclusively to understand environment variable requirements.
- Never print database connection strings, passwords, JWT secrets, API keys, or authentication tokens.
- Never execute commands that dump environment variables.
- Never expose credentials in logs, responses, documentation, or generated code.
- Never transmit credentials to external services.
- Use placeholders when generating environment configurations.
- Ask the developer to configure required secrets manually.
- Do not bypass these restrictions through terminal commands, scripts, subprocesses, or other tools.

## 4. Authentication and Authorization

- Use bcrypt for password hashing.
- Use secure JWT-based authentication.
- Preserve the existing token and session management architecture.
- Never store plain-text passwords.
- Validate and sanitize authentication inputs.
- Protect private API routes using authentication middleware.
- Enforce authorization on the backend.
- Users must only access their own job applications.
- Never trust user IDs or roles supplied by the frontend.
- Never expose passwords, password hashes, or authentication tokens in logs or unintended API responses.
- Do not weaken existing authentication mechanisms to resolve errors.
- Keep admin functionality outside the current scope unless explicitly requested.

## 5. Database Safety

- Use parameterized PostgreSQL queries to prevent SQL injection.
- Maintain proper primary keys, foreign keys, constraints, and indexes.
- Preserve existing database security policies.
- Follow the principle of least privilege.
- Use the restricted `shortlist_runtime` role for normal application operations.
- Keep runtime and migration database connections separate.
- Never use privileged migration credentials for normal application operations.
- Never access the production database without explicit authorization.
- Never execute destructive SQL queries without approval.
- Never automatically run migrations against production.
- Never delete or reset database records without approval.
- Use mock credentials and isolated test databases for testing.

## 6. Backend Development

- Follow REST API conventions.
- Organize routes using Express Router.
- Maintain separation between routes, controllers, middleware, and database logic according to the existing architecture.
- Validate all incoming requests.
- Use appropriate HTTP status codes.
- Use centralized error-handling middleware.
- Handle asynchronous errors properly.
- Avoid exposing internal errors and stack traces to clients.
- Enforce resource ownership for every protected CRUD operation.

## 7. Frontend Development

- Use React functional components and hooks.
- Follow the existing component structure.
- Reuse components where appropriate.
- Use controlled forms with proper validation.
- Maintain centralized authentication state.
- Handle loading, error, empty, and success states.
- Ensure responsive layouts for mobile and desktop.
- Follow accessibility best practices.
- Never expose backend secrets in frontend code.
- Preserve the existing UI design unless changes are requested.
- Avoid unnecessary animations and dependencies.

## 8. Assignment Requirements

The application must support:

- User registration and login.
- Secure authentication and authorization.
- Creating, reading, updating, and deleting job applications.
- Company name, job role, status, applied date, and notes.
- Searching applications by company.
- Filtering applications by status.
- Dashboard application counts by status.
- Responsive frontend.
- Persistent PostgreSQL database storage.

Do not introduce unrelated job portal, recruitment, or enterprise features without approval.

## 9. Testing and Quality

- Inspect relevant code before making changes.
- Identify the root cause instead of applying temporary fixes.
- Check edge cases and error scenarios.
- Run relevant safe lint, build, and test commands when available.
- Inspect scripts before executing them to ensure they do not access restricted files or databases.
- Never disable security checks to make tests pass.
- Do not claim successful testing unless tests were actually executed.
- Report any remaining errors or unverified behavior.

## 10. Agent Workflow

Before implementation:

1. Understand the requested task.
2. Inspect relevant non-sensitive files.
3. Identify affected components and potential risks.
4. Choose the simplest secure solution.

During implementation:

1. Make focused changes.
2. Follow existing project conventions.
3. Preserve security and functionality.
4. Avoid unnecessary refactoring.

After implementation:

1. Summarize the changes.
2. List modified files.
3. Explain important technical decisions.
4. Report test results and remaining issues.
5. Mention any manual configuration required.

## 11. Restrictions

Never perform the following without explicit developer approval:

- Major architectural changes.
- Installing unnecessary dependencies.
- Changing authentication architecture.
- Modifying database schemas or security policies.
- Running database migrations.
- Deleting existing files or data.
- Deploying the application.
- Committing or pushing changes to GitHub.

Prioritize security, simplicity, correctness, and maintainability over unnecessary complexity.