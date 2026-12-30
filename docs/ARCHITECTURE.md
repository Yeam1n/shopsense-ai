# ShopSense AI Architecture

```mermaid
flowchart LR
  C[Customer / React UI] --> API[Node.js + Express REST API]
  S[Seller / React UI] --> API
  A[Admin / React UI] --> API
  API <--> DB[(XAMPP MySQL / MariaDB)]
  API <--> AI[Python FastAPI AI Service]
  API --> N8N[n8n support handoff webhook]
  API --> SMTP[SMTP email service]
```

## Responsibilities

- **React/Vite**: Luminae Figma-inspired storefront, product detail/reviews, cart, checkout, customer account, seller studio, admin panel and support chat.
- **Express API**: authentication, role checks, catalogue, shop ownership, cart, wishlist, orders, reviews, support conversations and integration orchestration.
- **MySQL/MariaDB**: persistent users, shops, categories, products, preferences, interactions, wishlist, carts, orders, payments, reviews, support messages/handoffs and inventory history.
- **FastAPI**: natural-language intent extraction, TF-IDF product matching, hybrid personalised ranking, explainable scores, weighted comparison, review sentiment/aspect extraction and shop-policy answer confidence.
- **n8n**: receives a webhook when the AI cannot provide a reliable answer. Configure an Email/Slack node with your own credentials if notifications are wanted.

## Database bootstrap

The API connects to the XAMPP MySQL server without selecting a database, executes `CREATE DATABASE IF NOT EXISTS shopsense_ai`, creates missing tables from `apps/api/database/schema.sql`, then inserts demo accounts/categories/products only when absent. Existing records are not dropped. MySQL is the persistent store; stopping and restarting the API does not erase user data.
