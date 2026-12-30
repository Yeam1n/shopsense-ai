# SDP-400 Proposal Requirement Traceability

This matrix follows the submitted 8-page proposal, *ShopSense AI: An Intelligent E-Commerce and Personalized Product Recommendation Platform* (Fall 2026). It distinguishes implemented local functionality from external configuration and work that cannot honestly be called production-complete.

## Objectives and core features

| Proposal requirement | Project implementation | Status / boundary |
|---|---|---|
| Multi-vendor marketplace | Separate seller accounts, shop profiles, shop-specific product ownership and customer shop browsing | Implemented; seller-created shops begin as pending and need admin approval |
| Customer, Seller, Admin roles | Registration role selection, JWT authentication, server-side role middleware, seeded admin/seller/customer accounts | Implemented |
| Registration, login, email verification, profile | Password hashing, verification tokens, profile edit, password reset | Implemented; real email delivery requires SMTP values in `apps/api/.env`; development verification link is returned without SMTP |
| Shop/product/price/stock management | Seller shop, product CRUD/archive, stock fields and inventory transactions | Implemented |
| Product browsing/search/filtering | Category/shop search, text search, budget filters and sort | Implemented |
| Wishlist, cart and checkout | Persistent MySQL wishlist/cart, quantity update, transactional order placement | Implemented |
| Order management and tracking | Customer order history; seller order list and per-shop order-item status updates | Implemented as local order-status tracking; no external courier integration |
| Rating and review | Purchase-checked review submission and product review display | Implemented |
| Admin panel | User status, shop approval/suspension, product listing, category creation and platform metrics | Implemented |
| Natural-language product search | Python FastAPI service with TF-IDF similarity plus intent extraction for budget, category, colour, purpose and features | Implemented local NLP baseline; not a hosted LLM |
| Personalised recommendations | Hybrid TF-IDF/content affinity, saved preferences, browsing/cart/wishlist/purchase interactions, rating and stock signals | Implemented local recommendation model |
| Match score and explanations | 0–100 match scores with feature, category, budget and preference reasons | Implemented and explainable |
| Product comparison | Weighted price, rating/quality and availability scoring with priority controls | Implemented |
| Review summarisation and sentiment | Rating + sentiment lexicon, aspect extraction and extractive review highlights | Implemented local NLP baseline; not a generative LLM summary |
| Shop-specific support automation | Shop shipping/return policy answers, conversation/message storage, confidence-based handoff, seller/admin inbox | Implemented |
| n8n human handoff | Importable webhook workflow; Node API posts unresolved conversations when `N8N_SUPPORT_WEBHOOK` is configured | Workflow included; must be imported and activated in the user's n8n instance |
| Payment gateway | Cash on delivery and clearly-labelled demo-card path | Demo only; real payment processing requires a payment provider account, keys and server-side verification |
| Email service | Email verification, password reset and order confirmation hooks | Code implemented; SMTP credentials required for actual sending |
| Final integration and deployment | React, Express, MySQL and FastAPI services with local start scripts | Local integration scaffold included; final Windows/XAMPP end-to-end validation is still required on the user's PC |

## Methodology mapping

1. Requirement analysis: traced to this document and the source proposal.
2. UI/UX design: the supplied Figma kit's Luminae pages and responsive variants guide the React implementation.
3. Frontend: React, JavaScript, CSS and Vite.
4. Backend/database: Node.js, Express and MySQL/MariaDB. The API creates the database and tables on first startup.
5. Authentication/roles: bcrypt password hashing, JWT and role guards.
6. AI: Python/FastAPI, TF-IDF and hybrid ranking, explainable score reasons, comparison and review sentiment.
7. AI/web integration: Express calls the FastAPI service over REST.
8. Support automation: shop policy answer + handoff persistence + n8n webhook.
9. Testing: AI unit tests are included; API JavaScript syntax checks were run. Database/browser end-to-end testing must be performed with XAMPP on Windows.
10. Final integration: `start.bat` launches the three local services after dependencies are installed.

## Complex engineering problem mapping

- WK1: weighted ranking, price normalisation and recommendation scoring.
- WK2: web engineering, APIs, relational database design and authentication.
- WK3: NLP search, hybrid recommendations, sentiment/aspect extraction and role-based support.
- WK4: multi-role architecture, relational schema, UI and workflow design.
- WK5: implementation, testing, version control readiness and debugging.
- WK6: password hashing, role checks, parameterised SQL, explainability and documented AI/payment limitations.
- WK7: GitHub project comparison and AI/recommender design research references are recorded in `SOURCE-ATTRIBUTION.md`.
- WP1–WP7: the system combines several knowledge areas and stakeholder needs; product interactions, seller operations, admin governance, AI and n8n depend on one another.
- EA1–EA5: React, Node, Express, MariaDB, Python, FastAPI, Figma and n8n are integrated as separate components with local test/demo boundaries.

## Acceptance checks to run on the target PC

- Start XAMPP MySQL, run `start.bat`, and confirm `shopsense_ai` appears in phpMyAdmin without importing SQL manually.
- Register a new customer and seller; verify the email using SMTP or the development link.
- Have admin approve the seller shop.
- Create a product as seller; browse it as customer; add it to wishlist/cart; place an order.
- Update the order item status as seller and verify the customer order history reflects it.
- Test natural-language search, recommendations, comparison and review summary.
- Ask a shop-specific shipping/return question, then ask an unsupported question and confirm a pending handoff appears in the seller support inbox.
- Activate n8n and confirm the webhook receives the handoff event.
