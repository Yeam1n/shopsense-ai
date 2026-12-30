import { Router } from 'express';
import { getDb } from '../db.js';
import { authRequired, optionalAuth } from '../middleware/auth.js';
import { askAI } from '../services/aiClient.js';

const router = Router();

const parseJson = value => {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return {}; }
};

function extractBudgetMax(text) {
  const normalized = String(text || '')
    .replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d))
    .toLowerCase();
  const match = normalized.match(/(?:under|below|less than|within|budget(?: of)?|max(?:imum)?|এর মধ্যে|এর নিচে|ভিতরে)?\s*(?:৳|tk\s*|bdt\s*)?(\d+(?:\.\d+)?)\s*(k|হাজার)?/i);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  return match[2] ? Math.round(num * 1000) : Math.round(num);
}

function localReviewSummary(reviews) {
  const total = reviews.length;
  if (!total) {
    return {
      total: 0,
      positive: 0,
      neutral: 0,
      negative: 0,
      positive_pct: 0,
      themes: [],
      summary: 'No customer reviews yet for this product.'
    };
  }
  let positive = 0;
  let negative = 0;
  let neutral = 0;
  const posWords = ['good', 'great', 'excellent', 'love', 'beautiful', 'comfortable', 'quality', 'fast', 'perfect', 'amazing', 'nice', 'worth', 'best', 'bhalo', 'valo', 'darun', 'osthir', 'sundor'];
  const negWords = ['bad', 'poor', 'broken', 'slow', 'late', 'cheap', 'damaged', 'wrong', 'disappointed', 'uncomfortable', 'waste', 'small', 'tight', 'fake', 'kharap', 'baje', 'faltu', 'noshto', 'problem', 'issue'];

  for (const r of reviews) {
    const txt = `${r.title || ''} ${r.body || ''}`.toLowerCase();
    const rating = Number(r.rating || 0);
    const pHits = posWords.filter(w => txt.includes(w)).length;
    const nHits = negWords.filter(w => txt.includes(w)).length;
    if (rating >= 4 || pHits > nHits) positive += 1;
    else if (rating <= 2 || nHits > pHits) negative += 1;
    else neutral += 1;
  }

  const positivePct = Math.round((positive / total) * 100);
  const verdict = positivePct >= 75
    ? 'Overall customer sentiment is strongly positive—most buyers recommend it.'
    : positivePct >= 50
      ? 'Overall feedback is mixed-to-positive; check specific comments before ordering.'
      : 'Several buyers reported issues—review the negative feedback carefully before purchasing.';

  return {
    total,
    positive,
    neutral,
    negative,
    positive_pct: positivePct,
    themes: [],
    summary: `Out of ${total} review(s), ${positive} are positive (${positivePct}%), ${neutral} neutral, and ${negative} negative. ${verdict}`
  };
}

const BANGLISH_MAP = {
  bhalo: 'good', valo: 'good', bhaloi: 'good', valoi: 'good',
  darun: 'great', osthir: 'great', josh: 'great', sundor: 'beautiful',
  kharap: 'bad', khrp: 'bad', baje: 'bad', faltu: 'bad', bekar: 'bad',
  noshto: 'broken', nosto: 'broken', vua: 'fake', bhua: 'fake',
  somossa: 'problem', shomossa: 'problem', jhamela: 'issue',
  kemon: 'verdict', kmn: 'verdict', kirokom: 'verdict',
  kinbo: 'worth buy', nibo: 'worth buy', kena: 'buy', uchit: 'worth',
  dam: 'price', daam: 'price', taka: 'price', tk: 'price', sosta: 'cheap', dami: 'expensive',
  deri: 'late delivery', taratari: 'fast delivery', pathay: 'delivery',
  kapor: 'fabric quality', man: 'quality', tekshoi: 'durable',
  choto: 'small size', boro: 'large size', maper: 'size fit', aram: 'comfortable',
  rong: 'color', dekhte: 'look', chobi: 'photo',
  gorom: 'heating'
};

const ASPECT_GROUPS = [
  {
    name: 'delivery & packaging',
    triggers: ['delivery', 'shipping', 'courier', 'late', 'fast', 'time', 'packaging', 'pack', 'box', 'arrive', 'deri', 'taratari', 'pathay'],
    reviewWords: ['delivery', 'deliver', 'shipping', 'courier', 'late', 'slow', 'fast', 'quick', 'time', 'days', 'packaging', 'packed', 'box', 'damaged', 'arrived', 'deri', 'taratari']
  },
  {
    name: 'quality & material',
    triggers: ['quality', 'material', 'fabric', 'build', 'durable', 'original', 'authentic', 'stitching', 'finish', 'kapor', 'man', 'tekshoi', 'strong'],
    reviewWords: ['quality', 'material', 'fabric', 'cotton', 'leather', 'build', 'solid', 'durable', 'original', 'authentic', 'fake', 'cheap', 'flimsy', 'stitch', 'finish', 'kapor', 'bhalo', 'kharap']
  },
  {
    name: 'size & fit',
    triggers: ['size', 'fit', 'fitting', 'tight', 'loose', 'small', 'large', 'big', 'comfort', 'comfortable', 'choto', 'boro', 'maper', 'aram'],
    reviewWords: ['size', 'fit', 'fitting', 'tight', 'loose', 'small', 'large', 'big', 'short', 'long', 'comfort', 'comfortable', 'uncomfortable', 'true to size', 'choto', 'boro']
  },
  {
    name: 'price & value',
    triggers: ['price', 'value', 'worth', 'money', 'budget', 'expensive', 'cheap', 'affordable', 'cost', 'dam', 'daam', 'taka', 'tk', 'sosta', 'dami'],
    reviewWords: ['price', 'value', 'worth', 'money', 'budget', 'expensive', 'cheap', 'affordable', 'deal', 'cost', 'overpriced', 'dam', 'taka']
  },
  {
    name: 'design & color',
    triggers: ['color', 'colour', 'design', 'look', 'looks', 'style', 'photo', 'picture', 'same', 'rong', 'dekhte', 'chobi'],
    reviewWords: ['color', 'colour', 'design', 'look', 'looks', 'style', 'beautiful', 'nice', 'photo', 'picture', 'same', 'different', 'rong']
  },
  {
    name: 'performance & specs',
    triggers: ['battery', 'charge', 'backup', 'camera', 'display', 'screen', 'sound', 'audio', 'gaming', 'fps', 'heat', 'heating', 'lag', 'performance', 'speed', 'mic', 'bluetooth', 'gorom'],
    reviewWords: ['battery', 'charge', 'charging', 'backup', 'camera', 'photo', 'display', 'screen', 'oled', 'hz', 'sound', 'audio', 'bass', 'gaming', 'fps', 'heat', 'heating', 'hot', 'lag', 'smooth', 'performance', 'speed', 'mic', 'bluetooth']
  }
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'about', 'what', 'how', 'are', 'there', 'this', 'that', 'is', 'it', 'to', 'of', 'in', 'on', 'me', 'my',
  'should', 'can', 'will', 'would', 'does', 'do', 'any', 'tell', 'give', 'please', 'pls', 'bro', 'vai', 'bhai',
  'ki', 'ke', 'kono', 'naki', 'na', 'eta', 'oita', 'amar', 'amader', 'jonno', 'ta', 'te', 'er', 'ar', 'r', 'hocche', 'ase', 'ache', 'hobe', 'kore', 'disilo', 'review', 'reviews', 'comment', 'comments', 'product', 'item'
]);

function answerReviewQuestion(question, reviews, product = {}) {
  const productTitle = product?.title || 'this product';
  const rawQ = String(question || '').trim();
  const lowerQ = rawQ.toLowerCase();

  if (!reviews.length) {
    return {
      answer: `There are no customer reviews yet for ${productTitle}, so I cannot analyze real buyer feedback yet. Once customers post reviews, ask me anything in English or Banglish!`,
      verdict: null,
      matchedReviews: 0,
      highlights: []
    };
  }

  const rawTokens = lowerQ.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const banglishMarkers = ['kemon', 'kmn', 'bhalo', 'valo', 'kharap', 'baje', 'naki', 'kinbo', 'nibo', 'dam', 'daam', 'taka', 'somossa', 'kapor', 'rong', 'choto', 'boro', 'deri', 'taratari', 'amar', 'jonno', 'eta', 'oita', 'kirokom', 'uchit'];
  const isBanglish = rawTokens.some(t => banglishMarkers.includes(t));

  const expandedTokens = new Set(rawTokens);
  for (const token of rawTokens) {
    if (BANGLISH_MAP[token]) {
      for (const mapped of BANGLISH_MAP[token].split(' ')) expandedTokens.add(mapped);
    }
  }
  const expandedText = [...expandedTokens].join(' ');

  const total = reviews.length;
  const avgNum = reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / total;
  const avg = avgNum.toFixed(1);
  const posReviews = reviews.filter(r => Number(r.rating || 0) >= 4);
  const negReviews = reviews.filter(r => Number(r.rating || 0) <= 2);
  const neuReviews = reviews.filter(r => Number(r.rating || 0) === 3);
  const posPct = Math.round((posReviews.length / total) * 100);

  const verdictLabel = avgNum >= 4.0 && posPct >= 70
    ? 'Recommended'
    : avgNum >= 3.2
      ? 'Mixed Feedback'
      : 'Be Careful';

  const toHighlight = r => ({
    rating: Number(r.rating || 0),
    title: r.title || '',
    body: String(r.body || r.title || '').slice(0, 180)
  });

  const asksNegative = ['bad', 'negative', 'complaint', 'complaints', 'problem', 'problems', 'issue', 'issues', 'worst', 'con', 'cons', 'flaw', 'defect', 'broken', 'fake', 'dislike', 'খারাপ'].some(w => expandedText.includes(w));
  const asksPositive = ['good', 'positive', 'love', 'best', 'pro', 'pros', 'like', 'great', 'praise', 'ভালো'].some(w => expandedText.includes(w));
  const asksVerdict = ['verdict', 'worth', 'buy', 'recommend', 'should', 'overall', 'summary'].some(w => expandedText.includes(w)) || (asksPositive && asksNegative);

  // 1. Check specific aspects (delivery, quality, size/fit, price/value, design, tech specs)
  const matchedAspects = ASPECT_GROUPS.filter(g => g.triggers.some(t => expandedTokens.has(t) || lowerQ.includes(t)));
  const customKeywords = rawTokens.filter(w => w.length > 2 && !STOP_WORDS.has(w) && !['good', 'bad', 'positive', 'negative', 'best', 'worst', 'love', 'like', 'issue', 'problem', 'worth', 'buy', 'recommend', 'verdict', 'overall'].includes(w));

  if (matchedAspects.length > 0 || (customKeywords.length > 0 && !asksVerdict && !asksNegative && !asksPositive)) {
    const searchTerms = new Set(customKeywords);
    for (const aspect of matchedAspects) {
      for (const w of aspect.reviewWords) searchTerms.add(w);
    }

    const scored = reviews
      .map(r => {
        const hay = `${r.title || ''} ${r.body || ''}`.toLowerCase();
        let hits = 0;
        for (const term of searchTerms) {
          if (hay.includes(term)) hits += 1;
        }
        return { review: r, hits };
      })
      .filter(x => x.hits > 0)
      .sort((a, b) => b.hits - a.hits || Number(b.review.rating) - Number(a.review.rating));

    const topicLabel = matchedAspects.length
      ? matchedAspects.map(a => a.name).join(' & ')
      : customKeywords.slice(0, 3).join(', ');

    if (scored.length > 0) {
      const matchedList = scored.map(x => x.review);
      const mPos = matchedList.filter(r => Number(r.rating) >= 4).length;
      const mNeg = matchedList.filter(r => Number(r.rating) <= 2).length;
      const mAvg = (matchedList.reduce((s, r) => s + Number(r.rating || 0), 0) / matchedList.length).toFixed(1);

      const toneNote = mPos > mNeg
        ? (isBanglish ? 'beshirbhag buyer ei bishoye positive feedback diyechen.' : 'most buyers shared positive feedback on this.')
        : mNeg > mPos
          ? (isBanglish ? 'koyekjon buyer ei bishoye complain korechen, tai kenar agey bhalo kore dekhe nin.' : 'several buyers raised concerns about this, so check carefully before buying.')
          : (isBanglish ? 'ei bishoye buyer-der opinion mixed.' : 'buyer opinions are mixed on this topic.');

      const answer = isBanglish
        ? `${productTitle}-er ${total} ta review-er moddhe ${matchedList.length} ta review-te "${topicLabel}" niye kotha bola hoyeche (avg ${mAvg}/5, ${mPos} positive, ${mNeg} negative). Overall, ${toneNote}`
        : `Out of ${total} review(s) for ${productTitle}, ${matchedList.length} specifically mention ${topicLabel} (avg ${mAvg}/5 — ${mPos} positive, ${mNeg} negative). Overall, ${toneNote}`;

      return {
        answer,
        verdict: verdictLabel,
        matchedReviews: matchedList.length,
        highlights: matchedList.slice(0, 3).map(toHighlight)
      };
    }

    const noTopicAnswer = isBanglish
      ? `Ekhon porjonto ${total} ta review-er konotatei "${topicLabel}" niye alada kore kichu lekha hoyni. Tobe overall rating ${avg}/5 (${posReviews.length} positive, ${negReviews.length} negative).`
      : `None of the ${total} existing review(s) specifically mention "${topicLabel}" yet. However, the product holds an overall rating of ${avg}/5 (${posReviews.length} positive, ${negReviews.length} negative).`;

    return {
      answer: noTopicAnswer,
      verdict: verdictLabel,
      matchedReviews: 0,
      highlights: reviews.slice(0, 2).map(toHighlight)
    };
  }

  // 2. Negative / complaints intent (when not asking overall verdict)
  if (asksNegative && !asksVerdict) {
    if (!negReviews.length) {
      return {
        answer: isBanglish
          ? `Good news! ${productTitle}-er ${total} ta review-er moddhe kono 1–2★ negative/kharap review nei (avg rating ${avg}/5).`
          : `Good news! Out of ${total} review(s) for ${productTitle}, there are no low-star (1–2★) negative complaints recorded (avg rating ${avg}/5).`,
        verdict: verdictLabel,
        matchedReviews: 0,
        highlights: posReviews.slice(0, 2).map(toHighlight)
      };
    }
    return {
      answer: isBanglish
        ? `${total} ta review-er moddhe ${negReviews.length} ta negative review (1–2★) pawa geche. Niche buyer-der mul complain-gulo deya holo:`
        : `There are ${negReviews.length} negative review(s) (1–2★) out of ${total}. Here are the main issues buyers reported:`,
      verdict: verdictLabel,
      matchedReviews: negReviews.length,
      highlights: negReviews.slice(0, 3).map(toHighlight)
    };
  }

  // 3. Positive / praise intent (when not asking overall verdict)
  if (asksPositive && !asksVerdict) {
    if (!posReviews.length) {
      return {
        answer: isBanglish
          ? `${productTitle}-er ekhono kono 4–5★ positive review nei.`
          : `There are currently no 4–5★ positive reviews yet for ${productTitle}.`,
        verdict: verdictLabel,
        matchedReviews: 0,
        highlights: reviews.slice(0, 2).map(toHighlight)
      };
    }
    return {
      answer: isBanglish
        ? `${total} ta review-er moddhe ${posReviews.length} ta (${posPct}%) positive (4–5★)! Buyer-ra ja beshi pochondo korechen:`
        : `${posReviews.length} out of ${total} review(s) (${posPct}%) are positive (4–5★). Here is what buyers loved most:`,
      verdict: verdictLabel,
      matchedReviews: posReviews.length,
      highlights: posReviews.slice(0, 3).map(toHighlight)
    };
  }

  // 4. Overall Verdict / Worth Buying / "bhalo naki kharap?" / general question
  const verdictLine = verdictLabel === 'Recommended'
    ? (isBanglish ? 'Review onujayi eta nishchinte kinte paren—beshirbhag customer khub satisfied.' : 'Based on buyer feedback, this is a solid pick—most customers are very satisfied.')
    : verdictLabel === 'Mixed Feedback'
      ? (isBanglish ? 'Review-gulo mixed—bhalo ebong kharap duita dik-i ache, tai niche comment-gulo dekhe decision nin.' : 'Feedback is mixed with both praise and minor concerns—check the highlights below before deciding.')
      : (isBanglish ? 'Besh koyekjon buyer complain korechen—kenar agey negative review-gulo bhalo kore pore nin.' : 'Several buyers reported problems—review the complaints carefully before purchasing.');

  const featured = [
    ...(posReviews.slice(0, 2)),
    ...(negReviews.slice(0, 1))
  ];
  const fallbackHighlights = (featured.length ? featured : reviews.slice(0, 3)).map(toHighlight);

  return {
    answer: isBanglish
      ? `${productTitle}-er ${total} ta review-er average rating ${avg}/5 (${posReviews.length} positive, ${neuReviews.length} neutral, ${negReviews.length} negative). ${verdictLine}`
      : `${productTitle} has an average rating of ${avg}/5 across ${total} review(s) (${posReviews.length} positive, ${neuReviews.length} neutral, ${negReviews.length} negative). ${verdictLine}`,
    verdict: verdictLabel,
    matchedReviews: total,
    highlights: fallbackHighlights
  };
}

async function allActiveProducts(visual = false) {
  const [rows] = await getDb().query(`SELECT p.id,p.shop_id,p.category_id,p.title,p.description,p.price,p.currency,p.stock,p.image_url,p.attributes_json,p.tags_json,${visual ? "p.images_json," : ""}
    c.name AS category_name,c.slug AS category_slug,s.name AS shop_name,s.slug AS shop_slug,COALESCE(rv.rating,0) AS rating,COALESCE(rv.review_count,0) AS review_count
    FROM products p JOIN shops s ON s.id=p.shop_id LEFT JOIN categories c ON c.id=p.category_id
    LEFT JOIN (SELECT product_id,AVG(rating) AS rating,COUNT(*) AS review_count FROM reviews GROUP BY product_id) rv ON rv.product_id=p.id
    WHERE p.status='active' AND s.status='active' ${visual ? 'ORDER BY p.id LIMIT 500' : 'LIMIT 250'}`);
  return rows.map(p => ({ ...p, attributes: parseJson(p.attributes_json), tags: parseJson(p.tags_json) }));
}

router.post('/search', optionalAuth, async (req, res, next) => {
  try {
    const query = String(req.body.query || '').trim();
    if (!query) return res.status(400).json({ message: 'Write what you are looking for.' });
    const products = await allActiveProducts();
    if (req.user) await getDb().query("INSERT INTO user_interactions (user_id,event_type,metadata_json) VALUES (?, 'search', ?)", [req.user.id, JSON.stringify({ query })]);
    try {
      const result = await askAI('/search', { query, products, filters: req.body.filters || {} });
      res.json(result);
    } catch {
      // A failed AI request is not a successful search or a no-match result.
      // Keep unrelated budget-only products out of natural-language search.
      return res.status(503).json({
        message: 'AI search is temporarily unavailable. Please try again.',
        results: [], ai_mode: 'search_unavailable'
      });
    }
  } catch (error) { next(error); }
});

router.post('/visual-search', optionalAuth, async (req, res, next) => {
  try {
    const imageDataUrl = String(req.body.imageDataUrl || '').trim();
    const note = String(req.body.note || '').trim();
    if (!imageDataUrl.startsWith('data:image/')) {
      return res.status(400).json({ message: 'Please upload a valid image file.' });
    }
    const products = await allActiveProducts(true);
    if (req.user) {
      await getDb().query(
        "INSERT INTO user_interactions (user_id,event_type,metadata_json) VALUES (?, 'search', ?)",
        [req.user.id, JSON.stringify({ type: 'visual_search', note })]
      ).catch(() => {});
    }
    const result = await askAI('/visual-search', {
      imageDataUrl,
      note,
      products,
      filters: req.body.filters || {}
    });
    res.json(result);
  } catch (error) {
    res.status(503).json({
      message: 'AI Visual Search service is currently unavailable. Check ai-service (port 8001) and try again.',
      results: []
    });
  }
});

router.get('/recommendations', authRequired, async (req, res, next) => {
  try {
    const db = getDb();
    const products = await allActiveProducts();
    const [[preferences]] = await db.query('SELECT * FROM user_preferences WHERE user_id=?', [req.user.id]);
    const [interactions] = await db.query(`SELECT ui.event_type,ui.product_id,p.category_id,p.title,p.price,c.name AS category_name FROM user_interactions ui
      LEFT JOIN products p ON p.id=ui.product_id LEFT JOIN categories c ON c.id=p.category_id WHERE ui.user_id=? ORDER BY ui.created_at DESC LIMIT 100`, [req.user.id]);
    try {
      const result = await askAI('/recommendations', { products, preferences: preferences || {}, interactions, limit: 12 });
      res.json(result);
    } catch {
      res.json({ recommendations: products.slice(0, 12).map(p => ({ ...p, match_score: 50, reasons: ['Popular in the catalogue'] })), ai_mode: 'fallback' });
    }
  } catch (error) { next(error); }
});

router.get('/preferences', authRequired, async (req, res, next) => {
  try { const [rows] = await getDb().query('SELECT * FROM user_preferences WHERE user_id=?', [req.user.id]); res.json(rows[0] || {}); } catch (error) { next(error); }
});

router.put('/preferences', authRequired, async (req, res, next) => {
  try {
    const p = req.body || {};
    const db = getDb();
    await db.query(`INSERT INTO user_preferences (user_id,interests_json,preferred_categories_json,preferred_colors_json,preferred_features_json,purpose,budget_min,budget_max)
      VALUES (?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE interests_json=VALUES(interests_json),preferred_categories_json=VALUES(preferred_categories_json),preferred_colors_json=VALUES(preferred_colors_json),preferred_features_json=VALUES(preferred_features_json),purpose=VALUES(purpose),budget_min=VALUES(budget_min),budget_max=VALUES(budget_max)`,
      [req.user.id, JSON.stringify(p.interests || []), JSON.stringify(p.categories || []), JSON.stringify(p.colors || []), JSON.stringify(p.features || []), p.purpose || null, p.budgetMin || null, p.budgetMax || null]);
    res.json({ message: 'Shopping preferences saved.' });
  } catch (error) { next(error); }
});

router.post('/compare', async (req, res, next) => {
  try {
    const ids = [...new Set((Array.isArray(req.body.productIds) ? req.body.productIds : [])
      .map(Number).filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, 4);
    if (ids.length < 2) return res.status(400).json({ message: 'Choose at least two products to compare.' });
    const [rows] = await getDb().query(`
      SELECT p.id,p.shop_id,p.category_id,p.title,p.description,p.price,p.currency,p.stock,p.image_url,p.attributes_json,p.tags_json,
      c.name AS category_name,c.slug AS category_slug,s.name AS shop_name,s.slug AS shop_slug,
      COALESCE(rv.rating,0) AS rating,COALESCE(rv.review_count,0) AS review_count
      FROM products p JOIN shops s ON s.id=p.shop_id LEFT JOIN categories c ON c.id=p.category_id
      LEFT JOIN (SELECT product_id,AVG(rating) AS rating,COUNT(*) AS review_count FROM reviews GROUP BY product_id) rv ON rv.product_id=p.id
      WHERE p.status='active' AND s.status='active' AND p.id IN (${ids.map(() => '?').join(',')})
    `, ids);
    const selected = rows.map(p => ({ ...p, attributes: parseJson(p.attributes_json), tags: parseJson(p.tags_json) }));
    if (selected.length !== ids.length) return res.status(404).json({ message: 'One or more selected products are no longer available.' });
    const raw = req.body.priorities;
    const priorities = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    try {
      res.json(await askAI('/compare', { products: selected, priorities }));
    } catch (error) {
      console.warn('[ShopSense AI] Compare service unavailable:', error.message);
      res.json({ products: selected, winner: null, purpose: String(priorities.userPrompt || '').slice(0, 500),
        explanation: 'AI comparison is temporarily unavailable. Product details are shown below; no winner has been selected.',
        comparison_status: 'unavailable', ai_mode: 'unavailable' });
    }
  } catch (error) { next(error); }
});

router.get('/reviews/:productId/summary', async (req, res, next) => {
  try {
    const [reviews] = await getDb().query('SELECT rating,title,body FROM reviews WHERE product_id=? ORDER BY created_at DESC LIMIT 100', [req.params.productId]);
    if (!reviews.length) return res.json(localReviewSummary([]));
    try {
      const aiRes = await askAI('/reviews/summarize', { reviews });
      const total = Number(aiRes.total || reviews.length);
      const pos = Number(aiRes.positive || 0);
      res.json({ ...aiRes, total, positive_pct: total ? Math.round((pos / total) * 100) : 0 });
    } catch {
      res.json(localReviewSummary(reviews));
    }
  } catch (error) { next(error); }
});

router.post('/reviews/:productId/ask', async (req, res, next) => {
  try {
    const question = String(req.body.question || '').trim();
    if (!question) return res.status(400).json({ message: 'Please ask a question about the reviews.' });
    const db = getDb();
    const [[prod]] = await db.query(
      `SELECT p.title, p.price, p.description, p.attributes_json, c.name AS category_name
       FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id=?`,
      [req.params.productId]
    );
    const [reviews] = await db.query(
      'SELECT rating, title, body, sentiment, created_at FROM reviews WHERE product_id=? ORDER BY created_at DESC LIMIT 100',
      [req.params.productId]
    );

    if (reviews.length) {
      try {
        const aiRes = await askAI('/reviews/ask', {
          question,
          product: prod ? { ...prod, attributes: parseJson(prod.attributes_json) } : { title: 'this product' },
          reviews
        });
        if (aiRes?.answer) return res.json(aiRes);
      } catch {
        // Fallback to smart local English + Banglish review analyzer
      }
    }

    res.json(answerReviewQuestion(question, reviews, prod || { title: 'this product' }));
  } catch (error) { next(error); }
});

export default router;