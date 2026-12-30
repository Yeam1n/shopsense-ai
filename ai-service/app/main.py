import json
import os
import urllib.request
from contextlib import asynccontextmanager
from typing import Any
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from .engine import (
    get_semantic_model,
    search_products,
    visual_search_products,
    recommend_products,
    compare_products,
    summarise_reviews,
    answer_support,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    get_semantic_model()
    yield


app = FastAPI(
    title="ShopSense AI Service",
    version="2.3.0",
    description="Multilingual LLM + Vision product search, personalised ranking, explainable comparison and RAG review Q&A service.",
    lifespan=lifespan,
)


class SearchRequest(BaseModel):
    query: str
    products: list[dict[str, Any]] = Field(default_factory=list)
    filters: dict[str, Any] = Field(default_factory=dict)


class VisualSearchRequest(BaseModel):
    imageDataUrl: str
    note: str = ""
    products: list[dict[str, Any]] = Field(default_factory=list)
    filters: dict[str, Any] = Field(default_factory=dict)


class RecommendationRequest(BaseModel):
    products: list[dict[str, Any]] = Field(default_factory=list)
    preferences: dict[str, Any] = Field(default_factory=dict)
    interactions: list[dict[str, Any]] = Field(default_factory=list)
    limit: int = 12


class CompareRequest(BaseModel):
    products: list[dict[str, Any]] = Field(default_factory=list)
    priorities: dict[str, Any] = Field(default_factory=dict)


class ReviewRequest(BaseModel):
    reviews: list[dict[str, Any]] = Field(default_factory=list)


class ReviewAskRequest(BaseModel):
    question: str
    product: dict[str, Any] = Field(default_factory=dict)
    reviews: list[dict[str, Any]] = Field(default_factory=list)


class SupportRequest(BaseModel):
    message: str
    shop: dict[str, Any] = Field(default_factory=dict)
    knowledge: list[str] = Field(default_factory=list)


def _enhance_comparison_with_groq(base_result: dict[str, Any], products: list[dict[str, Any]], user_prompt: str, preset: str) -> dict[str, Any]:
    api_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not api_key or len(products) < 2:
        return base_result

    compact_products = []
    for p in products:
        compact_products.append({
            "id": p.get("id"),
            "title": p.get("title"),
            "price_bdt": p.get("price"),
            "category": p.get("category_name") or p.get("category_slug"),
            "shop": p.get("shop_name"),
            "rating": p.get("rating", 0),
            "reviews": p.get("review_count", 0),
            "stock": p.get("stock", 0),
            "description": str(p.get("description") or "")[:240],
        })

    priority_text = user_prompt or preset or "Best overall value, quality, and rating"
    system_msg = (
        "You are an expert e-commerce shopping advisor. Compare the given products strictly based on the user's priority. "
        "Reply in Bangla if the user's priority is in Bangla or Banglish; otherwise reply in clear English. "
        "Return ONLY valid JSON with keys: "
        '{"winner_id": <int>, "explanation": "<2-3 concise sentences explaining why this product wins for the user>", '
        '"product_notes": {"<product_id>": {"pros": ["short pro 1", "short pro 2"], "cons": ["short con 1"]}}}'
    )
    user_msg = json.dumps({"user_priority": priority_text, "products": compact_products}, ensure_ascii=False)

    req_body = json.dumps({
        "model": os.getenv("GROQ_MODEL", "llama-3.1-8b-instant"),
        "temperature": 0.25,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_msg},
            {"role": "user", "content": user_msg},
        ],
    }).encode("utf-8")

    try:
        req = urllib.request.Request(
            "https://api.groq.com/openai/v1/chat/completions",
            data=req_body,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        content = raw["choices"][0]["message"]["content"]
        ai_data = json.loads(content)

        notes = ai_data.get("product_notes") or {}
        if isinstance(base_result.get("products"), list):
            for item in base_result["products"]:
                note = notes.get(str(item.get("id"))) or {}
                if isinstance(note.get("pros"), list) and note["pros"]:
                    item["pros"] = note["pros"][:3]
                if isinstance(note.get("cons"), list) and note["cons"]:
                    item["cons"] = note["cons"][:2]

        if ai_data.get("explanation"):
            base_result["explanation"] = str(ai_data["explanation"])

        ai_winner_id = ai_data.get("winner_id")
        if ai_winner_id is not None and isinstance(base_result.get("products"), list):
            matched = next((x for x in base_result["products"] if str(x.get("id")) == str(ai_winner_id)), None)
            if matched:
                base_result["winner"] = matched

        base_result["ai_powered"] = True
    except Exception:
        pass

    return base_result


def _answer_reviews_with_groq(question: str, product: dict[str, Any], reviews: list[dict[str, Any]]) -> dict[str, Any]:
    api_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY not configured")
    if not reviews:
        return {
            "answer": f"There are no customer reviews yet for {product.get('title', 'this product')}.",
            "verdict": None,
            "matchedReviews": 0,
            "highlights": [],
            "ai_powered": True,
        }

    indexed_reviews = []
    for idx, r in enumerate(reviews[:40], start=1):
        indexed_reviews.append({
            "index": idx,
            "rating": int(r.get("rating") or 0),
            "title": str(r.get("title") or "")[:100],
            "body": str(r.get("body") or "")[:280],
        })

    compact_product = {
        "title": product.get("title") or "this product",
        "price_bdt": product.get("price"),
        "category": product.get("category_name"),
        "description": str(product.get("description") or "")[:220],
    }

    system_msg = (
        "You are an honest, helpful e-commerce Review Analyzer & Buyer Assistant. "
        "Answer the customer's question strictly based on the provided customer reviews for this product. "
        "Never invent or fabricate reviews. If the reviews do not mention a specific detail the user asked about, say so clearly and share what the reviews do say overall. "
        "Language rule: If the user asks in Banglish (Bengali written in English letters, e.g., 'quality kemon?', 'bhalo naki kharap?'), reply in natural, friendly Banglish. "
        "If the user asks in English, reply in clear English. If in Bangla script, reply in Bangla. "
        "Return ONLY valid JSON with these exact keys: "
        '{"answer": "<2-4 clear sentences directly answering the question>", '
        '"verdict": "<exactly one of: Recommended | Mixed Feedback | Be Careful>", '
        '"matchedReviews": <int count of reviews relevant to the question>, '
        '"highlight_indices": [<1 to 3 integer index values from the provided reviews list that best support your answer>]}'
    )

    user_msg = json.dumps(
        {"question": question, "product": compact_product, "reviews": indexed_reviews},
        ensure_ascii=False,
    )

    req_body = json.dumps({
        "model": os.getenv("GROQ_MODEL", "llama-3.1-8b-instant"),
        "temperature": 0.25,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_msg},
            {"role": "user", "content": user_msg},
        ],
    }).encode("utf-8")

    try:
        req = urllib.request.Request(
            "https://api.groq.com/openai/v1/chat/completions",
            data=req_body,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=14) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        ai_data = json.loads(raw["choices"][0]["message"]["content"])
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Groq review analysis failed: {exc}")

    answer_text = str(ai_data.get("answer") or "").strip()
    if not answer_text:
        raise HTTPException(status_code=503, detail="Empty response from Groq")

    verdict = str(ai_data.get("verdict") or "Mixed Feedback").strip()
    if verdict not in {"Recommended", "Mixed Feedback", "Be Careful"}:
        verdict = "Mixed Feedback"

    raw_indices = ai_data.get("highlight_indices") or []
    highlights = []
    seen = set()
    for idx in raw_indices:
        try:
            pos = int(idx) - 1
        except (TypeError, ValueError):
            continue
        if 0 <= pos < len(reviews) and pos not in seen:
            seen.add(pos)
            r = reviews[pos]
            highlights.append({
                "rating": int(r.get("rating") or 0),
                "title": str(r.get("title") or ""),
                "body": str(r.get("body") or r.get("title") or "")[:180],
            })
        if len(highlights) >= 3:
            break

    try:
        matched_count = max(0, min(len(reviews), int(ai_data.get("matchedReviews", len(highlights)))))
    except (TypeError, ValueError):
        matched_count = len(highlights)

    return {
        "answer": answer_text,
        "verdict": verdict,
        "matchedReviews": matched_count,
        "highlights": highlights,
        "ai_powered": True,
    }


@app.get("/health")
def health():
    semantic_ready = get_semantic_model() is not None
    return {
        "status": "ok",
        "service": "ShopSense AI",
        "search_mode": "groq-llm+vision+semantic" if semantic_ready else "groq-llm+vision+tfidf",
        "models": [
            "llama-3.1-8b-instant (intent, compare & review Q&A)",
            "meta-llama/llama-4-scout-17b-16e-instruct (vision)",
            "paraphrase-multilingual-MiniLM-L12-v2" if semantic_ready else "TF-IDF fallback",
        ],
    }


@app.post("/search")
def search(payload: SearchRequest):
    return search_products(payload.query, payload.products, payload.filters)


@app.post("/visual-search")
def visual_search(payload: VisualSearchRequest):
    return visual_search_products(payload.imageDataUrl, payload.products, payload.note, payload.filters)


@app.post("/recommendations")
def recommendations(payload: RecommendationRequest):
    return recommend_products(payload.products, payload.preferences, payload.interactions, payload.limit)


@app.post("/compare")
def compare(payload: CompareRequest):
    from .purpose_compare import smart_compare
    return smart_compare(payload.products, payload.priorities)


@app.post("/reviews/summarize")
def reviews(payload: ReviewRequest):
    return summarise_reviews(payload.reviews)


@app.post("/reviews/ask")
def ask_reviews(payload: ReviewAskRequest):
    return _answer_reviews_with_groq(payload.question, payload.product, payload.reviews)


@app.post("/support/answer")
def support(payload: SupportRequest):
    return answer_support(payload.message, payload.shop, payload.knowledge)