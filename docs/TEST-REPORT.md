# Local Build/Test Report

Test date: 25 November 2026

## Checks run in the build environment

| Check | Result |
|---|---|
| AI service unit tests (`PYTHONPATH=ai-service pytest -q ai-service/tests`) | **6 passed** |
| Python AI service source compilation | **Passed** |
| Node API JavaScript syntax (`node --check` on all API `.js` files) | **Passed** |
| React JavaScript/JSX parse using the globally available TypeScript JSX transpiler | **20 files parsed; no syntax errors** |
| Luminae refresh stylesheet parse | **Passed; no CSS parse errors** |
| Shipping estimate service smoke test (Dhaka, Chattogram, Other) | **Passed**; standard/express/economy estimates returned |
| Figma reference screenshots copied into `docs/figma-reference/` | **Passed** |
| XAMPP MySQL database creation and additive migrations | **Not run**; no XAMPP/MariaDB server is available in this build environment |
| npm production build | **Not run**; npm registry access timed out in this build environment |
| Google OAuth, SMTP email delivery and Windows browser end-to-end authentication/checkout | **Not run**; these require the user's Google Client ID, mail credentials and Windows PC |

## What this means

AI logic, all 20 frontend JS/JSX files, API syntax and stylesheet parsing passed. The React/Vite production bundle has not been built here because npm dependency installation timed out. XAMPP connection, MySQL migrations, browser flows, SMTP delivery and n8n activation still need to be checked on the Windows machine after dependencies install. Shipping rates are illustrative estimates, not live courier quotes. Card logos are visual references; only COD and demo-card checkout are enabled.
