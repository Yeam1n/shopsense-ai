# ShopSense AI — Luminae Marketplace

An AI-assisted multi-vendor e-commerce platform developed as an academic group project at Bangladesh University of Business and Technology (BUBT).

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?logo=mysql&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-AI-F55036)
![n8n](https://img.shields.io/badge/n8n-Automation-EA4B71?logo=n8n&logoColor=white)

## Overview

ShopSense AI brings intelligent product discovery and
traditional e-commerce features together in a single
marketplace.

Customers can discover products using natural language,
voice commands, or uploaded images. Instead of manually
browsing hundreds of products or reading every customer
review, users can search according to their requirements,
compare products, and ask questions about existing reviews.

The platform also provides separate dashboards for customers,
sellers, and administrators to support day-to-day marketplace
operations.

## Academic Information

| Information | Details |
|---|---|
| Project | ShopSense AI — Luminae Marketplace |
| Project Type | Academic Group Project |
| University | Bangladesh University of Business and Technology (BUBT) |
| Department | Computer Science and Engineering (CSE) |
| Course | SDP-400 / CSE 400 — Software Development IV |
| Semester | Fall 2026 |

### Project Team

| Name | Student ID | Department |
|---|---|---|
| Yamin Sheikh | 20234103410 | CSE |

This project was developed as part of a collaborative
Software Development IV academic project.

## Key Features

### AI-Powered Shopping

- Natural language product search in Bangla and English
- Voice-based product search
- Image-based product discovery
- Budget-aware product filtering
- AI-assisted product comparison
- Customer review analysis and question answering
- Personalised product recommendations
- AI-assisted customer support

### Customer Features

- Account registration and authentication
- Google sign-in
- Email verification and password recovery
- Product browsing and filtering
- Shopping cart and wishlist
- Product comparison
- Order placement and tracking
- Product ratings and reviews
- Squad Deal participation
- Flash sale browsing

### Seller Features

- Shop registration and management
- Product listing and inventory management
- Order management
- Flash sale participation
- Shop-specific customer support
- Seller dashboard

### Administrator Features

- User and seller management
- Shop approval and verification
- Product and category management
- Marketplace monitoring
- Flash sale campaign management

## AI Features

### 1. Natural Language and Voice Search

Customers can search using everyday language rather than
depending entirely on traditional keyword search.

Example queries:

- Find running shoes under 3000 BDT
- Suggest a laptop for programming within 80000 BDT
- Show me a black hoodie under 2500 taka
- ৩০ হাজার টাকার মধ্যে ভালো ক্যামেরার ফোন দেখাও

Voice input is converted into text and follows the same
product-search pipeline.

The AI service uses natural language processing, intent
extraction, budget filtering, and product relevance ranking
to retrieve suitable products from the marketplace catalog.

### 2. Visual Product Search

Users can upload a product image and search for visually
related items available in the marketplace.

The visual search implementation combines image analysis
with local image retrieval and catalog matching.

The service includes functionality for:

- Image preprocessing
- Product image comparison
- Visual feature extraction
- Similar product retrieval
- Optional text or budget requirements

Visual search performance depends on image quality,
available catalog images, model configuration, and
similarity thresholds.

### 3. AI-Assisted Product Comparison

Customers can compare selected products based on their
requirements instead of relying only on price.

Example comparison requests:

- Which laptop is better for gaming?
- Which phone is better for photography?
- Which shoe is better for running?
- Which product provides better value for money?

The comparison service considers available product
information, user preferences, purpose, price, quality
signals, ratings, and stock availability.

Recommendations depend on the accuracy and completeness
of the product information stored in the marketplace.

### 4. Customer Review Question Answering

Customers can ask questions about a product without
manually reading every existing review.

Example questions:

- How good is the product quality?
- Is the battery life satisfactory?
- Is the product comfortable for daily use?
- What problems have customers reported?

The AI service analyses available customer reviews and
generates relevant summaries and answers based on
existing review information.

### 5. Personalised Recommendations

The recommendation system uses available product
information, customer preferences, and user interactions
to rank potentially relevant products.

### 6. AI Customer Support

The support assistant uses available shop information
and policies to answer customer questions.

Questions that cannot be answered confidently can be
handed off to human support through the seller dashboard
and the optional n8n automation workflow.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS, React Router |
| UI Components | Lucide Icons |
| Backend | Node.js, Express.js |
| Database | MySQL / MariaDB |
| AI Service | Python, FastAPI |
| AI Integration | Groq API |
| Machine Learning | TF-IDF, scikit-learn, similarity-based ranking |
| Visual Search | Pillow, PyTorch, Transformers |
| Authentication | JWT, bcryptjs, Google OAuth |
| Email | Nodemailer, SMTP |
| Automation | n8n |
| Version Control | Git, GitHub |
| Development Environment | VS Code, XAMPP |

## AI Models and Methods

The project combines external model integration with
local machine-learning and rule-based methods.

| Component | Purpose |
|---|---|
| Groq LLM integration | Natural language understanding and AI-assisted responses |
| Vision model integration | Product image understanding |
| Local visual retrieval | Image feature extraction and similarity matching |
| TF-IDF | Text-based product relevance scoring |
| Regular expressions | Budget and structured information extraction |
| Weighted ranking | Product comparison and recommendation |
| Review analysis | Sentiment, product aspects, and review-based answers |

Model availability and configured model identifiers may
change. The AI service configuration should be checked
before running external model-dependent features.

The project integrates existing AI models and machine
learning techniques rather than training a large language
model from scratch.

## System Architecture

```mermaid
flowchart TD
    U[Customer / Seller / Administrator]
    F[React Frontend]
    A[Node.js / Express API]
    D[(MySQL Database)]
    P[Python FastAPI AI Service]
    G[Groq API / Vision Models]
    M[Local ML and Visual Retrieval]
    N[n8n Automation]
    E[SMTP Email Service]

    U --> F
    F --> A
    A <--> D
    A <--> P
    P <--> G
    P <--> M
    A --> N
    A --> E
```

The React frontend handles user interactions.
The Express backend manages authentication, marketplace
operations, database access, and communication with the
Python AI service.

The FastAPI service is responsible for AI-related search,
comparison, recommendation, review analysis, and support
functionality.

## Database

The project uses MySQL as its main database.

Database name:

```text
shopsense_ai
```

The database stores marketplace information such as:

- Customer, seller, and administrator accounts
- Shop information
- Products and categories
- Product inventory and options
- Shopping carts and wishlists
- Orders and delivery information
- Product ratings and customer reviews
- Customer preferences and interactions
- Squad Deals and member information
- Flash sale campaigns
- Support conversations
- Newsletter subscriptions

Database schema and bootstrap logic are maintained in:

```text
apps/api/database/schema.sql
apps/api/src/db.js
```

The application is designed to initialise missing database
tables during startup and retain existing records between
application restarts.

## Project Structure

```text
shopsense-ai/
|
|-- ai-service/
|   |-- app/
|   |   |-- __init__.py
|   |   |-- engine.py
|   |   |-- main.py
|   |   |-- purpose_compare.py
|   |   |-- visual_index.py
|   |-- tests/
|   |-- requirements.txt
|   |-- setup_visual_model.py
|   |-- README.md
|
|-- apps/
|   |-- api/
|   |   |-- database/
|   |   |-- scripts/
|   |   |-- src/
|   |       |-- middleware/
|   |       |-- routes/
|   |       |-- services/
|   |       |-- db.js
|   |
|   |-- web/
|       |-- public/
|       |-- src/
|           |-- components/
|           |-- pages/
|
|-- automation/
|-- docs/
|-- scripts/
|-- .gitignore
|-- README.md
|-- SOURCE-ATTRIBUTION.md
|-- setup-visual-search.bat
|-- start.bat
```

## AI Service Components

| File | Responsibility |
|---|---|
| `ai-service/app/main.py` | FastAPI endpoints and request handling |
| `ai-service/app/engine.py` | Core search, NLP, ranking, review and support logic |
| `ai-service/app/visual_index.py` | Visual search and image retrieval |
| `ai-service/app/purpose_compare.py` | Purpose-aware product comparison |
| `ai-service/setup_visual_model.py` | Local visual model setup |
| `ai-service/requirements.txt` | Python dependencies |
| `apps/api/src/services/aiClient.js` | Communication between Express and FastAPI |
| `apps/api/src/routes/ai.js` | Marketplace AI API routes |

## Getting Started

### Prerequisites

Before running the project, install:

- Git
- Node.js 20 or later
- Python 3.11 or later
- XAMPP with MySQL or MariaDB
- VS Code or another code editor

Internet access is required for the initial installation
of dependencies and visual model files.

### Clone the Repository

```bash
git clone https://github.com/Yeam1n/shopsense-ai.git
cd shopsense-ai
```

Repository access is required while the repository is private.

### Environment Configuration

Create the required local environment files using the
provided `.env.example` templates where available.

Main configuration locations:

```text
apps/api/.env
apps/web/.env
ai-service/.env
```

The backend requires a valid local database configuration.

Example:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=shopsense_ai
```

The blank database password shown above is intended only
for a standard local XAMPP development configuration.

Configure your own secure JWT secret and external service
credentials as required.

### Run on Windows

1. Open XAMPP Control Panel.
2. Start MySQL.
3. Start Apache if phpMyAdmin is required.
4. Open the project directory.
5. Run the following command:

```powershell
.\start.bat
```

The launcher is designed to start the frontend, backend,
and AI service, installing required dependencies on the
initial run.

### Visual Search Setup

To install the visual search dependencies and download
the required local model, run:

```powershell
.\setup-visual-search.bat
```

Restart the application after completing model setup.

### Local Services

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Express API Health | http://localhost:3000/api/health |
| FastAPI Health | http://localhost:8001/health |
| FastAPI Documentation | http://localhost:8001/docs |
| phpMyAdmin | http://localhost/phpmyadmin |

## Manual Installation

The services can also be started separately using
individual terminal windows.

### Backend

```bash
cd apps/api
npm install
npm run dev
```

### AI Service

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8001
```

### Frontend

```bash
cd apps/web
npm install
npm run dev
```

Run MySQL before starting the backend.

## Authentication and External Services

### Google Authentication

Google sign-in requires an application-specific
OAuth Client ID.

Configure the following environment variables:

```text
GOOGLE_CLIENT_ID
VITE_GOOGLE_CLIENT_ID
```

The backend validates the Google ID token before
issuing an application session.

### SMTP Configuration

SMTP is used to support email verification and
password recovery.

Required configuration variables may include:

```text
SMTP_HOST
SMTP_PORT
SMTP_USER
SMTP_PASS
SMTP_SECURE
MAIL_FROM
```

### Groq AI Integration

Configure a valid Groq API key in the AI service
environment file:

```text
GROQ_API_KEY
```

External model-dependent features require valid
credentials, network access, and available models.

### n8n Automation

The optional support handoff workflow is available at:

```text
automation/shopsense-support-handoff.json
```

Import the workflow into n8n and configure
`N8N_SUPPORT_WEBHOOK` in the backend environment
when automation is required.

## Testing

AI service unit tests can be executed using:

```bash
cd ai-service
python -m pytest -q
```

FastAPI interactive API documentation is available at:

```text
http://localhost:8001/docs
```

The test suite includes baseline checks for search intent,
product ranking, recommendation, comparison, review
analysis, and support functionality.

Full end-to-end verification should also be performed
after changing models or external integrations.

## Security and Configuration

Private configuration files, API keys, passwords,
downloaded model weights, virtual environments,
and installed dependencies should not be committed
to version control.

The repository uses `.gitignore` rules to exclude
local development files such as:

```text
.env
node_modules/
.venv/
.visual-model/
__pycache__/
```

Each developer should configure their own credentials
when running the project locally.

Development-only authentication fallbacks and seeded
demo accounts must be reviewed or disabled before
production deployment. Email delivery, access control,
external integrations, and credential management also
require further security testing.

## Payment and Delivery

The marketplace includes checkout, order management,
and delivery-related functionality.

Demo payment and shipping configurations are intended
for academic demonstration. Live payment processing,
merchant credentials, courier integrations, and
production security controls require separate
configuration and verification.

## Project Status

This repository contains the academic development
version of ShopSense AI.

The system demonstrates the integration of a
multi-vendor marketplace with AI-assisted shopping,
product discovery, recommendation, comparison,
and customer support.

Production deployment remains subject to further
security review, testing, and external-service
configuration.

## Acknowledgements

Developed as a group project for Software Development IV
at the Department of Computer Science and Engineering,
Bangladesh University of Business and Technology (BUBT).

The project incorporates and extends ideas from the
Aurea Marketplace source and the supplied Luminae
Figma design references.

The Luminae storefront, AI features, marketplace
workflows, and associated backend changes form part
of the integrated academic implementation.

Additional information regarding source references
and attribution is available in:

[SOURCE-ATTRIBUTION.md](SOURCE-ATTRIBUTION.md)

---

**ShopSense AI — Luminae Marketplace**

Department of Computer Science and Engineering  
Bangladesh University of Business and Technology  
Fall 2026