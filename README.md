# ShopSense AI — Luminae Marketplace

**SDP-400 / CSE 400 Software Development IV — Fall 2026**

ShopSense AI is a multi-vendor e-commerce platform with customer, seller and administrator roles. It combines the Luminae storefront direction from the user-supplied Figma kit with an Express/MySQL marketplace backend, a Python FastAPI AI service and an n8n support handoff workflow.

This is a new integrated implementation informed by the user-provided Aurea Marketplace GitHub archive. The original Aurea React frontend has been replaced with the Figma-inspired Luminae React UI. The backend and database layer have been extended/reworked to cover the SDP-400 proposal requirements.

## 1. Technology stack

- **Frontend:** React 18, Vite, JavaScript, CSS, React Router, Lucide icons
- **Backend:** Node.js 20+, Express, JWT, bcryptjs, REST API
- **Database:** XAMPP MySQL / MariaDB, `mysql2`
- **AI service:** Python 3.11+, FastAPI, scikit-learn TF-IDF, hybrid recommendation and NLP helpers
- **Automation:** n8n webhook for shop-specific human support handoff
- **Email:** SMTP via Nodemailer (optional configuration)

## 2. Requirements before running

1. Install **XAMPP** and start **MySQL** from XAMPP Control Panel. Apache is optional; start it if you want to open phpMyAdmin from the XAMPP panel.
2. Install Node.js 20 or newer (npm included).
3. Install Python 3.11 or newer and ensure `python` is available in Command Prompt.
4. Keep internet access available on first run so npm and pip can download dependencies.

> The application does not start the XAMPP MySQL server itself. Start MySQL in XAMPP first. The application then creates its database and tables automatically.

## 3. One-click local start on Windows

1. Extract this ZIP to a normal folder, for example `C:\Projects\ShopSense-AI`.
2. Open XAMPP Control Panel and click **Start** beside **MySQL**.
3. Double-click `start.bat` in the project root.
4. On first run the script creates the Python virtual environment and installs the Python/Node dependencies. It then opens three terminal windows for the API, AI service and React frontend.
5. Open **http://localhost:5173**.

The first API startup connects to XAMPP MySQL, creates the `shopsense_ai` database if it does not exist, creates missing tables and seeds demo data if the demo records are not already present. You do not need to import the SQL file manually.

### Local service URLs

| Service | URL |
|---|---|
| React storefront | http://localhost:5173 |
| Express API health | http://localhost:3000/api/health |
| FastAPI AI health | http://localhost:8001/health |
| FastAPI docs | http://localhost:8001/docs |
| phpMyAdmin (if Apache is started) | http://localhost/phpmyadmin |

**Database name:** `shopsense_ai`

## 4. Demo accounts

The first API startup seeds these local demonstration accounts. They are for academic demonstration only; change the passwords before any real deployment.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@shopsense.local` | `Admin@12345` |
| Seller | `seller@shopsense.local` | `Seller@12345` |
| Customer | `customer@shopsense.local` | `Customer@12345` |

The demo seller has an active Luminae shop and sample products. New seller accounts can submit a shop for admin approval.

## 5. Manual start (if you prefer separate terminals)

### Configure the API

Copy `apps/api/.env.example` to `apps/api/.env`. Defaults are set for a standard XAMPP installation:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=shopsense_ai
```

If your XAMPP MySQL root account has a password, put it in `DB_PASSWORD`.

### Start Express API

```bash
cd apps/api
npm install
npm run dev
```

### Start AI service

```bash
cd ai-service
python -m venv .venv
```

Windows Command Prompt:

```bat
.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8001
```

### Start React frontend

```bash
cd apps/web
npm install
```

Copy `.env.example` to `.env` if you want to override the API URL, then run:

```bash
npm run dev
```

## 6. Automatic MySQL persistence

- `apps/api/src/db.js` connects to MySQL without selecting a database and runs `CREATE DATABASE IF NOT EXISTS shopsense_ai`.
- It executes `apps/api/database/schema.sql` using `CREATE TABLE IF NOT EXISTS` statements.
- Demo accounts, categories, shop and sample products are inserted only when missing.
- Customer accounts, seller shops/products, wishlist, cart (including selected product options), orders (including delivery selection), reviews, user preferences, interactions, support conversations and newsletter subscriptions are stored in MySQL.
- Startup applies additive migrations for cart/order option fields and the email-confirmed password-reset hash. It does not drop existing data.
- Restarting the frontend/API does not clear database records. No `DROP DATABASE`, `DROP TABLE` or reset command is used by startup.

## 7. Authentication and Google sign-in

The authentication screens include email/password sign-in, customer registration, email verification, password reset, and Google sign-in/sign-up. Email verification and password reset use the SMTP settings below. Without SMTP in development mode, the API returns a local verification/reset link that can be opened from the confirmation dialog.

To enable the Google buttons:

1. In Google Cloud Console, create an OAuth 2.0 Client ID with application type **Web application**.
2. Add `http://localhost:5173` under **Authorized JavaScript origins**.
3. Copy the same Client ID into `apps/web/.env` as `VITE_GOOGLE_CLIENT_ID` and `apps/api/.env` as `GOOGLE_CLIENT_ID`.
4. Restart the API and Vite frontend.

The API verifies the Google ID token against Google's token verification endpoint and checks the configured Client ID and verified email before creating/signing in the customer account. Google-created accounts use the customer role by default. A Google Client ID is not included in the ZIP; use your own project credential.

The Forgot Password screen accepts the email and new password shown in the supplied design. The password is stored as a hash in the pending reset record and is applied only after the user opens the emailed confirmation link (or the local development link). If no password is supplied to the API, the regular token-and-new-password reset flow remains available.

## 8. Email and n8n configuration

### SMTP email

Copy the API `.env.example` to `.env` and fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` and `MAIL_FROM`. SMTP is used for email verification, password reset and order confirmation. Without SMTP, development mode returns a local verification/reset link so the flow can still be demonstrated.

### n8n support handoff

1. Import `automation/shopsense-support-handoff.json` into n8n.
2. Activate the workflow.
3. Set `N8N_SUPPORT_WEBHOOK` in `apps/api/.env` to the n8n production webhook URL.
4. Restart the API.

When the AI assistant cannot answer confidently from the shop's own shipping/return information, the message and handoff are saved in MySQL and sent to n8n. The seller can see and answer the conversation from **Seller Studio → Support**. See `automation/README.md` for optional email/Slack notification setup.

## 9. AI features

- Natural-language product search with budget, category, colour, purpose and feature extraction.
- TF-IDF text similarity with explicit preference/budget boosts.
- Personalised hybrid ranking using saved preferences and user interactions.
- Match scores with explanation reasons.
- Product comparison with adjustable priority weights.
- Review sentiment counts, aspect extraction and extractive summary highlights.
- Shop-specific FAQ/policy answer and confidence-based human handoff.

The current AI service is a local explainable NLP/ML baseline. It does **not** claim to be a trained large language model. For a generative LLM, connect a model provider and implement its API key, privacy and cost controls separately.

The refreshed Luminae storefront follows the supplied landing, category menu, product detail, review, shipping/payment, related-products, search-empty-state and footer references. Product options (size/colour/storage) are saved with cart and order rows. Shipping choices are backend-calculated demo estimates by destination city; they are not live courier rates. Newsletter subscriptions are stored in MySQL.

## 10. Payment boundary

Cash on delivery and a clearly labelled **Demo card payment** option are included to demonstrate checkout and order state changes. No real card is charged. A live gateway such as Stripe, SSLCommerz or another provider requires merchant credentials, webhook verification and security review; those credentials are intentionally not embedded in the ZIP.

## 11. Tests and verification

AI unit tests:

```bash
cd ai-service
python -m pytest -q
```

The AI unit test suite covers budget/category intent parsing, search ranking/explanations, personalised recommendation, comparison winner, review sentiment counts and support handoff. The Node API files have been syntax-checked with `node --check`.

**Not yet verified in this environment:** XAMPP/MariaDB connection, full browser checkout flow on Windows, real SMTP delivery, real n8n activation and real payment processing. These require the target PC and external credentials. See `docs/PROPOSAL-COMPLIANCE.md` for the exact requirement matrix and acceptance checklist. See `docs/FIGMA-IMPLEMENTATION.md` for the supplied-image-to-page mapping and the shipping/payment integration boundary.

## 12. Project map

```text
ShopSense-AI/
  apps/
    api/                 Express REST API and MySQL schema/bootstrap
    web/                 New Figma-inspired React storefront
  ai-service/            FastAPI search/recommendation/comparison/review/support service
  automation/            Importable n8n support handoff workflow
  docs/                  Proposal traceability, architecture and AI method notes
  scripts/               Windows helper scripts
  start.bat              One-click local launcher
```

## 13. Academic note

The project implements the functional requirements and local demo flow described in the submitted SDP-400 proposal. A local demo baseline is not the same as a production commerce platform: real payment, courier, SMTP, hosted LLM and production deployment integrations need their own credentials, validation and security review. Do not describe those external integrations as live unless they have been configured and tested.
