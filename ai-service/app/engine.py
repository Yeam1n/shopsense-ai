import hashlib
import json
import os
import re
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any

import numpy as np

try:
    from sentence_transformers import SentenceTransformer
except Exception:
    SentenceTransformer = None

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
except Exception:
    TfidfVectorizer = None
    cosine_similarity = None

MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
GROQ_TEXT_MODEL = "llama-3.1-8b-instant"
GROQ_VISION_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct"

_MODEL = None
_MODEL_LOAD_FAILED = False
_EMBED_CACHE: dict[str, np.ndarray] = {}


def _load_local_env():
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.exists():
        return
    try:
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v
    except Exception:
        pass


_load_local_env()

BANGLA_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")

BANGLA_NUMBER_WORDS = {
    "এক": 1, "দুই": 2, "তিন": 3, "চার": 4, "পাঁচ": 5,
    "ছয়": 6, "ছয়": 6, "সাত": 7, "আট": 8, "নয়": 9, "নয়": 9,
    "দশ": 10, "বিশ": 20, "ত্রিশ": 30, "চল্লিশ": 40, "পঞ্চাশ": 50,
    "ষাট": 60, "সত্তর": 70, "আশি": 80, "নব্বই": 90,
}

BANGLA_PRODUCT_SYNONYMS = {
    "ল্যাপটপ": ["laptop", "gaming laptop", "notebook", "macbook", "cyborg", "thinkpad", "vivobook", "ideapad", "zenbook"],
    "কম্পিউটার": ["laptop", "pc", "computer", "desktop"],
    "মনিটর": ["monitor", "display", "oled", "pulsar"],
    "গ্রাফিক্স": ["gpu", "graphics card", "rtx"],
    "ফোন": ["phone", "smartphone", "mobile", "iphone", "samsung", "redmi"],
    "মোবাইল": ["phone", "smartphone", "mobile", "iphone"],
    "ক্যামেরা": ["camera", "dslr", "mirrorless"],
    "হেডফোন": ["headphone", "earphone", "earbuds", "audio"],
    "জার্সি": ["jersey", "football jersey", "kit", "barcelona", "madrid", "argentina", "brazil"],
    "জুতা": ["shoe", "shoes", "sneaker", "footwear", "sandal", "boot", "new balance"],
    "স্নিকার": ["sneaker", "shoe", "shoes", "new balance"],
    "ড্রেস": ["dress", "gown", "outfit", "clothing"],
    "জামা": ["dress", "shirt", "top", "clothing", "t-shirt"],
    "শার্ট": ["shirt", "t-shirt", "top"],
    "পাঞ্জাবি": ["panjabi", "shirt", "ethnic"],
    "ঘড়ি": ["watch", "smartwatch"],
    "ঘড়ি": ["watch", "smartwatch"],
    "ব্যাগ": ["bag", "backpack", "handbag", "wallet"],
    "কসমেটিকস": ["cosmetics", "skincare", "makeup", "beauty"],
}

FILLER_WORDS = {
    "amar", "amr", "amra", "amake", "ami", "ekta", "ekti", "akta", "lagbe", "chai", "dorkar",
    "dekhao", "dekhan", "dao", "den", "kinte", "kinbo", "bhalo", "valo", "khub", "onek",
    "er", "moddhe", "vitore", "niche", "upore", "taka", "tk", "bdt", "hajar", "hazar", "lakh", "lac",
    "budget", "bujet", "under", "below", "within", "between", "from", "max", "maximum", "min",
    "minimum", "need", "want", "show", "me", "please", "pls", "looking", "for", "good", "best", "find",
    "আমার", "আমাকে", "একটা", "একটি", "লাগবে", "চাই", "দরকার", "দেখাও", "দেখান", "ভালো", "খুঁজে",
    "বাজেট", "টাকা", "টাকার", "হাজার", "লাখ", "লক্ষ", "এর", "মধ্যে", "ভিতরে", "নিচে", "উপরে", "জন্য",
}

COLOR_MAP = {
    "black": ["black", "কালো", "kalo"],
    "white": ["white", "সাদা", "shada", "sada"],
    "blue": ["blue", "নীল", "nil", "navy"],
    "green": ["green", "সবুজ", "sobuj", "sage"],
    "red": ["red", "লাল", "lal", "maroon"],
    "pink": ["pink", "গোলাপি", "golapi"],
    "purple": ["purple", "বেগুনি"],
    "yellow": ["yellow", "হলুদ", "holud"],
    "brown": ["brown", "বাদামি"],
    "beige": ["beige", "cream"],
    "grey": ["grey", "gray", "ধূসর", "ash"],
    "orange": ["orange", "কমলা"],
    "silver": ["silver", "রুপালি"],
    "gold": ["gold", "সোনালি", "golden"],
}

POSITIVE = {
    "good", "great", "excellent", "love", "beautiful", "comfortable", "quality",
    "fast", "perfect", "recommend", "amazing", "soft", "durable", "value", "helpful", "easy"
}
NEGATIVE = {
    "bad", "poor", "broken", "slow", "late", "cheap", "damaged", "wrong",
    "disappointed", "uncomfortable", "waste", "return", "defective", "small", "large", "expensive"
}
ASPECTS = {
    "quality": ["quality", "material", "fabric", "build", "durable", "finish"],
    "fit and comfort": ["fit", "size", "comfortable", "comfort", "tight", "loose", "soft"],
    "delivery": ["delivery", "shipping", "courier", "arrived", "late", "fast"],
    "value for money": ["price", "value", "cost", "worth", "expensive", "cheap"],
    "appearance": ["color", "colour", "look", "design", "beautiful", "style"]
}


def get_semantic_model():
    global _MODEL, _MODEL_LOAD_FAILED
    if _MODEL is not None:
        return _MODEL
    if _MODEL_LOAD_FAILED or SentenceTransformer is None:
        return None
    try:
        print(f"[ShopSense AI] Loading multilingual model: {MODEL_NAME} ...")
        _MODEL = SentenceTransformer(MODEL_NAME)
        print("[ShopSense AI] Multilingual semantic model ready!")
        return _MODEL
    except Exception as exc:
        print(f"[ShopSense AI] Semantic model load failed, falling back to TF-IDF: {exc}")
        _MODEL_LOAD_FAILED = True
        return None


def _json(value: Any, default):
    if value is None or value == "":
        return default
    if isinstance(value, (dict, list)):
        return value
    try:
        return json.loads(value)
    except Exception:
        return default


def _normalize_bangla_numbers(text: str) -> str:
    s = str(text or "").translate(BANGLA_DIGITS).lower()
    for word, num in BANGLA_NUMBER_WORDS.items():
        s = re.sub(rf"(?<!\S){re.escape(word)}(?!\S)", str(num), s)
    return s


def _extract_compound_bdt(text: str) -> int | None:
    s = _normalize_bangla_numbers(text).replace(",", "")
    comp = re.search(
        r"(\d+(?:\.\d+)?)\s*(?:লাখ|লক্ষ|lakh|lac)\s*(?:(\d+(?:\.\d+)?)\s*(?:হাজার|hajar|hazar|thousand|k))?",
        s,
    )
    if comp:
        lakhs = float(comp.group(1)) * 100000.0
        thousands = float(comp.group(2)) * 1000.0 if comp.group(2) else 0.0
        total = int(round(lakhs + thousands))
        if total > 0:
            return total

    thou = re.search(r"(\d+(?:\.\d+)?)\s*(?:হাজার|hajar|hazar|thousand|k)\b", s)
    if thou:
        val = int(round(float(thou.group(1)) * 1000.0))
        if val > 0:
            return val

    plain = re.search(r"(?:৳|tk\.?\s*|bdt\s*)(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:টাকা|টাকার|taka|tk|bdt)\b", s)
    if plain:
        raw_num = plain.group(1) or plain.group(2)
        val = int(round(float(raw_num)))
        if val > 0:
            return val

    return None


def _parse_amount(raw: str) -> float | None:
    compound = _extract_compound_bdt(raw)
    if compound is not None:
        return float(compound)
    cleaned = _normalize_bangla_numbers(raw).replace(",", "").strip()
    if not cleaned:
        return None
    try:
        val = float(re.sub(r"[^0-9.]", "", cleaned))
        return val if val > 0 else None
    except ValueError:
        return None


def _text(product: dict) -> str:
    attrs = _json(product.get("attributes") or product.get("attributes_json"), {})
    tags = _json(product.get("tags") or product.get("tags_json"), [])
    parts = [
        str(product.get("title", "")),
        str(product.get("description", "")),
        str(product.get("category_name", "")),
        str(product.get("category_slug", "")).replace("-", " "),
        str(product.get("shop_name", "")),
        " ".join(map(str, tags if isinstance(tags, list) else [])),
        " ".join(f"{k} {v}" for k, v in attrs.items()) if isinstance(attrs, dict) else str(attrs),
    ]
    return " ".join(p.strip() for p in parts if p and str(p).strip())


def _tokens(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 1}


def _clean_query_for_matching(query: str) -> str:
    q = _normalize_bangla_numbers(query)
    q = re.sub(r"৳?\s*\d[\d.,]*\s*(?:লাখ|লক্ষ|lakh|lac|k|thousand|হাজার|hajar|hazar|টাকা|টাকার|taka|tk|bdt)?", " ", q)
    words = re.findall(r"[^\s,?!.;:]+", q)
    expanded = []
    for w in words:
        if w in FILLER_WORDS or len(w) <= 1:
            continue
        if w in BANGLA_PRODUCT_SYNONYMS:
            expanded.extend(BANGLA_PRODUCT_SYNONYMS[w])
        elif re.fullmatch(r"[a-z0-9-]+", w):
            expanded.append(w)
    return " ".join(dict.fromkeys(expanded)).strip()


def _parse_intent_regex(query: str) -> dict:
    q = _normalize_bangla_numbers(query)
    clean = _clean_query_for_matching(query)
    intent = {
        "item_keywords": [w for w in re.findall(r"[a-z0-9]+", clean) if len(w) > 1],
        "budget_min": None,
        "budget_max": None,
        "color": None,
        "features": [],
        "sort_hint": None,
        "source": "regex",
    }

    between = re.search(
        r"(?:between|from)\s*(?:৳|tk\s*|bdt\s*)?([\d.,]+\s*(?:লাখ|লক্ষ|lakh|lac|হাজার|hajar|hazar|thousand|k)?)\s*(?:and|to|-)\s*(?:৳|tk\s*|bdt\s*)?([\d.,]+\s*(?:লাখ|লক্ষ|lakh|lac|হাজার|hajar|hazar|thousand|k)?)",
        q,
    )
    above = re.search(
        r"(?:above|over|more than|minimum|এর উপরে)\s*(?:৳|tk\s*|bdt\s*)?([\d.,]+\s*(?:লাখ|লক্ষ|lakh|lac|হাজার|hajar|hazar|thousand|k)?)",
        q,
    )

    if between:
        lo = _parse_amount(between.group(1))
        hi = _parse_amount(between.group(2))
        if lo is not None:
            intent["budget_min"] = int(lo)
        if hi is not None:
            intent["budget_max"] = int(hi)
    elif above:
        amt = _parse_amount(above.group(1))
        if amt is not None:
            intent["budget_min"] = int(amt)
    else:
        compound_amt = _extract_compound_bdt(q)
        if compound_amt is not None:
            intent["budget_max"] = compound_amt
        else:
            under = re.search(
                r"(?:under|below|less than|within|max(?:imum)?|budget(?: of)?|bujet|এর মধ্যে|এর নিচে|ভিতরে|বাজেট)\s*(?:৳|tk\s*|bdt\s*)?([\d.,]+)",
                q,
            )
            if under:
                amt = _parse_amount(under.group(1))
                if amt is not None:
                    intent["budget_max"] = int(amt)

    for canonical_color, aliases in COLOR_MAP.items():
        if any(re.search(rf"(?<!\w){re.escape(alias)}(?!\w)", q) for alias in aliases):
            intent["color"] = canonical_color
            break

    if any(w in q for w in ["cheap", "cheapest", "কম দাম", "সস্তা", "low price"]):
        intent["sort_hint"] = "budget"
    elif any(w in q for w in ["best", "top rated", "premium", "সবচেয়ে ভালো", "সেরা"]):
        intent["sort_hint"] = "quality"

    return intent


def _groq_request(payload: dict, timeout: int = 12) -> dict | None:
    api_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not api_key:
        return None
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "ShopSense-AI/2.4",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _extract_json_object(text: str) -> dict | None:
    if not text:
        return None
    try:
        return json.loads(text)
    except Exception:
        match = re.search(r"\{.*\}", text, re.S)
        if match:
            try:
                return json.loads(match.group(0))
            except Exception:
                return None
    return None


def _parse_intent_groq(query: str, available_categories: list[str] | None = None) -> dict | None:
    cats_str = ", ".join(available_categories or [])
    system_prompt = (
        "You are a precise e-commerce search intent parser for a Bangladeshi marketplace (currency: BDT). "
        "Users may speak or type in Bangla script, Banglish, or English. "
        "CRITICAL Bangladeshi number rules: 1 হাজার / 1 hajar / 1k = 1,000; 1 লাখ / 1 লক্ষ / 1 lakh = 100,000; "
        "'১ লাখ ৬০ হাজার' or '1 lakh 60 thousand' = 160000. "
        f"Available catalog categories: [{cats_str}]. "
        "Return ONLY valid JSON with these exact keys:\n"
        "- item_keywords: array of 2-6 lowercase English nouns/synonyms for the exact product requested "
        "(e.g. ['laptop', 'gaming laptop', 'notebook'] or ['jersey', 'football jersey', 'kit'] or ['shoe', 'sneaker', 'footwear']). "
        "Never include budget or filler words here.\n"
        "- category_hint: matching category slug from available catalog categories if clear, else null\n"
        "- budget_min: integer in BDT or null\n"
        "- budget_max: integer in BDT or null\n"
        "- color: single lowercase English color name or null\n"
        "- features: array of lowercase English feature/brand keywords\n"
        "- sort_hint: 'budget' | 'quality' | null"
    )
    payload = {
        "model": GROQ_TEXT_MODEL,
        "temperature": 0,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": query},
        ],
    }
    try:
        data = _groq_request(payload, timeout=8)
        if not data:
            return None
        parsed = _extract_json_object(data["choices"][0]["message"]["content"]) or {}
        return {
            "item_keywords": [str(x).strip().lower() for x in (parsed.get("item_keywords") or []) if str(x).strip()],
            "category_hint": str(parsed.get("category_hint") or "").strip().lower() or None,
            "budget_min": int(parsed["budget_min"]) if parsed.get("budget_min") is not None else None,
            "budget_max": int(parsed["budget_max"]) if parsed.get("budget_max") is not None else None,
            "color": str(parsed["color"]).strip().lower() if parsed.get("color") else None,
            "features": [str(x).strip().lower() for x in (parsed.get("features") or []) if str(x).strip()],
            "sort_hint": parsed.get("sort_hint") if parsed.get("sort_hint") in ("budget", "quality") else None,
            "source": "groq-llm",
        }
    except Exception as exc:
        print(f"[ShopSense AI] Groq parse skipped ({exc}), using local parser.")
        return None


def _match_catalog_ids_with_groq(query: str, intent: dict, products: list[dict]) -> list[int] | None:
    """
    Ask Groq LLM to identify WHICH catalog products genuinely match the requested item type
    (e.g., recognizing 'MSI Cyborg A15 AI' as a laptop even without the word 'laptop' in title,
    and strictly excluding monitors when user asks for laptop, or phones when user asks for jersey).
    Budget filtering is done deterministically in Python after this step.
    """
    if not products or len(products) > 120:
        return None
    api_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not api_key:
        return None

    catalog = [
        {
            "id": int(p["id"]),
            "title": str(p.get("title") or "")[:90],
            "category": str(p.get("category_name") or p.get("category_slug") or ""),
            "shop": str(p.get("shop_name") or ""),
            "desc": str(p.get("description") or "")[:90],
        }
        for p in products
        if p.get("id") is not None
    ]

    item_hint = ", ".join(intent.get("item_keywords") or []) or query
    system_msg = (
        "You are a strict e-commerce product matcher. "
        "Given a customer's request and a product catalog, return ONLY the product IDs that genuinely belong to the exact product type the customer wants. "
        "IMPORTANT RULES:\n"
        "1. Recognize real-world model names even if the generic word is missing from the title "
        "(e.g., 'MSI Cyborg A15', 'ASUS ROG Strix G16', 'MacBook', 'ThinkPad' ARE laptops; 'MSI MAG 272QP', 'ROG Strix Pulsar XG27' are MONITORS, NOT laptops).\n"
        "2. STRICTLY exclude unrelated product types (e.g., if user asks for jersey, NEVER return phones, shoes, dresses, or monitors; if user asks for laptop, NEVER return monitors or GPUs).\n"
        "3. IGNORE price/budget in this step (budget will be filtered separately). Return ALL matching product IDs regardless of price.\n"
        'Return ONLY valid JSON: {"matched_ids": [<int>, ...]}'
    )
    user_msg = json.dumps(
        {"customer_query": query, "requested_item": item_hint, "catalog": catalog},
        ensure_ascii=False,
    )

    payload = {
        "model": GROQ_TEXT_MODEL,
        "temperature": 0,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_msg},
            {"role": "user", "content": user_msg},
        ],
    }
    try:
        data = _groq_request(payload, timeout=10)
        if not data:
            return None
        parsed = _extract_json_object(data["choices"][0]["message"]["content"]) or {}
        raw_ids = parsed.get("matched_ids")
        if not isinstance(raw_ids, list):
            return None
        valid_ids = {int(p["id"]) for p in products if p.get("id") is not None}
        out = []
        for x in raw_ids:
            try:
                pid = int(x)
                if pid in valid_ids and pid not in out:
                    out.append(pid)
            except (TypeError, ValueError):
                continue
        return out
    except Exception as exc:
        print(f"[ShopSense AI] Groq catalog match skipped ({exc}), using hybrid matcher.")
        return None


def parse_intent(query: str, available_categories: list[str] | None = None) -> dict:
    fallback = _parse_intent_regex(query)
    llm_intent = _parse_intent_groq(query, available_categories)
    if not llm_intent:
        return fallback
    if llm_intent["budget_max"] is None and fallback["budget_max"] is not None:
        llm_intent["budget_max"] = fallback["budget_max"]
    if llm_intent["budget_min"] is None and fallback["budget_min"] is not None:
        llm_intent["budget_min"] = fallback["budget_min"]
    if not llm_intent["item_keywords"]:
        llm_intent["item_keywords"] = fallback["item_keywords"]
    return llm_intent


def _lexical_similarities(query: str, docs: list[str]) -> list[float]:
    if not docs:
        return []
    lowered_docs = [d.lower() for d in docs]
    if TfidfVectorizer is not None:
        try:
            matrix = TfidfVectorizer(ngram_range=(1, 2), max_features=12000).fit_transform(
                lowered_docs + [query.lower()]
            )
            return [max(0.0, float(s)) for s in cosine_similarity(matrix[-1], matrix[:-1]).ravel()]
        except ValueError:
            pass
    q = _tokens(query)
    return [len(q & _tokens(doc)) / max(1, len(q)) for doc in lowered_docs]


def _semantic_similarities(query: str, products: list[dict], docs: list[str]) -> list[float] | None:
    model = get_semantic_model()
    if model is None or not docs:
        return None

    missing_indices = []
    missing_texts = []
    keys = []

    for idx, (product, doc) in enumerate(zip(products, docs)):
        key = hashlib.md5(f"{product.get('id', '')}:{doc}".encode("utf-8", errors="ignore")).hexdigest()
        keys.append(key)
        if key not in _EMBED_CACHE:
            missing_indices.append(idx)
            missing_texts.append(doc)

    if missing_texts:
        new_vecs = model.encode(missing_texts, normalize_embeddings=True, show_progress_bar=False)
        for idx, vec in zip(missing_indices, new_vecs):
            _EMBED_CACHE[keys[idx]] = np.asarray(vec, dtype=np.float32)

    if len(_EMBED_CACHE) > 5000:
        _EMBED_CACHE.clear()
        return _semantic_similarities(query, products, docs)

    prod_matrix = np.vstack([_EMBED_CACHE[k] for k in keys])
    query_vec = np.asarray(model.encode([query], normalize_embeddings=True, show_progress_bar=False)[0], dtype=np.float32)
    scores = np.dot(prod_matrix, query_vec)
    return [max(0.0, float(s)) for s in scores]


def _similarities(query: str, products: list[dict]) -> tuple[list[float], list[float], str]:
    docs = [_text(p) for p in products]
    if not docs or not query.strip():
        return [0.0] * len(products), [0.0] * len(products), "empty"

    lex_sims = _lexical_similarities(query, docs)
    sem_sims = _semantic_similarities(query, products, docs)

    if sem_sims is not None:
        hybrid = [0.65 * s + 0.35 * l for s, l in zip(sem_sims, lex_sims)]
        return hybrid, lex_sims, "llm-semantic-hybrid"

    return lex_sims, lex_sims, "llm-tfidf-hybrid"


def _matches_item_keywords(keywords: list[str], text_lower: str, title_lower: str) -> tuple[bool, int]:
    if not keywords:
        return True, 0
    hits = 0
    for kw in keywords:
        kw_clean = kw.strip().lower()
        if not kw_clean:
            continue
        singular = kw_clean[:-1] if kw_clean.endswith("s") and len(kw_clean) > 3 else kw_clean
        pattern = rf"(?<!\w){re.escape(singular)}s?(?!\w)"
        if re.search(pattern, title_lower):
            hits += 2
        elif re.search(pattern, text_lower):
            hits += 1
    return hits > 0, hits


def _rank_with_intent(query: str, intent: dict, products: list[dict], filters: dict | None = None, *, catalog_llm: bool = True, strict_text: bool = False) -> dict:
    if not products:
        return {
            "query": query,
            "parsed_intent": intent,
            "results": [],
            "message": "No products available in the marketplace right now.",
            "near_miss": None,
            "ai_mode": intent.get("source", "local"),
        }

    # Apply explicit UI filters (category/shop/maxPrice) first
    filtered_products = []
    for p in products:
        price = float(p.get("price") or 0)
        if filters:
            if filters.get("category") and str(p.get("category_slug")) != str(filters["category"]):
                continue
            if filters.get("shop") and str(filters["shop"]) not in (
                str(p.get("shop_slug") or ""),
                str(p.get("shop_id") or ""),
            ):
                continue
            if filters.get("maxPrice") and price > float(filters["maxPrice"]):
                continue
        filtered_products.append(p)

    # Use Groq LLM to accurately identify matching products (even when title only has model name)
    llm_matched_ids = _match_catalog_ids_with_groq(query, intent, filtered_products) if catalog_llm else None
    llm_matched_set = set(llm_matched_ids) if llm_matched_ids is not None else None

    search_terms = list(intent.get("item_keywords") or []) + list(intent.get("features") or [])
    match_query = " ".join(search_terms).strip() or _clean_query_for_matching(query)
    if strict_text:
        sims = lex_sims = _lexical_similarities(match_query, [_text(p) for p in filtered_products])
        sim_mode = "strict-type+tfidf"
    else:
        sims, lex_sims, sim_mode = _similarities(match_query, filtered_products)

    item_keywords = intent.get("item_keywords") or []
    budget_max = intent.get("budget_max")
    budget_min = intent.get("budget_min")

    matched_in_budget = []
    matched_over_budget_prices = []

    for product, similarity, lex_sim in zip(filtered_products, sims, lex_sims):
        price = float(product.get("price") or 0)
        pid = int(product["id"]) if product.get("id") is not None else None
        title_lower = str(product.get("title") or "").lower()
        text_lower = _text(product).lower()

        kw_matched, kw_hits = _matches_item_keywords(item_keywords, text_lower, title_lower)

        if strict_text:
            # Candidate identity was checked before ranking; no semantic override.
            kw_matched, kw_hits = True, max(kw_hits, 2)
        elif llm_matched_set is not None:
            if pid not in llm_matched_set:
                continue
        else:
            if item_keywords and not kw_matched and similarity < 0.72:
                continue
            if not item_keywords and similarity < 0.35 and lex_sim < 0.12:
                continue

        if budget_max is not None and price > float(budget_max):
            matched_over_budget_prices.append(price)
            continue
        if budget_min is not None and price < float(budget_min):
            continue

        rating = float(product.get("rating") or 0)
        stock = int(product.get("stock") or 0)

        base_boost = 35.0 if (llm_matched_set is not None and pid in llm_matched_set) else 0.0
        score = base_boost + float(similarity) * 45.0 + min(25.0, kw_hits * 10.0)
        reasons = []

        if llm_matched_set is not None and pid in llm_matched_set:
            reasons.append("AI verified match for your request")
        elif kw_hits >= 2:
            reasons.append("Exact match for what you asked")
        elif kw_matched or similarity >= 0.45:
            reasons.append("Relevant match for your search")

        if budget_max is not None:
            score += 10.0
            reasons.append(f"Within your ৳{int(budget_max):,} budget")

        if intent.get("color"):
            aliases = COLOR_MAP.get(intent["color"], [intent["color"]])
            if any(re.search(rf"(?<!\w){re.escape(a)}(?!\w)", text_lower) for a in aliases):
                score += 12.0
                reasons.append(f"Available in {intent['color']}")
            else:
                score -= 6.0

        matched_features = [f for f in (intent.get("features") or []) if f in text_lower]
        if matched_features:
            score += min(15.0, len(matched_features) * 6.0)
            reasons.append(f"Matches {', '.join(matched_features[:2])}")

        if rating >= 4.0:
            score += min(5.0, rating)
            reasons.append(f"Rated {rating:.1f}★")
        if stock > 0:
            score += 2.0
        else:
            score -= 10.0

        product_out = dict(product)
        product_out["match_score"] = round(max(0.0, min(100.0, score)), 1)
        product_out["reasons"] = reasons[:3]
        matched_in_budget.append(product_out)

    if intent.get("sort_hint") == "budget":
        matched_in_budget.sort(key=lambda p: (float(p.get("price") or 0), -p["match_score"]))
    else:
        matched_in_budget.sort(key=lambda p: p["match_score"], reverse=True)

    message = None
    near_miss = None
    if not matched_in_budget:
        item_label = item_keywords[0] if item_keywords else query
        color_prefix = f"{intent['color']} " if intent.get("color") else ""
        if budget_max is not None and matched_over_budget_prices:
            cheapest = int(np.ceil(min(matched_over_budget_prices)))
            count_at_cheapest = sum(1 for pr in matched_over_budget_prices if pr <= cheapest)
            suggested_query = f"{color_prefix}{item_label} under {cheapest}".strip()
            message = (
                f"আপনার দেওয়া বাজেট (৳{int(budget_max):,}) অনুযায়ী কোনো '{item_label}' পাওয়া যায়নি। "
                f"সবচেয়ে কম দামের ম্যাচিং প্রোডাক্ট ৳{cheapest:,} থেকে শুরু হচ্ছে।"
            )
            near_miss = {
                "suggested_budget": cheapest,
                "count": count_at_cheapest,
                "total_available": len(matched_over_budget_prices),
                "suggested_query": suggested_query,
                "label": f"৳{cheapest:,}-এ {count_at_cheapest}টি {item_label} আছে — এখনই দেখুন",
            }
        elif budget_max is not None:
            message = f"আপনার দেওয়া প্রেফারেন্স অনুযায়ী ৳{int(budget_max):,} বাজেটের মধ্যে কোনো '{item_label}' পাওয়া যায়নি।"
        else:
            message = f"আপনার দেওয়া প্রেফারেন্স ('{query}') অনুযায়ী স্টোরে এই মুহূর্তে কোনো প্রোডাক্ট পাওয়া যায়নি।"

    return {
        "query": query,
        "parsed_intent": intent,
        "results": matched_in_budget[:40],
        "message": message,
        "near_miss": near_miss,
        "ai_mode": f"{'groq-catalog-match' if llm_matched_set is not None else intent.get('source', 'local')}+{sim_mode}",
    }


# Strict natural-language search: category/type is an eligibility rule, not a score.
_TEXT_STOPWORDS = FILLER_WORDS | {
    "bro", "brother", "bhai", "vai", "ভাই", "the", "a", "an", "i", "you", "my", "your",
    "could", "can", "would", "will", "should", "some", "any", "of", "to", "in", "on",
    "at", "with", "and", "or", "is", "are", "it", "this", "that", "these", "those",
    "get", "give", "search", "buy", "purchase", "tell", "help", "available", "stock",
    "product", "products", "item", "items", "something", "than", "less", "more", "above",
    "over", "up", "price", "cost", "cheap", "cheapest", "top", "rated", "quality", "only",
    "three", "thousand", "hundred", "color", "colour", "bdt", "bangladesh", "rupee", "rupees",
}
_TYPE_ALIASES = {
    "shoe": ("shoe", "shoes", "footwear", "sneaker", "trainer", "loafer", "boot", "sandal", "slipper", "জুতা", "জুতো", "juta", "juto"),
    "dress": ("dress", "gown", "kurti", "kameez", "3pcs", "three piece", "ড্রেস", "জামা"),
    "hoodie": ("hoodie", "hooded sweatshirt", "হুডি", "hudi"),
    "pant": ("pant", "trouser", "jeans", "jogger", "প্যান্ট"),
    "shirt": ("shirt", "t-shirt", "tshirt", "tee", "শার্ট"),
    "jersey": ("jersey", "football kit", "জার্সি", "jarsi"),
    "laptop": ("laptop", "notebook", "macbook", "thinkpad", "vivobook", "ideapad", "zenbook", "cyborg", "ল্যাপটপ"),
    "phone": ("phone", "smartphone", "mobile", "iphone", "ফোন", "মোবাইল"),
    "camera": ("camera", "dslr", "mirrorless", "ক্যামেরা"),
    "monitor": ("monitor", "মনিটর"),
    "gpu": ("gpu", "graphics card", "গ্রাফিক্স কার্ড"),
    "computer": ("computer", "desktop", "pc", "কম্পিউটার"),
    "headphone": ("headphone", "earphone", "earbud", "headset", "হেডফোন"),
    "watch": ("watch", "smartwatch", "ঘড়ি", "ঘড়ি"),
    "bag": ("bag", "backpack", "handbag", "luggage", "ব্যাগ"),
    "wallet": ("wallet", "ওয়ালেট"),
    "socks": ("sock", "socks", "মোজা"),
    "case": ("case", "cover", "কভার"),
    "charger": ("charger", "charging adapter", "চার্জার"),
    "keyboard": ("keyboard", "কিবোর্ড", "কীবোর্ড"),
    "mouse": ("mouse", "মাউস"),
    "cosmetics": ("cosmetics", "makeup", "কসমেটিকস"),
    "lipstick": ("lipstick", "লিপস্টিক"),
    "perfume": ("perfume", "fragrance", "পারফিউম"),
    "panjabi": ("panjabi", "punjabi", "পাঞ্জাবি"),
}


def _strict_words(value: str) -> list[str]:
    # Bangla vowel marks are included, unlike Python's default \w.
    words = re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)*|[\u0980-\u09ff]+", _normalize_bangla_numbers(value))
    return [w for w in words if w not in _TEXT_STOPWORDS and len(w) > 1 and not re.fullmatch(r"\d+(?:k)?", w)]


def _has_term(text: str, term: str) -> bool:
    text = re.sub(r"[-_]", " ", str(text).lower())
    term = re.sub(r"[-_]", " ", str(term).lower()).strip()
    if not term:
        return False
    # Basic English singular/plural matching, word boundaries (not substrings).
    tail = ""
    if term.isascii() and term.endswith("s") and not term.endswith("ss"):
        term = term[:-1]
        tail = "s?"
    elif term.isascii():
        tail = "(?:s|es)?"
    return bool(re.search(rf"(?<![\w\u0980-\u09ff]){re.escape(term)}{tail}(?![\w\u0980-\u09ff])", text))


def _type_hits(text: str) -> list[str]:
    return [kind for kind, aliases in _TYPE_ALIASES.items() if any(_has_term(text, a) for a in aliases)]


def _product_type(product: dict) -> set[str]:
    title = str(product.get("title") or "")
    attrs = _json(product.get("attributes") or product.get("attributes_json"), {})
    attrs = attrs if isinstance(attrs, dict) else {}
    explicit = " ".join(str(attrs.get(k) or "") for k in ("product_type", "item_type", "type", "subcategory"))
    title_types = _type_hits(title + " " + explicit)
    # A phone case is a case, not a phone; a laptop charger is a charger.
    for accessory in ("case", "charger", "socks"):
        if accessory in title_types:
            return {accessory}
    if "phone" in title_types and "camera" in title_types:
        return {"phone"}
    if title_types:
        return set(title_types)
    category = f"{product.get('category_name') or ''} {product.get('category_slug') or ''}"
    cat_types = _type_hits(category)
    if len(cat_types) == 1:
        return set(cat_types)
    # The beginning of a description can identify a named model. Do not use
    # arbitrary description mentions, store names, tags, or similarity alone.
    desc = str(product.get("description") or "").split(".")[0]
    desc = re.split(r"\b(?:with|for|pairs?|matches?|compatible|features?)\b", desc, maxsplit=1, flags=re.I)[0]
    types = _type_hits(desc)
    return set(types) if len(types) == 1 else set()


def _strict_intent(query: str, categories: list[str]) -> dict:
    intent = parse_intent(query, categories)
    local = _parse_intent_regex(query)
    words = _strict_words(query)
    # Pick an explicitly requested type (last noun in a compound is the item,
    # e.g. camera phone). Explicit accessory nouns take priority.
    types = _type_hits(query)
    kind = next((k for k in ("case", "charger", "socks") if k in types), None)
    if not kind and types:
        def last_position(k):
            positions = [query.lower().rfind(a.lower()) for a in _TYPE_ALIASES[k] if _has_term(query, a)]
            return max(positions, default=-1)
        kind = max(types, key=last_position)
    if not kind:
        parsed_types = _type_hits(" ".join(intent.get("item_keywords") or []))
        if len(parsed_types) == 1:
            kind = parsed_types[0]
    if kind:
        intent["item_keywords"] = [kind]
        color_words = {a for aliases in COLOR_MAP.values() for a in aliases}
        aliases = _TYPE_ALIASES[kind]
        extras = [w for w in words if w not in color_words and not any(_has_term(a, w) or _has_term(w, a) for a in aliases)]
        intent["features"] = list(dict.fromkeys(list(intent.get("features") or []) + extras))
    else:
        colors = {a for aliases in COLOR_MAP.values() for a in aliases}
        meaningful = [w for w in words if w not in colors]
        intent["item_keywords"] = list(dict.fromkeys(meaningful))
    for bound in ("budget_min", "budget_max"):
        if local.get(bound) is not None:
            intent[bound] = local[bound]
    intent["color"] = local.get("color") or intent.get("color")
    intent["sort_hint"] = local.get("sort_hint") or intent.get("sort_hint")
    return intent


def _strict_eligible(product: dict, keywords: list[str]) -> bool:
    if not keywords:
        return False
    if len(keywords) == 1 and keywords[0] in _TYPE_ALIASES:
        return keywords[0] in _product_type(product)
    # Generic catalog-driven product names (including new types) must match
    # every substantive search token in identity fields, not arbitrary prose.
    identity = f"{product.get('title') or ''} {product.get('category_name') or ''} {product.get('category_slug') or ''}"
    return all(_has_term(identity, word) for word in keywords)


def search_products(query: str, products: list[dict], filters: dict | None = None) -> dict:
    available_cats = sorted({str(p.get("category_slug")) for p in products if p.get("category_slug")})
    intent = _strict_intent(query, available_cats)
    eligible = [p for p in products if _strict_eligible(p, intent["item_keywords"])]
    if not eligible:
        label = " ".join(intent["item_keywords"]) or query
        budget = intent.get("budget_max")
        message = f"আপনার চাওয়া '{label}' প্রোডাক্টটি বর্তমানে পাওয়া যায়নি।"
        if budget is not None:
            message = f"৳{int(budget):,} বাজেটের মধ্যে কোনো '{label}' পাওয়া যায়নি।"
        return {"query": query, "parsed_intent": intent, "results": [], "message": message,
                "near_miss": None, "ai_mode": f"{intent.get('source', 'local')}+strict-type"}
    return _rank_with_intent(query, intent, eligible, filters, catalog_llm=False, strict_text=True)


def visual_search_products(image_data_url: str, products: list[dict], note: str = "", filters: dict | None = None) -> dict:
    # Import lazily so missing optional visual dependencies do not break text search.
    def response(status, message, **extra):
        return {"query": note or "Visual search", "detected": None, "results": [],
                "message": message, "near_miss": None, "ai_mode": "local-visual",
                "visual_status": status, **extra}

    try:
        from .visual_index import decode_image, retrieve
    except ImportError:
        result = _vision_text_search(image_data_url, products, note, filters)
        result["visual_status"] = "matches" if result["results"] else "unavailable"
        return result
    try:
        image, digest = decode_image(image_data_url)
    except Exception:
        return response("invalid_image", "ছবিটি পড়া যায়নি। সঠিক JPG, PNG বা WEBP ছবি আপলোড করুন।")

    note_intent = _parse_intent_regex(note)
    filters = filters or {}
    eligible = []
    for p in products:
        price = float(p.get("price") or 0)
        if filters.get("category") and str(p.get("category_slug")) != str(filters["category"]):
            continue
        if filters.get("shop") and str(filters["shop"]) not in (str(p.get("shop_slug")), str(p.get("shop_id"))):
            continue
        if filters.get("maxPrice") and price > float(filters["maxPrice"]):
            continue
        if note_intent.get("budget_max") is not None and price > note_intent["budget_max"]:
            continue
        if note_intent.get("budget_min") is not None and price < note_intent["budget_min"]:
            continue
        eligible.append(p)
    if not eligible:
        return response("no_match", "এই বাজেট বা ফিল্টারে কোনো প্রোডাক্ট নেই।")

    local_results, coverage = retrieve(image, digest, eligible)
    if local_results:
        exact = [r for r in local_results if r["visual_match_type"] in ("exact_image", "near_duplicate")]
        item = exact[0].get("title") if exact else None
        out = response("matches", None, visual_coverage=coverage)
        out.update(results=local_results, detected={"item": item, "color": None, "keywords": []} if item else None,
                   ai_mode="local-clip" if coverage["clip_used"] else "local-image",
                   exact_count=len(exact))
        return out

    # Only if local retrieval found nothing, ask Groq for product-type retrieval.
    # This path does not make a second catalog LLM call or fabricate default keywords.
    result = _vision_text_search(image_data_url, eligible, note, filters)
    result["visual_coverage"] = coverage
    if result["results"]:
        for row in result["results"]:
            row["visual_match_type"] = "text_from_vision"
        result["visual_status"] = "matches"
        result["exact_count"] = 0
    elif result.get("ai_mode") in ("vision-error", "vision-no-key"):
        if coverage["clip_complete"] and coverage["complete"]:
            result["visual_status"] = "no_match"
            result["message"] = "স্থানীয় image search-এ যথেষ্ট মিল পাওয়া যায়নি।"
        else:
            result["visual_status"] = "unavailable"
            result["message"] = "ছবির নির্ভরযোগ্য মিল যাচাই করা যায়নি। Local CLIP model সেটআপ করুন অথবা Vision API পরীক্ষা করুন।"
    else:
        result["visual_status"] = "no_match"
    return result


def _vision_text_search(
    image_data_url: str,
    products: list[dict],
    note: str = "",
    filters: dict | None = None,
) -> dict:
    if not image_data_url or not str(image_data_url).startswith("data:image/"):
        return {
            "query": note or "Visual search",
            "detected": None,
            "results": [],
            "message": "অনুগ্রহ করে একটি সঠিক ছবি (JPG, PNG, WEBP) আপলোড করুন।",
            "near_miss": None,
            "ai_mode": "vision-error",
        }

    prompt = (
        "Analyze this product image for an e-commerce visual search engine. "
        "First identify the exact product category and item shown in the image (e.g. laptop, gaming laptop, jersey, sneaker, dress, smartphone, watch, bag, monitor, gpu). "
        "Return ONLY raw JSON (no markdown, no explanation) with these exact keys:\n"
        "- detected_item: short human-readable English product name (e.g. 'ASUS ROG Gaming Laptop', 'White Football Jersey', 'Black Running Sneakers')\n"
        "- item_keywords: array of 3-6 lowercase English search keywords/synonyms for this exact product type (e.g. ['laptop', 'gaming laptop', 'notebook'])\n"
        "- color: primary lowercase English color name or null\n"
        "- features: array of 2-5 lowercase English style/material/brand words visible in the image\n"
        "- search_query: concise 3-6 word English search query describing this item"
    )
    if note.strip():
        prompt += f"\nUser extra note: {note.strip()}"

    payload = {
        "model": os.getenv("GROQ_VISION_MODEL", GROQ_VISION_MODEL),
        "temperature": 0.1,
        "max_tokens": 300,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": image_data_url}},
                ],
            }
        ],
    }

    try:
        data = _groq_request(payload, timeout=18)
        if not data:
            return {
                "query": note or "Visual search",
                "detected": None,
                "results": [],
                "message": "Visual search চালু করতে ai-service/.env ফাইলে GROQ_API_KEY সেট করুন।",
                "near_miss": None,
                "ai_mode": "vision-no-key",
            }
        raw_content = data["choices"][0]["message"]["content"]
        parsed = _extract_json_object(raw_content) or {}
        if not parsed.get("item_keywords") or not parsed.get("detected_item"):
            raise ValueError("Vision returned no usable product identification")
    except Exception as exc:
        print(f"[ShopSense AI] Visual search error: {exc}")
        return {
            "query": note or "Visual search",
            "detected": None,
            "results": [],
            "message": "ছবিটি বিশ্লেষণ করা যায়নি। অনুগ্রহ করে ছোট সাইজের JPG বা PNG ছবি দিয়ে আবার চেষ্টা করুন।",
            "near_miss": None,
            "ai_mode": "vision-error",
        }

    note_intent = _parse_intent_regex(note) if note.strip() else {}
    detected_item = str(parsed.get("detected_item") or "Product").strip()
    search_query = str(parsed.get("search_query") or detected_item).strip()
    if note_intent.get("budget_max"):
        search_query = f"{search_query} under {note_intent['budget_max']}"

    intent = {
        "item_keywords": [str(x).strip().lower() for x in (parsed.get("item_keywords") or []) if str(x).strip()],
        "budget_min": note_intent.get("budget_min"),
        "budget_max": note_intent.get("budget_max"),
        "color": str(parsed.get("color")).strip().lower() if parsed.get("color") else note_intent.get("color"),
        "features": [str(x).strip().lower() for x in (parsed.get("features") or []) if str(x).strip()],
        "sort_hint": note_intent.get("sort_hint"),
        "source": "groq-vision",
    }

    res = _rank_with_intent(search_query, intent, products, filters, catalog_llm=False)
    res["detected"] = {
        "item": detected_item,
        "color": intent["color"],
        "keywords": intent["item_keywords"],
        "search_query": search_query,
    }
    if not res["results"] and not note_intent.get("budget_max"):
        res["message"] = f"ছবিটি '{detected_item}' হিসেবে শনাক্ত করা হয়েছে, তবে আমাদের স্টোরে এই মুহূর্তে এই রিলেটেড প্রোডাক্ট নেই।"
    return res


def recommend_products(products: list[dict], preferences: dict | None, interactions: list[dict], limit: int = 12) -> dict:
    preferences = preferences or {}
    interests = _json(preferences.get("interests_json") or preferences.get("interests"), [])
    categories = _json(preferences.get("preferred_categories_json") or preferences.get("categories"), [])
    colors = _json(preferences.get("preferred_colors_json") or preferences.get("colors"), [])
    features = _json(preferences.get("preferred_features_json") or preferences.get("features"), [])
    interaction_categories = Counter(
        str(i.get("category_name") or i.get("category_id") or "")
        for i in interactions
        if i.get("event_type") in ("view", "cart", "wishlist", "purchase")
    )
    interaction_titles = " ".join(str(i.get("title") or "") for i in interactions)
    preference_text = " ".join(
        list(map(str, interests if isinstance(interests, list) else [interests]))
        + list(map(str, features if isinstance(features, list) else [features]))
    )
    query = (preference_text + " " + interaction_titles).strip()
    if query:
        sims, _, ai_mode = _similarities(query, products)
    else:
        sims, ai_mode = [0.0] * len(products), "popularity"
    max_budget = preferences.get("budget_max")
    ranked = []

    for product, sim in zip(products, sims):
        text = _text(product).lower()
        category = str(product.get("category_name", ""))
        score = sim * 55.0
        reasons = []
        if sim > 0.22:
            reasons.append("Similar to products and interests you explored")
        if any(
            str(c).lower() in (category + " " + str(product.get("category_slug", ""))).lower()
            for c in (categories if isinstance(categories, list) else [categories])
        ):
            score += 20.0
            reasons.append(f"Fits your interest in {category}")
        if category and interaction_categories.get(category):
            score += min(18.0, interaction_categories[category] * 3.0)
            reasons.append("Based on your browsing and shopping activity")
        if colors and any(str(c).lower() in text for c in (colors if isinstance(colors, list) else [colors])):
            score += 7.0
            reasons.append("Matches your preferred colours")
        if max_budget:
            price = float(product.get("price") or 0)
            if price <= float(max_budget):
                score += 8.0
                reasons.append("Within your saved budget")
        rating = float(product.get("rating") or 0)
        score += min(5.0, rating)
        if rating >= 4:
            reasons.append("Well rated by customers")
        if int(product.get("stock") or 0) > 0:
            score += 3.0
        product_out = dict(product)
        product_out["match_score"] = round(max(0.0, min(100.0, score)), 1)
        product_out["reasons"] = reasons[:3] or ["Popular item in the marketplace"]
        ranked.append(product_out)

    ranked.sort(key=lambda p: p["match_score"], reverse=True)
    return {"recommendations": ranked[: max(1, min(limit, 30))], "method": f"{ai_mode}-preference-ranking"}


def compare_products(products: list[dict], priorities: dict | None = None) -> dict:
    priorities = priorities or {}
    if not products:
        return {"products": [], "winner": None, "explanation": "No products were supplied."}
    price_weight = float(priorities.get("price", 0.35))
    quality_weight = float(priorities.get("quality", 0.35))
    availability_weight = float(priorities.get("availability", 0.15))
    rating_weight = float(priorities.get("rating", 0.15))
    total_weight = max(0.001, price_weight + quality_weight + availability_weight + rating_weight)
    prices = [float(p.get("price") or 0) for p in products]
    min_price, max_price = min(prices), max(prices)
    scored = []
    for p in products:
        price = float(p.get("price") or 0)
        rating = float(p.get("rating") or 0)
        stock = int(p.get("stock") or 0)
        price_score = 100 if max_price == min_price else 100 * (max_price - price) / (max_price - min_price)
        quality_score = min(100, rating * 20)
        availability_score = 100 if stock > 10 else max(0, stock * 10)
        score = (
            price_score * price_weight
            + quality_score * quality_weight
            + availability_score * availability_weight
            + rating * 20 * rating_weight
        ) / total_weight
        reasons = []
        if price_score >= 75:
            reasons.append("Strong value compared with the other options")
        if rating >= 4:
            reasons.append("Customer rating is high")
        if stock > 10:
            reasons.append("Good stock availability")
        row = dict(p)
        row["comparison_score"] = round(score, 1)
        row["comparison_metrics"] = {
            "price_score": round(price_score, 1),
            "quality_score": round(quality_score, 1),
            "availability_score": round(availability_score, 1),
            "rating_score": round(rating * 20, 1),
        }
        row["reasons"] = reasons
        scored.append(row)
    scored.sort(key=lambda x: x["comparison_score"], reverse=True)
    return {
        "products": scored,
        "winner": scored[0],
        "explanation": "The ranking weights price, customer rating, product quality signals and available stock. Change the priority weights to reflect what matters most to you.",
    }


def summarise_reviews(reviews: list[dict]) -> dict:
    positive = negative = neutral = 0
    aspect_counts = {name: {"mentions": 0, "positive": 0, "negative": 0} for name in ASPECTS}
    positive_sentences, negative_sentences = [], []
    for review in reviews:
        body = str(review.get("body") or review.get("text") or "").strip()
        words = _tokens(body)
        pos = len(words & POSITIVE)
        neg = len(words & NEGATIVE)
        rating = int(review.get("rating") or 0)
        if rating >= 4 or pos > neg:
            positive += 1
            sentiment = "positive"
        elif rating <= 2 or neg > pos:
            negative += 1
            sentiment = "negative"
        else:
            neutral += 1
            sentiment = "neutral"
        for aspect, terms in ASPECTS.items():
            if any(term in body.lower() for term in terms):
                aspect_counts[aspect]["mentions"] += 1
                if sentiment == "positive":
                    aspect_counts[aspect]["positive"] += 1
                if sentiment == "negative":
                    aspect_counts[aspect]["negative"] += 1
        for sentence in re.split(r"(?<=[.!?])\s+", body):
            if len(sentence.split()) >= 4:
                (negative_sentences if sentiment == "negative" else positive_sentences).append(sentence)
    total = len(reviews)
    themes = sorted(
        [{"aspect": k, **v} for k, v in aspect_counts.items() if v["mentions"]],
        key=lambda x: x["mentions"],
        reverse=True,
    )
    positive_excerpt = positive_sentences[0] if positive_sentences else "Customers have not shared a clear positive theme yet."
    negative_excerpt = negative_sentences[0] if negative_sentences else "No repeated negative theme stands out in the available reviews."
    summary = (
        f"Across {total} review(s), {positive} are positive, {neutral} are neutral and {negative} are negative. "
        f"Customers commonly mention {themes[0]['aspect'] if themes else 'overall product experience'}. "
        f"Positive feedback: {positive_excerpt} Negative feedback: {negative_excerpt}"
    )
    return {
        "total": total,
        "positive": positive,
        "neutral": neutral,
        "negative": negative,
        "sentiment_ratio": round(positive / max(total, 1), 2),
        "themes": themes,
        "positive_highlight": positive_excerpt,
        "negative_highlight": negative_excerpt,
        "summary": summary,
        "method": "lexicon-and-rating-sentiment-with-aspect-extraction",
    }


def answer_support(message: str, shop: dict | None, knowledge: list[str] | None = None) -> dict:
    q = message.lower()
    shop = shop or {}
    shipping = str(shop.get("shipping_policy") or "")
    returns = str(shop.get("return_policy") or "")
    if any(term in q for term in ["shipping", "delivery", "deliver", "courier", "when will"]):
        if shipping:
            return {"answer": shipping, "handoff": False, "confidence": 0.91, "reason": "Answered from this shop's shipping policy."}
    if any(term in q for term in ["return", "refund", "exchange", "replace"]):
        if returns:
            return {"answer": returns, "handoff": False, "confidence": 0.91, "reason": "Answered from this shop's return policy."}
    if any(term in q for term in ["stock", "available", "in stock"]):
        return {"answer": "I can help check availability. Please share the exact product name or open its product page so I can check the current stock.", "handoff": False, "confidence": 0.72, "reason": "Asked for a product reference before confirming live stock."}
    if any(term in q for term in ["hello", "hi", "assalamu", "good morning", "help"]):
        return {"answer": f"Hello! Welcome to {shop.get('name') or 'ShopSense'}. I can help with product details, delivery and returns. What would you like to know?", "handoff": False, "confidence": 0.78, "reason": "Greeting and support intent recognised."}
    return {"answer": "I don't have enough verified shop information to answer that confidently. I've sent your question to the shop team so a person can help you.", "handoff": True, "confidence": 0.22, "reason": "No reliable matching answer was found in the shop's configured information."}