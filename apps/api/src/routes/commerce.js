import { Router } from 'express';
import { getDb } from '../db.js';
import { getShippingOptions } from '../services/shipping.js';

const router = Router();

let commerceFlashSchemaPromise = null;
async function ensureFlashTables(db = getDb()) {
  if (!commerceFlashSchemaPromise) {
    commerceFlashSchemaPromise = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS flash_sale_campaigns (
          id INT AUTO_INCREMENT PRIMARY KEY,
          title VARCHAR(160) NOT NULL,
          starts_at DATETIME NOT NULL,
          ends_at DATETIME NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'active',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS flash_sale_items (
          id INT AUTO_INCREMENT PRIMARY KEY,
          campaign_id INT NOT NULL,
          product_id INT NOT NULL,
          shop_id INT NOT NULL,
          flash_price DECIMAL(12,2) NOT NULL,
          flash_stock INT NOT NULL DEFAULT 10,
          sold_count INT NOT NULL DEFAULT 0,
          approval_status VARCHAR(20) NOT NULL DEFAULT 'pending',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uq_campaign_product (campaign_id, product_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    })().catch(err => {
      commerceFlashSchemaPromise = null;
      throw err;
    });
  }
  return commerceFlashSchemaPromise;
}

router.get('/shipping/options', (req, res) => {
  const city = String(req.query.city || 'Dhaka').trim();
  res.json({ city, currency: 'BDT', estimate_only: true, options: getShippingOptions(city) });
});

router.get('/flash-sales/active', async (_req, res, next) => {
  try {
    const db = getDb();
    await ensureFlashTables(db);

    const [campaigns] = await db.query(
      "SELECT * FROM flash_sale_campaigns WHERE status = 'active' AND starts_at <= NOW() AND ends_at > NOW() ORDER BY ends_at ASC"
    );

    if (!campaigns.length) {
      return res.json({ campaign: null, items: [] });
    }

    const activeCampaign = campaigns[0];
    const [items] = await db.query(`
      SELECT fsi.id AS flash_item_id,
             fsi.campaign_id,
             fsi.product_id,
             fsi.flash_price,
             fsi.flash_stock,
             fsi.sold_count,
             p.title,
             p.slug,
             p.image_url,
             p.stock AS product_stock,
             p.price AS regular_price,
             s.name AS shop_name,
             s.slug AS shop_slug
      FROM flash_sale_items fsi
      JOIN products p ON p.id = fsi.product_id
      JOIN shops s ON s.id = fsi.shop_id
      WHERE fsi.campaign_id = ?
        AND fsi.approval_status = 'approved'
        AND p.status = 'active'
        AND s.status = 'active'
        AND fsi.sold_count < fsi.flash_stock
      ORDER BY fsi.id DESC
      LIMIT 8
    `, [activeCampaign.id]);

    const mapped = items.map(row => ({
      ...row,
      id: row.product_id,
      price: Number(row.flash_price),
      compare_at_price: Number(row.regular_price)
    }));

    res.json({
      campaign: activeCampaign,
      items: mapped
    });
  } catch (error) {
    next(error);
  }
});

router.post('/newsletter', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    await getDb().query('INSERT IGNORE INTO newsletter_subscribers (email) VALUES (?)', [email]);
    res.status(201).json({ message: 'Thanks for subscribing to Luminae updates.' });
  } catch (error) { next(error); }
});

export default router;