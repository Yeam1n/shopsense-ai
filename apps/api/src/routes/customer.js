import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb } from '../db.js';
import { sendMail } from '../services/mail.js';
import { authRequired, allowRoles } from '../middleware/auth.js';
import { getShippingOptions } from '../services/shipping.js';
import { getUserActiveSquadDiscounts } from './squads.js';

const router = Router();
const customerOnly = [authRequired, allowRoles('customer')];

let paymentSchemaPromise = null;
async function ensurePaymentColumns(db = getDb()) {
  if (!paymentSchemaPromise) {
    paymentSchemaPromise = (async () => {
      const cols = [
        ['payments', 'transaction_id', 'VARCHAR(100) NULL'],
        ['payments', 'account_masked', 'VARCHAR(64) NULL']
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
      paymentSchemaPromise = null;
      throw err;
    });
  }
  return paymentSchemaPromise;
}

async function getActiveFlashMap(db, productIds) {
  const map = new Map();
  const ids = [...new Set((productIds || []).map(Number).filter(Boolean))];
  if (!ids.length) return map;
  try {
    const placeholders = ids.map(() => '?').join(',');
    const [rows] = await db.query(`
      SELECT fsi.id AS flash_item_id, fsi.product_id, fsi.flash_price, fsi.flash_stock, fsi.sold_count
      FROM flash_sale_items fsi
      JOIN flash_sale_campaigns fsc ON fsc.id = fsi.campaign_id
      WHERE fsi.product_id IN (${placeholders})
        AND fsi.approval_status = 'approved'
        AND fsi.sold_count < fsi.flash_stock
        AND fsc.status = 'active'
        AND fsc.starts_at <= NOW()
        AND fsc.ends_at > NOW()
    `, ids);
    for (const r of rows) {
      const pid = Number(r.product_id);
      const fp = Number(r.flash_price);
      const prev = map.get(pid);
      if (!prev || fp < prev.flashPrice) {
        map.set(pid, {
          flashItemId: Number(r.flash_item_id),
          flashPrice: fp,
          flashStock: Number(r.flash_stock),
          soldCount: Number(r.sold_count)
        });
      }
    }
  } catch {}
  return map;
}

router.get('/cart', ...customerOnly, async (req, res, next) => {
  try {
    const db = getDb();
    const [rows] = await db.query(
      `SELECT ci.id AS cart_item_id, ci.quantity, ci.variant_json, p.id AS product_id, p.shop_id,
              p.title, p.price, p.currency, p.stock, p.image_url, s.name AS shop_name, s.slug AS shop_slug
       FROM carts c
       JOIN cart_items ci ON ci.cart_id = c.id
       JOIN products p ON p.id = ci.product_id
       JOIN shops s ON s.id = p.shop_id
       WHERE c.user_id = ?
       ORDER BY ci.created_at DESC`,
      [req.user.id]
    );

    const flashMap = await getActiveFlashMap(db, rows.map(r => r.product_id));
    const squadByShop = await getUserActiveSquadDiscounts(db, req.user.id);
    const appliedSquadsMap = {};
    let subtotal = 0;
    let discount = 0;

    const items = rows.map(item => {
      const regularPrice = Number(item.price);
      const flash = flashMap.get(Number(item.product_id));
      const hasFlash = flash && flash.flashPrice < regularPrice;
      const effectivePrice = hasFlash ? flash.flashPrice : regularPrice;
      const flashRemaining = hasFlash ? Math.max(0, flash.flashStock - flash.soldCount) : null;
      const effectiveQty = hasFlash && flashRemaining > 0
        ? Math.min(Number(item.quantity), flashRemaining)
        : Number(item.quantity);

      const lineTotal = effectivePrice * effectiveQty;
      subtotal += lineTotal;
      const squad = squadByShop[item.shop_id] || null;
      const discountPct = squad ? squad.discountPct : 0;
      const lineDiscount = Math.round((lineTotal * discountPct) / 100);
      discount += lineDiscount;
      if (squad && lineDiscount > 0) {
        appliedSquadsMap[item.shop_id] = {
          code: squad.code,
          shopName: squad.shopName,
          discountPct: squad.discountPct,
          memberCount: squad.memberCount
        };
      }
      return {
        ...item,
        price: effectivePrice,
        regular_price: regularPrice,
        is_flash_sale: Boolean(hasFlash),
        squad_code: squad?.code || null,
        squad_discount_pct: discountPct,
        line_discount: lineDiscount
      };
    });

    res.json({
      items,
      subtotal,
      discount,
      finalSubtotal: Math.max(0, subtotal - discount),
      appliedSquads: Object.values(appliedSquadsMap),
      totalItems: rows.reduce((n, x) => n + Number(x.quantity), 0)
    });
  } catch (error) {
    next(error);
  }
});

router.post('/cart/items', ...customerOnly, async (req, res, next) => {
  try {
    const { productId, quantity = 1, variant = {} } = req.body;
    const qty = Math.max(1, Math.min(20, Number(quantity) || 1));
    const db = getDb();
    const [products] = await db.query("SELECT id, stock FROM products WHERE id = ? AND status = 'active'", [productId]);
    if (!products.length) return res.status(404).json({ message: 'Product not found.' });
    if (products[0].stock < qty) return res.status(409).json({ message: 'Not enough stock is available.' });

    await db.query('INSERT INTO carts (user_id) VALUES (?) ON DUPLICATE KEY UPDATE updated_at = NOW()', [req.user.id]);
    const [[cart]] = await db.query('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    await db.query(
      'INSERT INTO cart_items (cart_id, product_id, quantity, variant_json) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + VALUES(quantity), 20), variant_json = VALUES(variant_json)',
      [cart.id, productId, qty, JSON.stringify(variant || {})]
    );
    await db.query("INSERT INTO user_interactions (user_id, product_id, event_type) VALUES (?, ?, 'cart')", [req.user.id, productId]);
    res.status(201).json({ message: 'Added to your bag.' });
  } catch (error) {
    next(error);
  }
});

router.put('/cart/items/:id', ...customerOnly, async (req, res, next) => {
  try {
    const quantity = Math.max(1, Math.min(20, Number(req.body.quantity) || 1));
    const [rows] = await getDb().query(
      `SELECT ci.id, p.stock FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       JOIN products p ON p.id = ci.product_id
       WHERE ci.id = ? AND c.user_id = ?`,
      [req.params.id, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Cart item not found.' });
    if (quantity > rows[0].stock) return res.status(409).json({ message: 'Requested quantity exceeds available stock.' });
    await getDb().query('UPDATE cart_items SET quantity = ? WHERE id = ?', [quantity, req.params.id]);
    res.json({ message: 'Cart updated.' });
  } catch (error) {
    next(error);
  }
});

router.delete('/cart/items/:id', ...customerOnly, async (req, res, next) => {
  try {
    const [result] = await getDb().query(
      'DELETE ci FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE ci.id = ? AND c.user_id = ?',
      [req.params.id, req.user.id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Cart item not found.' });
    res.json({ message: 'Removed from your bag.' });
  } catch (error) {
    next(error);
  }
});

router.get('/wishlist', ...customerOnly, async (req, res, next) => {
  try {
    const [rows] = await getDb().query(
      `SELECT p.id, p.title, p.slug, p.price, p.currency, p.image_url, p.stock, s.name AS shop_name
       FROM wishlist_items w
       JOIN products p ON p.id = w.product_id
       JOIN shops s ON s.id = p.shop_id
       WHERE w.user_id = ?
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.post('/wishlist', ...customerOnly, async (req, res, next) => {
  try {
    await getDb().query('INSERT IGNORE INTO wishlist_items (user_id, product_id) VALUES (?, ?)', [req.user.id, req.body.productId]);
    await getDb().query("INSERT INTO user_interactions (user_id, product_id, event_type) VALUES (?, ?, 'wishlist')", [req.user.id, req.body.productId]);
    res.status(201).json({ message: 'Saved to your wishlist.' });
  } catch (error) {
    next(error);
  }
});

router.delete('/wishlist/:productId', ...customerOnly, async (req, res, next) => {
  try {
    await getDb().query('DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?', [req.user.id, req.params.productId]);
    res.json({ message: 'Removed from wishlist.' });
  } catch (error) {
    next(error);
  }
});

router.post('/orders', ...customerOnly, async (req, res, next) => {
  const db = getDb();
  await ensurePaymentColumns(db);
  const connection = await db.getConnection();
  try {
    const {
      shippingAddress,
      paymentMethod = 'cash_on_delivery',
      paymentProvider = '',
      paymentDetails = null,
      shippingMethod = 'standard',
      shippingInsurance = false
    } = req.body;

    if (!shippingAddress?.fullName || !shippingAddress?.address || !shippingAddress?.city || !shippingAddress?.phone) {
      return res.status(400).json({ message: 'Complete your shipping details first.' });
    }

    await connection.beginTransaction();
    const [items] = await connection.query(
      `SELECT ci.product_id, ci.quantity, ci.variant_json, p.title, p.price, p.currency, p.stock, p.image_url, p.shop_id
       FROM carts c
       JOIN cart_items ci ON ci.cart_id = c.id
       JOIN products p ON p.id = ci.product_id
       WHERE c.user_id = ? FOR UPDATE`,
      [req.user.id]
    );

    if (!items.length) {
      await connection.rollback();
      return res.status(400).json({ message: 'Your bag is empty.' });
    }

    for (const item of items) {
      if (item.stock < item.quantity) {
        await connection.rollback();
        return res.status(409).json({ message: `Not enough stock for ${item.title}.` });
      }
    }

    const flashMap = await getActiveFlashMap(connection, items.map(i => i.product_id));
    const pricedItems = items.map(item => {
      const regularPrice = Number(item.price);
      const flash = flashMap.get(Number(item.product_id));
      const remainingFlash = flash ? Math.max(0, flash.flashStock - flash.soldCount) : 0;
      const flashQty = flash && flash.flashPrice < regularPrice
        ? Math.min(Number(item.quantity), remainingFlash)
        : 0;
      const regularQty = Number(item.quantity) - flashQty;
      const flashLinePart = flashQty > 0 && flash ? flash.flashPrice * flashQty : 0;
      const lineSubtotal = flashLinePart + regularPrice * regularQty;
      const effectiveUnitPrice = flashQty > 0 && regularQty === 0
        ? flash.flashPrice
        : (flashQty > 0
            ? Number((lineSubtotal / Number(item.quantity)).toFixed(2))
            : regularPrice);
      return {
        ...item,
        unitPrice: effectiveUnitPrice,
        lineSubtotal,
        flashItemId: flashQty > 0 && flash ? flash.flashItemId : null,
        flashQty
      };
    });

    const squadByShop = await getUserActiveSquadDiscounts(connection, req.user.id);
    const subtotal = pricedItems.reduce((sum, item) => sum + Number(item.lineSubtotal), 0);
    const discount = pricedItems.reduce((sum, item) => {
      const squad = squadByShop[item.shop_id];
      if (!squad) return sum;
      return sum + Math.round((Number(item.lineSubtotal) * squad.discountPct) / 100);
    }, 0);

    const quote =
      getShippingOptions(shippingAddress.city).find(option => option.id === shippingMethod) ||
      getShippingOptions(shippingAddress.city)[0];
    const shippingFee = Number(quote.cost || 0);
    const insuranceFee = shippingInsurance && quote.insurance_available ? Number(quote.insurance_fee || 0) : 0;
    const total = Math.max(0, subtotal - discount) + shippingFee + insuranceFee;
    const orderNumber = `SS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const isOnline = paymentMethod === 'demo_card';
    const paymentStatus = isOnline ? 'demo_paid' : 'pending';
    const providerLabel = isOnline ? (paymentProvider || 'demo-card').slice(0, 45) : 'cash-on-delivery';
    const transactionId = isOnline
      ? String(paymentDetails?.transactionId || paymentDetails?.reference || '').slice(0, 100) || null
      : null;
    const accountMasked = isOnline
      ? String(paymentDetails?.accountMasked || '').slice(0, 64) || null
      : null;

    const [order] = await connection.query(
      `INSERT INTO orders (
        order_number, user_id, subtotal, shipping_fee, discount, total, currency,
        status, payment_status, payment_method, shipping_method, shipping_company,
        shipping_insurance_fee, delivery_estimate, shipping_address_json
      ) VALUES (?, ?, ?, ?, ?, ?, 'BDT', 'placed', ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber,
        req.user.id,
        subtotal,
        shippingFee,
        discount,
        total,
        paymentStatus,
        paymentMethod,
        shippingMethod,
        quote.name,
        insuranceFee,
        quote.eta,
        JSON.stringify(shippingAddress)
      ]
    );

    for (const item of pricedItems) {
      const variantStr = item.variant_json
        ? (typeof item.variant_json === 'string' ? item.variant_json : JSON.stringify(item.variant_json))
        : null;

      await connection.query(
        `INSERT INTO order_items (
          order_id, shop_id, product_id, product_title, product_image,
          unit_price, quantity, variant_json, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'placed')`,
        [order.insertId, item.shop_id, item.product_id, item.title, item.image_url, item.unitPrice, item.quantity, variantStr]
      );
      if (item.flashItemId && item.flashQty > 0) {
        await connection.query(
          'UPDATE flash_sale_items SET sold_count = sold_count + ? WHERE id = ?',
          [item.flashQty, item.flashItemId]
        );
      }
      await connection.query('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.product_id]);
      await connection.query(
        'INSERT INTO inventory_transactions (product_id, quantity_change, reason, reference_id) VALUES (?, ?, ?, ?)',
        [item.product_id, -item.quantity, 'order placed', order.insertId]
      );
      await connection.query(
        "INSERT INTO user_interactions (user_id, product_id, event_type) VALUES (?, ?, 'purchase')",
        [req.user.id, item.product_id]
      );
    }

    await connection.query(
      'INSERT INTO payments (order_id, provider, amount, currency, status, transaction_id, account_masked) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [order.insertId, providerLabel, total, 'BDT', paymentStatus, transactionId, accountMasked]
    );

    await connection.query(
      'DELETE ci FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE c.user_id = ?',
      [req.user.id]
    );
    await connection.commit();

    try {
      const [[customer]] = await db.query('SELECT full_name, email FROM users WHERE id = ?', [req.user.id]);
      if (customer?.email) {
        await sendMail({
          to: customer.email,
          subject: `ShopSense order ${orderNumber} confirmed`,
          text: `Hi ${customer.full_name}, your order ${orderNumber} has been placed via ${providerLabel}${transactionId ? ` (Txn ID: ${transactionId})` : ''}. Total: BDT ${total}${discount ? ` (Squad Deal saved BDT ${discount})` : ''}.`
        });
      }
    } catch (mailError) {
      console.warn('Order confirmation email was not sent:', mailError.message);
    }

    const paymentMeta = transactionId
      ? { provider: providerLabel, transactionId, accountMasked }
      : null;

    res.status(201).json({
      message: 'Order placed successfully.',
      order: {
        id: order.insertId,
        orderNumber,
        subtotal,
        discount,
        shippingFee,
        insuranceFee,
        total,
        currency: 'BDT',
        status: 'placed',
        paymentStatus,
        paymentMethod,
        paymentProvider: providerLabel,
        paymentRef: transactionId,
        transactionId,
        accountMasked,
        paymentMeta,
        shippingMethod,
        shippingCompany: quote.name,
        deliveryEstimate: quote.eta,
        shippingAddress,
        placedAt: new Date().toISOString(),
        items: pricedItems.map(i => ({
          product_id: i.product_id,
          product_title: i.title,
          product_image: i.image_url,
          unit_price: i.unitPrice,
          quantity: i.quantity,
          variant_json: i.variant_json
        }))
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('ORDER PLACEMENT ERROR:', error);
    next(error);
  } finally {
    connection.release();
  }
});

router.get('/orders', ...customerOnly, async (req, res, next) => {
  try {
    const db = getDb();
    await ensurePaymentColumns(db);
    const [orders] = await db.query('SELECT * FROM orders WHERE user_id = ? ORDER BY placed_at DESC', [req.user.id]);
    for (const order of orders) {
      const [items] = await db.query(
        'SELECT product_title, product_image, unit_price, quantity, variant_json, status, shop_id FROM order_items WHERE order_id = ?',
        [order.id]
      );
      const [[payment]] = await db.query(
        'SELECT provider, status, transaction_id, account_masked FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1',
        [order.id]
      );
      order.items = items;
      order.payment_provider = payment?.provider || order.payment_method;
      order.transaction_id = payment?.transaction_id || null;
      order.account_masked = payment?.account_masked || null;
      order.shipping_address =
        typeof order.shipping_address_json === 'string'
          ? JSON.parse(order.shipping_address_json)
          : order.shipping_address_json;
    }
    res.json(orders);
  } catch (error) {
    next(error);
  }
});

router.get('/orders/:id', ...customerOnly, async (req, res, next) => {
  try {
    const db = getDb();
    await ensurePaymentColumns(db);
    const [[order]] = await db.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const [items] = await db.query(
      'SELECT product_id, product_title, product_image, unit_price, quantity, variant_json, status, shop_id FROM order_items WHERE order_id = ?',
      [order.id]
    );
    const [[payment]] = await db.query(
      'SELECT provider, status, transaction_id, account_masked FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1',
      [order.id]
    );

    const paymentMeta = payment?.transaction_id
      ? {
          provider: payment.provider,
          transactionId: payment.transaction_id,
          accountMasked: payment.account_masked || null
        }
      : null;

    res.json({
      id: order.id,
      orderNumber: order.order_number,
      subtotal: Number(order.subtotal),
      discount: Number(order.discount || 0),
      shippingFee: Number(order.shipping_fee),
      insuranceFee: Number(order.shipping_insurance_fee || 0),
      total: Number(order.total),
      currency: order.currency || 'BDT',
      status: order.status,
      paymentStatus: order.payment_status,
      paymentMethod: order.payment_method,
      paymentProvider: payment?.provider || order.payment_method,
      transactionId: payment?.transaction_id || null,
      accountMasked: payment?.account_masked || null,
      paymentMeta,
      shippingMethod: order.shipping_method,
      shippingCompany: order.shipping_company,
      deliveryEstimate: order.delivery_estimate,
      placedAt: order.placed_at,
      shippingAddress:
        typeof order.shipping_address_json === 'string'
          ? JSON.parse(order.shipping_address_json)
          : order.shipping_address_json,
      items
    });
  } catch (error) {
    next(error);
  }
});

router.post('/reviews', ...customerOnly, async (req, res, next) => {
  try {
    const { productId, rating, title, body } = req.body;
    const stars = Number(rating);
    if (!productId || stars < 1 || stars > 5 || !body?.trim()) {
      return res.status(400).json({ message: 'Product, rating and review text are required.' });
    }
    const [purchased] = await getDb().query(
      'SELECT oi.id FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.user_id = ? AND oi.product_id = ? LIMIT 1',
      [req.user.id, productId]
    );
    if (!purchased.length) return res.status(403).json({ message: 'Only customers who ordered this product can review it.' });
    await getDb().query(
      'INSERT INTO reviews (user_id, product_id, rating, title, body) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE rating = VALUES(rating), title = VALUES(title), body = VALUES(body), created_at = NOW()',
      [req.user.id, productId, stars, title || null, body.trim()]
    );
    res.status(201).json({ message: 'Thank you. Your review has been saved.' });
  } catch (error) {
    next(error);
  }
});

export default router;