import { Router } from 'express';
import { getDb } from '../db.js';
import { authRequired } from '../middleware/auth.js';

const router = Router();

async function attachActiveFlashPrices(db, products) {
  if (!Array.isArray(products) || !products.length) return products;
  const ids = [...new Set(products.map(p => Number(p.id)).filter(Boolean))];
  if (!ids.length) return products;

  try {
    const placeholders = ids.map(() => '?').join(',');
    const [flashRows] = await db.query(`
      SELECT fsi.product_id, fsi.flash_price, fsi.flash_stock, fsi.sold_count, fsc.title AS flash_campaign_title, fsc.ends_at AS flash_ends_at
      FROM flash_sale_items fsi
      JOIN flash_sale_campaigns fsc ON fsc.id = fsi.campaign_id
      WHERE fsi.product_id IN (${placeholders})
        AND fsi.approval_status = 'approved'
        AND fsi.sold_count < fsi.flash_stock
        AND fsc.status = 'active'
        AND fsc.starts_at <= NOW()
        AND fsc.ends_at > NOW()
    `, ids);

    const flashMap = new Map();
    for (const row of flashRows) {
      const fp = Number(row.flash_price);
      const existing = flashMap.get(Number(row.product_id));
      if (!existing || fp < existing.flashPrice) {
        flashMap.set(Number(row.product_id), {
          flashPrice: fp,
          flashStock: Number(row.flash_stock),
          soldCount: Number(row.sold_count),
          campaignTitle: row.flash_campaign_title,
          endsAt: row.flash_ends_at
        });
      }
    }

    return products.map(p => {
      const flash = flashMap.get(Number(p.id));
      const regularPrice = Number(p.price);
      if (!flash || flash.flashPrice >= regularPrice) return p;
      return {
        ...p,
        price: flash.flashPrice,
        compare_at_price: p.compare_at_price && Number(p.compare_at_price) > regularPrice ? Number(p.compare_at_price) : regularPrice,
        is_flash_sale: true,
        flash_campaign_title: flash.campaignTitle,
        flash_ends_at: flash.endsAt,
        flash_remaining: Math.max(0, flash.flashStock - flash.soldCount)
      };
    });
  } catch {
    return products;
  }
}

router.get('/categories', async (_req, res, next) => {
  try {
    const [rows] = await getDb().query('SELECT id,name,slug,description,image_url FROM categories ORDER BY name');
    res.json(rows);
  } catch (error) { next(error); }
});

router.get('/shops', async (_req, res, next) => {
  try {
    const [rows] = await getDb().query(`
      SELECT s.id, s.name, s.slug, s.description, s.logo_url, s.shipping_policy, s.return_policy,
             COUNT(DISTINCT p.id) AS product_count,
             COALESCE(ROUND(AVG(r.rating), 1), 0) AS rating,
             COUNT(DISTINCT r.id) AS review_count
      FROM shops s
      LEFT JOIN products p ON p.shop_id = s.id AND p.status = 'active'
      LEFT JOIN reviews r ON r.product_id = p.id
      WHERE s.status = 'active'
      GROUP BY s.id
      ORDER BY product_count DESC, s.created_at DESC
    `);
    res.json(rows);
  } catch (error) { next(error); }
});

router.get('/shops/:slug', async (req, res, next) => {
  try {
    const db = getDb();
    const [shops] = await db.query(`
      SELECT s.id, s.name, s.slug, s.description, s.logo_url, s.shipping_policy, s.return_policy,
             COALESCE(ROUND(AVG(r.rating), 1), 0) AS rating,
             COUNT(DISTINCT r.id) AS review_count
      FROM shops s
      LEFT JOIN products p ON p.shop_id = s.id AND p.status = 'active'
      LEFT JOIN reviews r ON r.product_id = p.id
      WHERE s.slug = ? AND s.status = 'active'
      GROUP BY s.id
    `, [req.params.slug]);
    if (!shops.length) return res.status(404).json({ message: 'Shop not found.' });

    const [rawProducts] = await db.query(`
      SELECT p.*, c.name AS category_name, s.name AS shop_name, s.slug AS shop_slug,
             COALESCE(rv.rating, 0) AS rating, COALESCE(rv.review_count, 0) AS review_count
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      JOIN shops s ON s.id = p.shop_id
      LEFT JOIN (SELECT product_id, AVG(rating) AS rating, COUNT(*) AS review_count FROM reviews GROUP BY product_id) rv ON rv.product_id = p.id
      WHERE p.shop_id = ? AND p.status = 'active'
      ORDER BY p.created_at DESC
    `, [shops[0].id]);

    const products = await attachActiveFlashPrices(db, rawProducts);

    const [reviews] = await db.query(`
      SELECT r.id, r.product_id, p.title AS product_title, r.rating, r.title, r.body, r.sentiment, r.created_at, u.full_name
      FROM reviews r
      JOIN products p ON p.id = r.product_id
      JOIN users u ON u.id = r.user_id
      WHERE p.shop_id = ?
      ORDER BY r.created_at DESC
      LIMIT 50
    `, [shops[0].id]);

    res.json({ shop: shops[0], products, reviews });
  } catch (error) { next(error); }
});

router.get('/products', async (req, res, next) => {
  try {
    const db = getDb();
    const { q = '', category = '', shop = '', minPrice, maxPrice, sort = 'featured', page = 1, limit = 24 } = req.query;
    const where = ["p.status='active'", "s.status='active'"];
    const params = [];
    if (q) { where.push('(p.title LIKE ? OR p.description LIKE ? OR p.tags_json LIKE ? OR s.name LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`); }
    if (category) { where.push('c.slug=?'); params.push(category); }
    if (shop) { where.push('(s.slug=? OR s.id=?)'); params.push(shop, shop); }
    if (minPrice !== undefined && minPrice !== '') { where.push('p.price>=?'); params.push(Number(minPrice)); }
    if (maxPrice !== undefined && maxPrice !== '') { where.push('p.price<=?'); params.push(Number(maxPrice)); }
    const orderBy = ({ newest: 'p.created_at DESC', price_low: 'p.price ASC', price_high: 'p.price DESC', popular: 'rv.review_count DESC,rv.rating DESC', featured: 'p.created_at DESC' })[sort] || 'p.created_at DESC';
    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(60, Math.max(1, Number(limit) || 24));
    const clause = where.join(' AND ');
    const [rows] = await db.query(`SELECT p.id,p.title,p.slug,p.description,p.price,p.compare_at_price,p.currency,p.stock,p.image_url,p.images_json,p.attributes_json,p.created_at,
      c.name AS category_name,c.slug AS category_slug,s.id AS shop_id,s.name AS shop_name,s.slug AS shop_slug,
      COALESCE(rv.rating,0) AS rating,COALESCE(rv.review_count,0) AS review_count
      FROM products p JOIN shops s ON s.id=p.shop_id LEFT JOIN categories c ON c.id=p.category_id
      LEFT JOIN (SELECT product_id,AVG(rating) AS rating,COUNT(*) AS review_count FROM reviews GROUP BY product_id) rv ON rv.product_id=p.id WHERE ${clause}
      ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [...params, pageSize, (pageNum - 1) * pageSize]);
    const [[count]] = await db.query(`SELECT COUNT(*) AS total FROM products p JOIN shops s ON s.id=p.shop_id LEFT JOIN categories c ON c.id=p.category_id WHERE ${clause}`, params);
    const enriched = await attachActiveFlashPrices(db, rows);
    res.json({ products: enriched, total: count.total, page: pageNum, pages: Math.ceil(count.total / pageSize) });
  } catch (error) { next(error); }
});

router.get('/products/:id', async (req, res, next) => {
  try {
    const db = getDb();
    const [rows] = await db.query(`SELECT p.*,c.name AS category_name,c.slug AS category_slug,s.id AS shop_id,s.name AS shop_name,s.slug AS shop_slug,s.description AS shop_description,
      COALESCE(rv.rating,0) AS rating,COALESCE(rv.review_count,0) AS review_count
      FROM products p JOIN shops s ON s.id=p.shop_id LEFT JOIN categories c ON c.id=p.category_id
      LEFT JOIN (SELECT product_id,AVG(rating) AS rating,COUNT(*) AS review_count FROM reviews GROUP BY product_id) rv ON rv.product_id=p.id WHERE p.id=? AND p.status='active'`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Product not found.' });
    const [enriched] = await attachActiveFlashPrices(db, rows);
    const [reviews] = await db.query(`SELECT r.id,r.rating,r.title,r.body,r.sentiment,r.created_at,u.full_name
      FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.product_id=? ORDER BY r.created_at DESC LIMIT 30`, [req.params.id]);
    res.json({ product: enriched, reviews });
  } catch (error) { next(error); }
});

router.post('/interactions', authRequired, async (req, res, next) => {
  try {
    const { productId, eventType, metadata = {} } = req.body;
    const allowed = ['view', 'search', 'wishlist', 'cart', 'purchase', 'compare'];
    if (!allowed.includes(eventType)) return res.status(400).json({ message: 'Unsupported interaction type.' });
    await getDb().query('INSERT INTO user_interactions (user_id,product_id,event_type,metadata_json) VALUES (?,?,?,?)', [req.user.id, productId || null, eventType, JSON.stringify(metadata)]);
    res.status(201).json({ message: 'Interaction saved.' });
  } catch (error) { next(error); }
});

export default router;