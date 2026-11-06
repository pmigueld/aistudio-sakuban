# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |

## Security Architecture & API Key Handling

- **Server-Side Secret Isolation**: `GEMINI_API_KEY` and any other provider credentials are read exclusively on the server (`server.ts`) via environment variables and are never bundled into or exposed to client-side code.
- **Local-First Document Storage**: Specification trees and slice sessions persist locally in the user's browser (`localStorage` via `StorageAdapter`) unless explicitly exported as `.md` or sent to `/api/agent/slice-turn` during an interactive agent turn.
- **XML & Markdown Escaping**: The Context Slice Compiler (`src/lib/contextCompiler.ts`) escapes XML attributes and wraps raw Markdown bodies in `<![CDATA[...]]>` blocks to prevent XML injection in compiled agent payloads.

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

If you discover a security vulnerability in Sakuban:
1. Open a private security advisory on GitHub (under the **Security -> Advisories** tab of the repository), or contact the maintainers directly.
2. Include a clear description of the issue, steps to reproduce, and any potential impact.
3. We will acknowledge receipt within 48 hours and work with you on a fix and coordinated disclosure.
