# Security Policy

## Reporting a vulnerability

Please do not report security vulnerabilities in a public GitHub issue, discussion, or pull request.

Use GitHub's **Report a vulnerability** option in this repository's **Security** tab to send a private vulnerability report. Include:
- the affected page, file, or component;
- the impact and conditions required to reproduce the issue;
- a minimal proof of concept that does not access other users' data or disrupt the service;
- any suggested mitigation, if known.

If private vulnerability reporting is unavailable, contact the repository owner privately through GitHub and ask for a secure reporting channel. Do not publish exploit details before a fix is available.

## Handling credentials

- Browser-visible Supabase publishable/anon keys are designed to be public; access must be constrained by database grants, RLS, and carefully validated RPCs.
- Never commit Supabase `service_role` or secret keys, database passwords, JWT signing secrets, access tokens, private keys, or production environment files.
- If a private credential is exposed, revoke or rotate it immediately and review relevant access logs. Removing it from the latest commit alone is not sufficient.

## Scope

This policy covers the ASCENT website and the code and infrastructure configuration maintained in this repository.