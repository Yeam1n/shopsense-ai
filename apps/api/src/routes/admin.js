import { Router } from 'express';
import { getDb } from '../db.js';
import { authRequired, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(authRequired, allowRoles('admin'));

let flashSchemaPromise = null;
export async function ensureFlashSaleTables(db = getDb()) {
  if (!flashSchemaPromise) {
    flashSchemaPromise = (async () => {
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
          UNIQUE KEY uq_campaign_product (campaign_id, product_id),
          INDEX idx_flash_campaign (campaign_id),
          INDEX idx_flash_approval (approval_status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    })().catch(err => {
      flashSchemaPromise = null;
      throw err;
    });
  }
  return flashSchemaPromise;
}

router.get('/overview', async (_req, res, next) => {
  try {
    const db = getDb();
    const [[users]] = await db.query('SELECT COUNT(*) AS total FROM users');
    const [[sellers]] = await db.query("SELECT COUNT(*) AS total FROM users WHERE role='seller'");
    const [[shops]] = await db.query('SELECT COUNT(*) AS total FROM shops');
    const [[products]] = await db.query('SELECT COUNT(*) AS total FROM products');
    const [[orders]] = await db.query('SELECT COUNT(*) AS total FROM orders');
    const [[revenue]] = await db.query("SELECT COALESCE(SUM(total),0) AS total FROM orders WHERE payment_status IN ('paid','demo_paid')");
    const [[handoffs]] = await db.query("SELECT COUNT(*) AS total FROM support_handoffs WHERE status='pending'");
    res.json({
      users: users.total,
      sellers: sellers.total,
      shops: shops.total,
      products: products.total,
      orders: orders.total,
      revenue: Number(revenue.total),
      pendingHandoffs: handoffs.total
    });
  } catch (error) {
    next(error);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const [rows] = await getDb().query(
      'SELECT id,full_name,email,phone,role,email_verified,status,created_at FROM users ORDER BY created_at DESC LIMIT 300'
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['active', 'suspended'].includes(status)) return res.status(400).json({ message: 'Invalid status.' });
    await getDb().query("UPDATE users SET status=? WHERE id=? AND role<>'admin'", [status, req.params.id]);
    res.json({ message: 'User status updated.' });
  } catch (error) {
    next(error);
  }
});

router.get('/shops', async (_req, res, next) => {
  try {
    const [rows] = await getDb().query(
      'SELECT s.*,u.full_name AS owner_name,u.email AS owner_email FROM shops s JOIN users u ON u.id=s.owner_user_id ORDER BY s.created_at DESC'
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.patch('/shops/:id/status', async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['active', 'pending', 'suspended'].includes(status)) return res.status(400).json({ message: 'Invalid shop status.' });
    await getDb().query('UPDATE shops SET status=? WHERE id=?', [status, req.params.id]);
    res.json({ message: 'Shop status updated.' });
  } catch (error) {
    next(error);
  }
});

router.get('/products', async (_req, res, next) => {
  try {
    const [rows] = await getDb().query(
      'SELECT p.id,p.title,p.price,p.stock,p.status,s.name AS shop_name FROM products p JOIN shops s ON s.id=p.shop_id ORDER BY p.created_at DESC LIMIT 300'
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.patch('/products/:id/status', async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['active', 'archived', 'suspended'].includes(status)) return res.status(400).json({ message: 'Invalid product status.' });
    await getDb().query('UPDATE products SET status=? WHERE id=?', [status, req.params.id]);
    res.json({ message: 'Product status updated.' });
  } catch (error) {
    next(error);
  }
});

router.post('/categories', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Category name is required.' });
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    await getDb().query('INSERT INTO categories (name,slug,description) VALUES (?,?,?)', [name, slug, req.body.description || null]);
    res.status(201).json({ message: 'Category created.' });
  } catch (error) {
    next(error);
  }
});

// Flash Sale Campaigns & Seller Nominations (Admin)
router.get('/flash-sales', async (_req, res, next) => {
  try {
    const db = getDb();
    await ensureFlashSaleTables(db);
    const [campaigns] = await db.query('SELECT * FROM flash_sale_campaigns ORDER BY id DESC');
    const [items] = await db.query(`
      SELECT fsi.*,
             fsc.title AS campaign_title,
             fsc.starts_at,
             fsc.ends_at,
             p.title AS product_title,
             p.price AS original_price,
             p.stock AS product_stock,
             p.image_url,
             s.name AS shop_name
      FROM flash_sale_items fsi
      JOIN flash_sale_campaigns fsc ON fsc.id = fsi.campaign_id
      JOIN products p ON p.id = fsi.product_id
      JOIN shops s ON s.id = fsi.shop_id
      ORDER BY (fsi.approval_status = 'pending') DESC, fsi.id DESC
    `);
    res.json({ campaigns, items });
  } catch (error) {
    next(error);
  }
});

router.post('/flash-sales', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureFlashSaleTables(db);
    const { title, startsAt, endsAt, status = 'active' } = req.body || {};
    if (!title?.trim() || !startsAt || !endsAt) {
      return res.status(400).json({ message: 'Campaign title, start time, and end time are required.' });
    }
    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      return res.status(400).json({ message: 'End time must be later than start time.' });
    }
    const safeStatus = ['active', 'inactive', 'ended'].includes(status) ? status : 'active';
    const [result] = await db.query(
      'INSERT INTO flash_sale_campaigns (title, starts_at, ends_at, status) VALUES (?, ?, ?, ?)',
      [title.trim(), startDate, endDate, safeStatus]
    );
    res.status(201).json({ id: result.insertId, message: 'Flash sale campaign created.' });
  } catch (error) {
    next(error);
  }
});

router.patch('/flash-sales/:id/status', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureFlashSaleTables(db);
    const status = String(req.body?.status || '');
    if (!['active', 'inactive', 'ended'].includes(status)) {
      return res.status(400).json({ message: 'Invalid campaign status.' });
    }
    await db.query('UPDATE flash_sale_campaigns SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: 'Campaign status updated.' });
  } catch (error) {
    next(error);
  }
});

router.patch('/flash-sales/items/:id', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureFlashSaleTables(db);
    const approval = String(req.body?.approvalStatus || '');
    if (!['approved', 'rejected', 'pending'].includes(approval)) {
      return res.status(400).json({ message: 'Invalid approval status.' });
    }
    const [result] = await db.query(
      'UPDATE flash_sale_items SET approval_status = ? WHERE id = ?',
      [approval, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Flash sale item not found.' });
    res.json({ message: `Flash sale item ${approval}.` });
  } catch (error) {
    next(error);
  }
});

export default router;