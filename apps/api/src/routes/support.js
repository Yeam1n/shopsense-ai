import { Router } from 'express';
import { getDb } from '../db.js';
import { authRequired, allowRoles } from '../middleware/auth.js';
import { askAI } from '../services/aiClient.js';

const router = Router();

const PLATFORM_FAQS = [
  {
    id: 'plat-1',
    question: 'How does SQUAD DEAL work?',
    answer: 'Team up with friends on any shop to unlock automatic discounts on every product in that store: 2+ friends = 8% OFF, 3+ friends = 12% OFF, and 5+ friends = 20% OFF. No coupon code needed—it applies automatically at Cart & Checkout.',
    keywords: ['squad', 'group', 'discount', 'friend', 'team', 'স্কোয়াড', 'ডিসকাউন্ট']
  },
  {
    id: 'plat-2',
    question: 'How do I track my order?',
    answer: 'Go to "My account" → "Orders" from the top bar. You can see live status updates (Placed, Processing, Shipped, Delivered) for every item.',
    keywords: ['track', 'order', 'status', 'অর্ডার', 'ট্র্যাক']
  },
  {
    id: 'plat-3',
    question: 'What payment methods are accepted?',
    answer: 'We support Cash on Delivery (COD) as well as Bangladeshi Mobile Banking (bKash, Nagad, Rocket) and Bank Cards (Islami Bank, SCB, City Bank) in demo mode.',
    keywords: ['payment', 'bkash', 'nagad', 'rocket', 'cod', 'cash', 'card', 'পেমেন্ট', 'বিকাশ', 'নগদ']
  },
  {
    id: 'plat-4',
    question: 'How do I chat with a specific shop seller?',
    answer: 'Visit any store page (e.g., TechZone BD, NB NEW BALANCE) or open a product page, then click the chat button at the bottom-right. Your chat will connect directly to that shop.',
    keywords: ['seller', 'shop', 'owner', 'contact', 'সেলার', 'শপ', 'কথা']
  },
  {
    id: 'plat-5',
    question: 'What is the return & refund policy?',
    answer: 'Unused products in original packaging can generally be returned within 7 days. Exact return terms depend on each shop—open the shop’s chat for store-specific return help.',
    keywords: ['return', 'refund', 'exchange', 'রিটার্ন', 'রিফান্ড']
  },
  {
    id: 'plat-6',
    question: 'How do Voice & Photo AI Search work?',
    answer: 'Click "Ask ShopSense AI" in the top bar. You can type or speak in Bangla/English with your budget, or upload any product photo to find matching items across all stores.',
    keywords: ['voice', 'photo', 'image', 'ai', 'search', 'ভয়েস', 'ছবি', 'সার্চ']
  }
];

function buildDefaultShopFaqs(shop) {
  const name = shop?.name || 'this shop';
  const shipping = shop?.shipping_policy || 'Standard delivery takes 2–3 business days inside Dhaka and 3–5 business days outside Dhaka. Exact shipping fees are shown at checkout.';
  const returns = shop?.return_policy || 'Unused items with original packaging and tags can be returned or exchanged within 7 days of delivery.';

  return [
    {
      id: 'def-ship',
      question: 'Delivery time & shipping charge?',
      answer: shipping,
      keywords: ['delivery', 'shipping', 'ship', 'courier', 'charge', 'time', 'ডেলিভারি', 'শিপিং', 'কত দিন', 'চার্জ']
    },
    {
      id: 'def-cod',
      question: 'Is Cash on Delivery available?',
      answer: `Yes! ${name} supports Cash on Delivery (COD) nationwide as well as online payment (bKash, Nagad, Rocket, and Bank Cards) at checkout.`,
      keywords: ['cod', 'cash on delivery', 'cash', 'ক্যাশ অন ডেলিভারি', 'হাতে পেয়ে']
    },
    {
      id: 'def-return',
      question: 'Return & exchange policy?',
      answer: returns,
      keywords: ['return', 'refund', 'exchange', 'replace', 'রিটার্ন', 'এক্সচেঞ্জ', 'বদলানো']
    },
    {
      id: 'def-authentic',
      question: 'Are products 100% authentic?',
      answer: `${name} is a verified official store on Luminae. All listed products are quality-checked before dispatch. For brand warranty details on a specific item, ask here or tap "Talk to Seller".`,
      keywords: ['original', 'authentic', 'fake', 'genuine', 'warranty', 'অরিজিনাল', 'আসল', 'ওয়ারেন্টি']
    },
    {
      id: 'def-squad',
      question: 'Can I get a SQUAD DEAL discount here?',
      answer: `Yes! Click "Start Squad Deal" on ${name}'s store banner and invite friends: 2+ = 8% OFF, 3+ = 12% OFF, 5+ = 20% OFF on every product in ${name}.`,
      keywords: ['squad', 'coupon', 'promo', 'offer', 'স্কোয়াড', 'অফার', 'কুপন']
    },
    {
      id: 'def-stock',
      question: 'Is this product currently in stock?',
      answer: 'Live stock count is shown on every product page right above the Quantity selector. If you need a bulk quantity or restock date, tap "Talk to Seller" below.',
      keywords: ['stock', 'available', 'স্টক', 'আছে নাকি', 'পাওয়া যাবে']
    }
  ];
}

let supportSchemaPromise = null;

async function ensureSupportSchema(db = getDb()) {
  if (!supportSchemaPromise) {
    supportSchemaPromise = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS shop_faqs (
          id INT AUTO_INCREMENT PRIMARY KEY,
          shop_id INT NOT NULL,
          question VARCHAR(255) NOT NULL,
          answer TEXT NOT NULL,
          keywords VARCHAR(255) NULL,
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_shop_faqs_shop (shop_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);

      const cols = [
        ['support_conversations', 'bot_paused', 'TINYINT(1) NOT NULL DEFAULT 0'],
        ['support_conversations', 'product_id', 'INT NULL'],
        ['support_conversations', 'product_title', 'VARCHAR(255) NULL']
      ];
      for (const [table, col, def] of cols) {
        const [found] = await db.query(
          'SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',
          [table, col]
        );
        if (!found.length) {
          await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def}`);
        }
      }
    })().catch(err => {
      supportSchemaPromise = null;
      throw err;
    });
  }
  return supportSchemaPromise;
}

function matchFaq(text, faqs) {
  const clean = String(text || '').trim().toLowerCase();
  if (!clean) return null;

  // 1) Exact or near-exact question match (when user clicks an FAQ chip)
  for (const faq of faqs) {
    const q = String(faq.question || '').trim().toLowerCase();
    if (q && (clean === q || clean.includes(q) || (clean.length > 8 && q.includes(clean)))) {
      return faq;
    }
  }

  // 2) Keyword match
  let best = null;
  let bestScore = 0;
  for (const faq of faqs) {
    const kwList = Array.isArray(faq.keywords)
      ? faq.keywords
      : String(faq.keywords || '')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
    let score = 0;
    for (const kw of kwList) {
      if (kw && clean.includes(kw.toLowerCase())) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = faq;
    }
  }
  return bestScore >= 1 ? best : null;
}

function wantsHumanSeller(text) {
  const lower = String(text || '').toLowerCase();
  return /(talk to seller|speak to seller|human|real person|live agent|shop owner|manager|bargain|negotiate|custom order|bulk order|wholesale|complain|damaged|wrong item|সেলার|মালিক|মানুষ|দাম কমা|কম রাখা|কথা বলব|অভিযোগ)/i.test(lower);
}

async function getShopFaqsList(db, shopId) {
  await ensureSupportSchema(db);
  if (!shopId) return PLATFORM_FAQS;

  const [[shop]] = await db.query(
    'SELECT id, name, shipping_policy, return_policy FROM shops WHERE id = ? LIMIT 1',
    [shopId]
  );
  const [customRows] = await db.query(
    'SELECT id, question, answer, keywords FROM shop_faqs WHERE shop_id = ? ORDER BY sort_order ASC, id DESC',
    [shopId]
  );

  const customFaqs = customRows.map(r => ({
    id: `custom-${r.id}`,
    dbId: r.id,
    isCustom: true,
    question: r.question,
    answer: r.answer,
    keywords: String(r.keywords || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
  }));

  return [...customFaqs, ...buildDefaultShopFaqs(shop)];
}

async function canReadConversation(user, conversation) {
  if (user.role === 'admin') return true;
  if (user.role === 'customer') return Number(conversation.user_id) === Number(user.id);
  if (user.role === 'seller') {
    const [shops] = await getDb().query('SELECT id FROM shops WHERE owner_user_id = ?', [user.id]);
    return shops.length && Number(shops[0].id) === Number(conversation.shop_id);
  }
  return false;
}

// Public FAQ endpoint so ChatWidget can show quick-reply buttons immediately
router.get('/faqs', async (req, res, next) => {
  try {
    const shopId = req.query.shopId ? Number(req.query.shopId) : null;
    const faqs = await getShopFaqsList(getDb(), shopId);
    res.json(faqs);
  } catch (error) {
    next(error);
  }
});

// All remaining support routes require authentication
router.use(authRequired);

// Seller Custom FAQ management
router.get('/seller/faqs', allowRoles('seller'), async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSupportSchema(db);
    const [[shop]] = await db.query('SELECT id FROM shops WHERE owner_user_id = ? LIMIT 1', [req.user.id]);
    if (!shop) return res.json([]);
    const [rows] = await db.query(
      'SELECT id, question, answer, keywords, created_at FROM shop_faqs WHERE shop_id = ? ORDER BY id DESC',
      [shop.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.post('/seller/faqs', allowRoles('seller'), async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSupportSchema(db);
    const [[shop]] = await db.query('SELECT id FROM shops WHERE owner_user_id = ? LIMIT 1', [req.user.id]);
    if (!shop) return res.status(404).json({ message: 'Create your shop first.' });

    const { question, answer, keywords = '' } = req.body || {};
    if (!question?.trim() || !answer?.trim()) {
      return res.status(400).json({ message: 'Both question and answer are required.' });
    }

    const [result] = await db.query(
      'INSERT INTO shop_faqs (shop_id, question, answer, keywords) VALUES (?, ?, ?, ?)',
      [shop.id, question.trim(), answer.trim(), String(keywords || '').trim()]
    );
    res.status(201).json({
      id: result.insertId,
      question: question.trim(),
      answer: answer.trim(),
      keywords: String(keywords || '').trim()
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/seller/faqs/:id', allowRoles('seller'), async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSupportSchema(db);
    const [[shop]] = await db.query('SELECT id FROM shops WHERE owner_user_id = ? LIMIT 1', [req.user.id]);
    if (!shop) return res.status(404).json({ message: 'Shop not found.' });
    await db.query('DELETE FROM shop_faqs WHERE id = ? AND shop_id = ?', [req.params.id, shop.id]);
    res.json({ message: 'FAQ deleted.' });
  } catch (error) {
    next(error);
  }
});

// List conversations for customer / seller / admin
router.get('/conversations', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSupportSchema(db);
    let sql;
    let params = [];
    if (req.user.role === 'customer') {
      sql = `SELECT c.*, s.name AS shop_name, s.slug AS shop_slug,
                    (SELECT m.message FROM support_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message
             FROM support_conversations c
             LEFT JOIN shops s ON s.id = c.shop_id
             WHERE c.user_id = ?
             ORDER BY c.updated_at DESC`;
      params = [req.user.id];
    } else if (req.user.role === 'seller') {
      sql = `SELECT c.*, s.name AS shop_name, u.full_name AS customer_name, u.email AS customer_email,
                    (SELECT m.message FROM support_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
                    (SELECT m.sender_type FROM support_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_sender
             FROM support_conversations c
             JOIN shops s ON s.id = c.shop_id
             JOIN users u ON u.id = c.user_id
             WHERE s.owner_user_id = ?
             ORDER BY (c.status = 'handoff_pending') DESC, c.updated_at DESC`;
      params = [req.user.id];
    } else {
      sql = `SELECT c.*, s.name AS shop_name, u.full_name AS customer_name,
                    (SELECT m.message FROM support_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message
             FROM support_conversations c
             LEFT JOIN shops s ON s.id = c.shop_id
             LEFT JOIN users u ON u.id = c.user_id
             ORDER BY c.updated_at DESC LIMIT 300`;
    }
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

// Create or reuse persistent thread for (customer_id, shop_id) — fixes "Conversation not found." permanently
router.post('/conversations', async (req, res, next) => {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({ message: 'Only customers can open a support conversation.' });
    }
    const db = getDb();
    await ensureSupportSchema(db);

    const shopId = req.body.shopId ? Number(req.body.shopId) : null;
    const productId = req.body.productId ? Number(req.body.productId) : null;
    const productTitle = req.body.productTitle ? String(req.body.productTitle).slice(0, 250) : null;
    const subject = req.body.subject || (productTitle ? `Question about ${productTitle}` : 'Shopping support');

    if (shopId) {
      const [shops] = await db.query("SELECT id FROM shops WHERE id = ? AND status = 'active'", [shopId]);
      if (!shops.length) return res.status(404).json({ message: 'Shop not found.' });
    }

    // Reuse existing thread for this (customer, shop)
    const [existing] = shopId
      ? await db.query(
          'SELECT * FROM support_conversations WHERE user_id = ? AND shop_id = ? ORDER BY updated_at DESC LIMIT 1',
          [req.user.id, shopId]
        )
      : await db.query(
          'SELECT * FROM support_conversations WHERE user_id = ? AND shop_id IS NULL ORDER BY updated_at DESC LIMIT 1',
          [req.user.id]
        );

    if (existing.length) {
      const conv = existing[0];
      if (productId && productTitle) {
        await db.query(
          'UPDATE support_conversations SET product_id = ?, product_title = ? WHERE id = ?',
          [productId, productTitle, conv.id]
        );
        conv.product_id = productId;
        conv.product_title = productTitle;
      }
      const [messages] = await db.query(
        `SELECT m.*, u.full_name AS sender_name
         FROM support_messages m
         LEFT JOIN users u ON u.id = m.sender_user_id
         WHERE m.conversation_id = ?
         ORDER BY m.created_at ASC, m.id ASC`,
        [conv.id]
      );
      return res.json({ id: conv.id, status: conv.status, bot_paused: Boolean(conv.bot_paused), conversation: conv, messages });
    }

    const [result] = await db.query(
      "INSERT INTO support_conversations (user_id, shop_id, product_id, product_title, subject, status, bot_paused) VALUES (?, ?, ?, ?, ?, 'bot_active', 0)",
      [req.user.id, shopId, productId, productTitle, subject]
    );
    const [[created]] = await db.query('SELECT * FROM support_conversations WHERE id = ?', [result.insertId]);
    res.status(201).json({ id: result.insertId, status: 'bot_active', bot_paused: false, conversation: created, messages: [] });
  } catch (error) {
    next(error);
  }
});

// Get single conversation metadata
router.get('/conversations/:id', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSupportSchema(db);
    const [rows] = await db.query(
      `SELECT c.*, s.name AS shop_name, u.full_name AS customer_name
       FROM support_conversations c
       LEFT JOIN shops s ON s.id = c.shop_id
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Conversation not found.' });
    if (!(await canReadConversation(req.user, rows[0]))) {
      return res.status(403).json({ message: 'You cannot access this conversation.' });
    }
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

// Get messages in a conversation (backward compatible: returns array)
router.get('/conversations/:id/messages', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSupportSchema(db);
    const [rows] = await db.query('SELECT * FROM support_conversations WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Conversation not found.' });
    if (!(await canReadConversation(req.user, rows[0]))) {
      return res.status(403).json({ message: 'You cannot access this conversation.' });
    }
    const [messages] = await db.query(
      `SELECT m.*, u.full_name AS sender_name
       FROM support_messages m
       LEFT JOIN users u ON u.id = m.sender_user_id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC, m.id ASC`,
      [req.params.id]
    );
    res.json(messages);
  } catch (error) {
    next(error);
  }
});

// Customer explicitly requests human seller handoff
router.post('/conversations/:id/handoff', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSupportSchema(db);
    const [rows] = await db.query('SELECT * FROM support_conversations WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Conversation not found.' });
    const conv = rows[0];
    if (!(await canReadConversation(req.user, conv))) {
      return res.status(403).json({ message: 'You cannot access this conversation.' });
    }
    if (!conv.shop_id) {
      return res.status(400).json({ message: 'Visit a specific shop or product page to chat directly with its seller.' });
    }

    const [[shop]] = await db.query('SELECT id, name FROM shops WHERE id = ?', [conv.shop_id]);
    const reason = req.body?.reason || 'Customer requested to talk with the shop seller.';

    await db.query(
      "UPDATE support_conversations SET status = 'handoff_pending', bot_paused = 1, updated_at = NOW() WHERE id = ?",
      [conv.id]
    );
    await db.query(
      'INSERT INTO support_handoffs (conversation_id, shop_id, reason) VALUES (?, ?, ?)',
      [conv.id, conv.shop_id, reason]
    );
    await db.query(
      'INSERT INTO support_messages (conversation_id, sender_type, message, metadata_json) VALUES (?, ?, ?, ?)',
      [
        conv.id,
        'bot',
        `I have connected this chat to ${shop?.name || 'the shop seller'}. The AI assistant is now paused—the seller will reply directly here soon!`,
        JSON.stringify({ handoff: true, reason })
      ]
    );

    const [messages] = await db.query(
      `SELECT m.*, u.full_name AS sender_name
       FROM support_messages m
       LEFT JOIN users u ON u.id = m.sender_user_id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC, m.id ASC`,
      [conv.id]
    );
    res.json({ messages, handoff: true, bot_paused: true, status: 'handoff_pending' });
  } catch (error) {
    next(error);
  }
});

// Seller toggles AI bot pause / resume
router.post('/conversations/:id/bot-mode', allowRoles('seller', 'admin'), async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSupportSchema(db);
    const [rows] = await db.query('SELECT * FROM support_conversations WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Conversation not found.' });
    const conv = rows[0];
    if (!(await canReadConversation(req.user, conv))) {
      return res.status(403).json({ message: 'You cannot access this conversation.' });
    }

    const pause = Boolean(req.body?.paused);
    const nextStatus = pause ? 'answered' : 'bot_active';
    await db.query(
      'UPDATE support_conversations SET bot_paused = ?, status = ?, updated_at = NOW() WHERE id = ?',
      [pause ? 1 : 0, nextStatus, conv.id]
    );
    res.json({ bot_paused: pause, status: nextStatus });
  } catch (error) {
    next(error);
  }
});

// Send a message (3-tier automation for customer + auto-pause when seller replies)
router.post('/conversations/:id/messages', async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message?.trim()) return res.status(400).json({ message: 'Write a message first.' });
    const db = getDb();
    await ensureSupportSchema(db);

    const [conversations] = await db.query('SELECT * FROM support_conversations WHERE id = ?', [req.params.id]);
    if (!conversations.length) return res.status(404).json({ message: 'Conversation not found.' });
    const conversation = conversations[0];
    if (!(await canReadConversation(req.user, conversation))) {
      return res.status(403).json({ message: 'You cannot access this conversation.' });
    }

    const senderType = req.user.role === 'admin' ? 'admin' : req.user.role === 'seller' ? 'seller' : 'customer';
    const cleanText = message.trim();

    await db.query(
      'INSERT INTO support_messages (conversation_id, sender_type, sender_user_id, message) VALUES (?, ?, ?, ?)',
      [conversation.id, senderType, req.user.id, cleanText]
    );

    if (senderType === 'customer') {
      // If seller already took over (bot_paused = 1), do NOT auto-reply with AI!
      if (conversation.shop_id && Number(conversation.bot_paused) === 1) {
        await db.query("UPDATE support_conversations SET status = 'handoff_pending', updated_at = NOW() WHERE id = ?", [conversation.id]);
        const [messages] = await db.query(
          `SELECT m.*, u.full_name AS sender_name FROM support_messages m LEFT JOIN users u ON u.id = m.sender_user_id WHERE m.conversation_id = ? ORDER BY m.created_at ASC, m.id ASC`,
          [conversation.id]
        );
        return res.status(201).json({ messages, handoff: false, bot_paused: true, status: 'handoff_pending' });
      }

      let shop = null;
      let shopProducts = [];
      if (conversation.shop_id) {
        const [shops] = await db.query(
          'SELECT s.id, s.name, s.description, s.shipping_policy, s.return_policy, s.support_email, u.email AS owner_email FROM shops s JOIN users u ON u.id = s.owner_user_id WHERE s.id = ?',
          [conversation.shop_id]
        );
        shop = shops[0] || null;

        const [prods] = await db.query(
          "SELECT title, price, stock FROM products WHERE shop_id = ? AND status = 'active' ORDER BY id DESC LIMIT 12",
          [conversation.shop_id]
        );
        shopProducts = prods;
      }

      let result = null;
      const faqs = await getShopFaqsList(db, conversation.shop_id);

      // Tier 3 fast-path: Customer explicitly asks for human seller / bargaining / complaint
      if (conversation.shop_id && wantsHumanSeller(cleanText)) {
        result = {
          answer: `I'm forwarding your message directly to ${shop?.name || 'the shop seller'}. The AI assistant is now paused so the seller can assist you personally here.`,
          handoff: true,
          confidence: 0.95,
          reason: 'Customer requested human seller assistance.'
        };
      }

      // Tier 1: Predefined FAQ instant match
      if (!result) {
        const faqHit = matchFaq(cleanText, faqs);
        if (faqHit) {
          result = {
            answer: faqHit.answer,
            handoff: false,
            confidence: 0.96,
            reason: `Matched FAQ: ${faqHit.question}`
          };
        }
      }

      // Tier 2: AI Service (with shop policies, product catalog, and FAQs as knowledge)
      if (!result) {
        const knowledge = [
          shop?.description ? `Shop description: ${shop.description}` : null,
          shop?.shipping_policy ? `Shipping policy: ${shop.shipping_policy}` : null,
          shop?.return_policy ? `Return policy: ${shop.return_policy}` : null,
          conversation.product_title ? `Customer is viewing product: ${conversation.product_title}` : null,
          ...faqs.slice(0, 8).map(f => `FAQ - ${f.question}: ${f.answer}`),
          ...shopProducts.map(p => `Product: ${p.title} — Price BDT ${p.price}, Stock: ${p.stock}`)
        ].filter(Boolean);

        try {
          result = await askAI('/support/answer', {
            message: cleanText,
            shop: shop || { name: 'Luminae Platform' },
            knowledge
          });
        } catch {
          result = conversation.shop_id
            ? {
                answer: `I couldn't confirm that automatically. I've forwarded your question to ${shop?.name || 'the shop seller'}—they will reply directly here soon!`,
                handoff: true,
                confidence: 0.2,
                reason: 'AI could not verify the answer.'
              }
            : {
                answer: 'I can help with orders, SQUAD DEAL discounts, payments, and returns. For store-specific product questions, please visit that shop page and open the seller chat.',
                handoff: false,
                confidence: 0.6,
                reason: 'Platform fallback.'
              };
        }
      }

      // Only trigger seller handoff on shop-specific conversations
      const shouldHandoff = Boolean(result.handoff && conversation.shop_id);

      await db.query(
        'INSERT INTO support_messages (conversation_id, sender_type, message, metadata_json) VALUES (?, ?, ?, ?)',
        [conversation.id, 'bot', result.answer, JSON.stringify({ confidence: result.confidence, reason: result.reason, handoff: shouldHandoff })]
      );

      if (shouldHandoff) {
        await db.query(
          "UPDATE support_conversations SET status = 'handoff_pending', bot_paused = 1, updated_at = NOW() WHERE id = ?",
          [conversation.id]
        );
        await db.query(
          'INSERT INTO support_handoffs (conversation_id, shop_id, reason) VALUES (?, ?, ?)',
          [conversation.id, conversation.shop_id, result.reason || 'AI assistant escalated to seller.']
        );
        if (process.env.N8N_SUPPORT_WEBHOOK) {
          try {
            await fetch(process.env.N8N_SUPPORT_WEBHOOK, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                conversationId: conversation.id,
                shopId: conversation.shop_id,
                customerId: req.user.id,
                customerMessage: cleanText,
                shopEmail: shop?.support_email || shop?.owner_email || null,
                shopName: shop?.name || 'ShopSense Platform',
                reason: result.reason || 'Human support required'
              })
            });
          } catch (error) {
            console.warn('n8n handoff webhook failed:', error.message);
          }
        }
      } else {
        await db.query('UPDATE support_conversations SET updated_at = NOW() WHERE id = ?', [conversation.id]);
      }

      const [messages] = await db.query(
        `SELECT m.*, u.full_name AS sender_name FROM support_messages m LEFT JOIN users u ON u.id = m.sender_user_id WHERE m.conversation_id = ? ORDER BY m.created_at ASC, m.id ASC`,
        [conversation.id]
      );
      return res.status(201).json({
        messages,
        handoff: shouldHandoff,
        bot_paused: shouldHandoff ? true : Boolean(conversation.bot_paused),
        status: shouldHandoff ? 'handoff_pending' : conversation.status,
        answer: result.answer
      });
    }

    // Seller replies → auto-pause AI bot so seller & customer can talk cleanly in real time
    if (senderType === 'seller') {
      await db.query(
        "UPDATE support_conversations SET status = 'answered', bot_paused = 1, updated_at = NOW() WHERE id = ?",
        [conversation.id]
      );
      await db.query(
        "UPDATE support_handoffs SET status = 'resolved', resolved_at = NOW(), assigned_user_id = ? WHERE conversation_id = ? AND status = 'pending'",
        [req.user.id, conversation.id]
      );
    } else {
      await db.query("UPDATE support_conversations SET status = 'answered', updated_at = NOW() WHERE id = ?", [conversation.id]);
    }

    const [messages] = await db.query(
      `SELECT m.*, u.full_name AS sender_name FROM support_messages m LEFT JOIN users u ON u.id = m.sender_user_id WHERE m.conversation_id = ? ORDER BY m.created_at ASC, m.id ASC`,
      [conversation.id]
    );
    res.status(201).json({ messages, handoff: false, bot_paused: true, status: 'answered' });
  } catch (error) {
    next(error);
  }
});

export default router;