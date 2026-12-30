# Luminae Figma reference implementation

This update uses the user-provided Luminae reference screenshots in `docs/figma-reference/` and keeps the original ShopSense AI application structure.

## Implemented storefront pages

| Reference | React page/component | Behaviour retained or added |
|---|---|---|
| Landing Desktop | `HomePage.jsx` | Hero carousel, category navigation, flash-sale products, trending editorial cards, top products, promotional tiles, electronics feature and AI entry point |
| Desktop category menu / Sub menu | `Navbar.jsx` | Hover/click mega menu, category shortcuts and responsive mobile drawer |
| Product details | `ProductPage.jsx` | Product gallery, variant selection, quantity, wishlist, compare, basket, buy-now and AI review summary |
| Reviews | `ProductPage.jsx` reviews tab | Rating distribution, actual customer reviews, purchase-gated review form and AI sentiment summary |
| Shipping & Payment | `ProductPage.jsx` shipping tab and `CheckoutPage` | City-specific demo delivery estimates, carrier selection, optional insurance, COD and demo-card payment |
| You might also like | `ProductPage.jsx` related-products section | Related items loaded from the existing product catalogue |
| Tablet search not found | `ShopPage.jsx` | Empty-search illustration, clear filters and popular product suggestions |
| Footer desktop/mobile | `Footer.jsx` | Four information columns, payment-method visual references, social links and database-backed newsletter subscription |
| Login / Sign up desktop states | `AuthPage.jsx` | Side-by-side email/password forms, inline validation, remember-me session, show/hide password, terms checkbox, Google Identity Services buttons and registration confirmation modal |
| Forgot / reset password | `ForgotPasswordPage`, `ResetPasswordPage` in `AuthPage.jsx` | Email + new password form, email confirmation modal, hashed pending password, one-hour reset confirmation link and invalid/expired-token handling |

## Backend and database additions

- Added `GET /api/shipping/options?city=Dhaka` for delivery estimates.
- Added `POST /api/newsletter` to persist email subscriptions in `newsletter_subscribers`.
- Added `variant_json` to cart and order items so selected size, colour and storage are saved.
- Added order fields for shipping method, carrier label, insurance fee and delivery estimate.
- Added safe startup migrations. Existing rows and tables are not dropped.
- Checkout re-calculates delivery and insurance charges on the server before saving the order.

Shipping quotes are demo estimates, not live courier API rates. Card-brand marks in the design are visual references; the available payment methods remain Cash on Delivery and demo card only. No real card charge or courier booking is performed.

## Existing modules retained

The existing Express API, MySQL schema and automatic database creation, authentication, role checks, seller dashboard, admin dashboard, cart, wishlist, compare, AI search, recommendations, review sentiment, support inbox and n8n handoff files remain in the project. Google sign-in verifies Google ID tokens against the configured web Client ID; the Client ID must be supplied in both frontend and API `.env` files.

## Run

1. Start XAMPP MySQL.
2. Run `start.bat` from the project root.
3. Open `http://localhost:5173`.
4. The API creates `shopsense_ai` if it does not exist and applies additive column migrations on startup.

Demo accounts are listed in the root README.
