# AI Methods Used in the Local Demo

## Natural-language product search

1. Parse budget ranges and under/above constraints, product category, colour, purpose and requested features.
2. Build a text representation from product title, description, category, shop, tags and attributes.
3. Use scikit-learn `TfidfVectorizer` with unigrams/bigrams and cosine similarity to score semantic-ish lexical overlap.
4. Combine text similarity with explicit budget/category/colour/feature matches.
5. Return a ranked result with a numeric score and human-readable reasons.

## Personalised recommendations

The recommender combines TF-IDF affinity from saved interests and recently interacted products with preferred categories/colours, browsing/cart/wishlist/purchase history, budget, rating and stock signals. It returns per-product explanations. The current implementation is a local hybrid ranking baseline, not a pretrained transformer or LLM.

## Product comparison

Products are normalised against the current comparison set. The score uses user-adjustable weights for price, quality/customer rating and stock availability. The UI exposes these weights so the ranking can be changed according to user priorities.

## Review summary and sentiment

Reviews are classified using the star rating and a small positive/negative lexicon. Aspect keywords group comments around quality, fit/comfort, delivery, value and appearance. The service extracts representative positive/negative sentences and produces a compact summary. This is an explainable local NLP baseline; it does not claim to understand sarcasm or every language reliably.

## Support automation

The AI assistant answers only when the selected shop has a relevant shipping/return policy or the message is a recognised low-risk greeting/stock prompt. Unknown or sensitive order/payment/refund questions are handed to the shop owner. The original customer message, bot response, confidence reason and handoff status are persisted in MySQL.
