# Security Policy

## Privacy Model

Most tools in **DevKit** (`prodevkit.app`) run **100% client-side** in your browser. Data pasted into tools such as JSON View, JWT Debugger, Base64/URL Codec, UUID & Hash Generator, PHP Serialize, SQL Table Viewer, Timestamp Converter, and Character Counter never leaves your device unless you explicitly use a server-backed feature:

- **Shortlink Sharing (`/api/share`)**: Stores user-submitted payloads in Cloudflare KV with an automatic expiration TTL (1, 7, or 30 days). Anyone with the generated link can view the shared content. Credentials and auth headers in API Tester are excluded by default unless explicitly opted in.
- **API Tester Proxy (`/api/proxy`)**: Forwards HTTP requests you explicitly trigger through the serverless proxy to bypass browser CORS restrictions. Request data is not persisted.

## Reporting a Vulnerability

If you discover a security vulnerability (such as XSS, SSRF in `/api/proxy`, or unintended data exposure), please **do not** open a public GitHub issue.

Instead, please report it privately using one of the following methods:

1. **GitHub Security Advisories**: Use the **"Report a vulnerability"** button in the repository's **Security** tab.
2. **Email**: Send details (reproduction steps, impact, and any suggested fix) to the maintainer via the contact listed on the GitHub profile.

We will acknowledge receipt within 72 hours and work to release a fix as quickly as possible.
