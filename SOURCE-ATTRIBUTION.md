# Source and Design References

The user supplied `aurea-ecommerce-platform-master.zip` from **srnazr/aurea-ecommerce-platform**. Its README documents a React/Vite + Node/Express + Sequelize/MySQL multi-vendor marketplace with customer, shop-owner and admin roles, product discovery, cart and seller product CRUD. The same README marks the seller orders page, wishlist, payment integration and several admin tools as future work. This was selected as the closest marketplace architecture reference. The supplied archive did not contain a LICENSE file, so this delivery does not claim to relicense the upstream repository; the API modules in this output were implemented for the ShopSense proposal and the reference is credited here.

Additional public GitHub research references:

- [Kunal14695/AI-Ecommerce-Intelligence](https://github.com/Kunal14695/AI-Ecommerce-Intelligence) — closest feature reference for AI product search, hybrid recommendation, product comparison and review sentiment; its README describes a FastAPI/React/SQLite implementation, not the requested multi-vendor Node/MySQL architecture.
- [mhussnainashiq/shopsense-ai](https://github.com/mhussnainashiq/shopsense-ai) — recommendation-focused React/FastAPI portfolio project using MongoDB; not a complete multi-vendor marketplace.
- [Nisrgg/ecommerce-recommender](https://github.com/Nisrgg/ecommerce-recommender) — TF-IDF/hybrid recommendation and explanation reference; its README describes SQLite and Gemini integration.

No single repository found in the search matched every proposal condition, the user's XAMPP/MySQL requirement and the supplied Figma frontend. The delivered implementation therefore combines a multi-vendor marketplace architecture with locally implemented AI modules and the user-supplied Luminae Figma visual direction. It is not an exact clone of any one repository.

## User-supplied Figma design

The supplied `Ecommerce UI Kit (Community).fig.zip` contains the Luminae e-commerce UI kit. Its Desktop, Tablet and Mobile frames informed the new React pages, layout and selected compressed image assets. Relevant design frame names include `Landing Desktop`, `Desktop Product details electronics`, `Desktop Reviews`, `Desktop Card checkout lock`, `Desktop Log in & sign up`, `Desktop Blog`, `Desktop About us`, `Mobile landing`, `Mobile Deatils & Filter` and the mobile product/checkout/auth variants.
