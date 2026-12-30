# Supplied Figma UI Kit → React Pages

The supplied `.fig.zip` contains a Luminae e-commerce UI kit with desktop (1440 px), tablet (991/1024 px) and mobile (414/478 px) frames. The implementation uses its visual language: white/light-grey surfaces, dark charcoal text, bright blue actions, rounded product cards, editorial fashion imagery, product galleries, checkout steps and compact auth forms.

| Figma frame / component | React route or component |
|---|---|
| `Landing Desktop`, `Tablet Landing`, `Mobile landing` | `/` HomePage, responsive hero, category tiles and product grids |
| `Dektop landing sub category menu`, `Desctop Details & Filter`, `Mobile Deatils & Filter` | `/shop`, category filters, search and sort controls |
| `Desktop Product details electronics`, `Desktop Product details Clothes(show more)`, `Mobile Product details electronics`, `Cloth details & photo` | `/product/:id` product gallery, seller info, price, stock and AI match |
| `Desktop Reviews`, `Tablet Reviews`, `Mobile Review` | Product page review list, review form and AI summary |
| `Desktop Shipping & Payment`, `Desktop Card checkout lock`, `desktop Card checkout Payment unlock/card`, mobile checkout variants | `/checkout` address and payment method steps |
| `Desktop Log in & sign up`, `Desktop Sign up show pass`, `Desktop Login show pass`, `Desktop Forgot password` and mobile variants | `/auth`, `/forgot-password`, `/reset-password`, `/verify-email` |
| `Desktop Blog`, `Mobile Blog` | `/blog` editorial cards |
| `Desktop About us`, `Tablet About us`, `Mobile About us` | `/about` story, values and contact section |
| `Card#1`–`Card#5`, `Card/clothes`, `Review card`, `Footer`, `Header` | Shared ProductCard, review, Navbar and Footer components |

The original Figma file contains many component variants and stock-image sources. The project includes selected relevant assets exported and compressed to WebP for a practical ZIP size; it does not bundle the full 163 MB editable `.fig` archive.
