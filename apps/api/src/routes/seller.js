import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { getDb } from '../db.js';
import { authRequired, allowRoles } from '../middleware/auth.js';
import { sendMail } from '../services/mail.js';
import { ensureFlashSaleTables } from './admin.js';

const router = Router();
router.use(authRequired, allowRoles('seller'));

async function getOwnedShop(userId) {
  const [rows] = await getDb().query('SELECT * FROM shops WHERE owner_user_id=? LIMIT 1', [userId]);
  return rows[0] || null;
}

router.post('/upload', async (req, res, next) => {
  try {
    const { dataUrl, fileName = 'image.png' } = req.body;
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      return res.status(400).json({ message: 'Please select a valid image file.' });
    }
    const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return res.status(400).json({ message: 'Invalid image format.' });

    const extRaw = match[1].toLowerCase().replace('jpeg', 'jpg');
    const fileExt = path.extname(fileName).replace('.', '').toLowerCase();
    const ext = ['jpg', 'png', 'webp', 'gif', 'avif'].includes(extRaw)
      ? extRaw
      : (['jpg', 'png', 'webp', 'gif', 'avif'].includes(fileExt) ? fileExt : 'png');
    const buffer = Buffer.from(match[2], 'base64');

    const uploadsDir = path.resolve('uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const safeBase = path.parse(fileName).name.replace(/[^a-z0-9]/gi, '-').toLowerCase().slice(0, 24) || 'img';
    const rand = Math.random().toString(36).slice(2, 7);
    const finalName = `${safeBase}-${Date.now()}-${rand}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, finalName), buffer);

    res.status(201).json({ url: `/uploads/${finalName}` });
  } catch (error) {
    next(error);
  }
});

router.get('/shop', async (req, res, next) => {
  try { res.json({ shop: await getOwnedShop(req.user.id) }); } catch (error) { next(error); }
});

router.post('/shop', async (req, res, next) => {
  try {
    if (await getOwnedShop(req.user.id)) return res.status(409).json({ message: 'You already have a shop.' });
    const { name, description, logoUrl, supportEmail } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: 'Shop name is required.' });
    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + req.user.id;
    const [result] = await getDb().query(
      "INSERT INTO shops (owner_user_id,name,slug,description,logo_url,support_email,status) VALUES (?,?,?,?,?,?,'pending')",
      [req.user.id, name.trim(), slug, description || null, logoUrl || null, supportEmail || null]
    );
    res.status(201).json({ message: 'Shop submitted for admin approval.', shopId: result.insertId, status: 'pending' });
  } catch (error) { next(error); }
});

router.put('/shop', async (req, res, next) => {
  try {
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.status(404).json({ message: 'Create your shop first.' });
    await getDb().query(
      'UPDATE shops SET name=?,description=?,logo_url=?,support_email=?,shipping_policy=?,return_policy=? WHERE id=?',
      [
        req.body.name || shop.name,
        req.body.description ?? shop.description,
        req.body.logoUrl !== undefined ? req.body.logoUrl : shop.logo_url,
        req.body.supportEmail ?? shop.support_email,
        req.body.shippingPolicy ?? shop.shipping_policy,
        req.body.returnPolicy ?? shop.return_policy,
        shop.id
      ]
    );
    res.json({ message: 'Shop profile updated.' });
  } catch (error) { next(error); }
});

router.get('/dashboard', async (req, res, next) => {
  try {
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.json({ shop: null, stats: { products: 0, orders: 0, revenue: 0, pendingOrders: 0 } });
    const [[products]] = await getDb().query('SELECT COUNT(*) AS total FROM products WHERE shop_id=?', [shop.id]);
    const [[orders]] = await getDb().query('SELECT COUNT(DISTINCT order_id) AS total FROM order_items WHERE shop_id=?', [shop.id]);
    const [[revenue]] = await getDb().query(
      "SELECT COALESCE(SUM(oi.unit_price*oi.quantity),0) AS total FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE oi.shop_id=? AND o.payment_status IN ('demo_paid','paid')",
      [shop.id]
    );
    const [[pending]] = await getDb().query("SELECT COUNT(*) AS total FROM order_items WHERE shop_id=? AND status IN ('placed','processing')", [shop.id]);
    res.json({
      shop,
      stats: { products: products.total, orders: orders.total, revenue: Number(revenue.total), pendingOrders: pending.total }
    });
  } catch (error) { next(error); }
});

router.get('/products', async (req, res, next) => {
  try {
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.json([]);
    const [rows] = await getDb().query(
      'SELECT p.*,c.name AS category_name FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.shop_id=? ORDER BY p.created_at DESC',
      [shop.id]
    );
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/products', async (req, res, next) => {
  try {
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.status(400).json({ message: 'Create a shop before adding products.' });
    const { title, description, price, stock = 0, categoryId, imageUrl, images = [], attributes = {} } = req.body;
    if (!title?.trim() || Number(price) <= 0) return res.status(400).json({ message: 'Product title and a valid price are required.' });

    const gallery = [...new Set([imageUrl, ...(Array.isArray(images) ? images : [])].filter(Boolean))].slice(0, 8);
    const coverImage = gallery[0] || '/assets/products/summer-dress.webp';

    const slug = title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);
    const [result] = await getDb().query(
      "INSERT INTO products (shop_id,category_id,title,slug,description,price,currency,stock,status,image_url,images_json,attributes_json,tags_json) VALUES (?,?,?,?,?,?,'BDT',?,'active',?,?,?,?)",
      [shop.id, categoryId || null, title.trim(), slug, description || '', Number(price), Math.max(0, Number(stock) || 0), coverImage, JSON.stringify(gallery), JSON.stringify(attributes), JSON.stringify([])]
    );
    res.status(201).json({ message: 'Product created.', productId: result.insertId });
  } catch (error) { next(error); }
});

router.put('/products/:id', async (req, res, next) => {
  try {
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.status(404).json({ message: 'Shop not found.' });
    const { title, description, price, stock, categoryId, imageUrl, images, status, attributes = {} } = req.body;

    const hasImages = Array.isArray(images);
    const gallery = hasImages ? [...new Set([imageUrl, ...images].filter(Boolean))].slice(0, 8) : null;
    const coverImage = gallery ? (gallery[0] || imageUrl || null) : (imageUrl ?? null);

    const [result] = await getDb().query(
      'UPDATE products SET title=COALESCE(?,title),description=COALESCE(?,description),price=COALESCE(?,price),stock=COALESCE(?,stock),category_id=COALESCE(?,category_id),image_url=COALESCE(?,image_url),images_json=COALESCE(?,images_json),status=COALESCE(?,status),attributes_json=COALESCE(?,attributes_json) WHERE id=? AND shop_id=?',
      [title || null, description ?? null, price ?? null, stock ?? null, (categoryId || null), coverImage, gallery ? JSON.stringify(gallery) : null, status ?? null, req.body.attributes ? JSON.stringify(attributes) : null, req.params.id, shop.id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Product not found in your shop.' });
    res.json({ message: 'Product updated.' });
  } catch (error) { next(error); }
});

router.delete('/products/:id', async (req, res, next) => {
  try {
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.status(404).json({ message: 'Shop not found.' });
    const [result] = await getDb().query("UPDATE products SET status='archived' WHERE id=? AND shop_id=?", [req.params.id, shop.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Product not found.' });
    res.json({ message: 'Product archived.' });
  } catch (error) { next(error); }
});

// Seller Flash Sale Campaigns & Nomination
router.get('/flash-sales', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureFlashSaleTables(db);
    const shop = await getOwnedShop(req.user.id);
    const [campaigns] = await db.query(
      "SELECT * FROM flash_sale_campaigns WHERE status = 'active' AND ends_at > NOW() ORDER BY ends_at ASC"
    );
    if (!shop) return res.json({ campaigns, nominations: [] });

    const [nominations] = await db.query(`
      SELECT fsi.*,
             fsc.title AS campaign_title,
             fsc.starts_at,
             fsc.ends_at,
             p.title AS product_title,
             p.price AS original_price,
             p.image_url
      FROM flash_sale_items fsi
      JOIN flash_sale_campaigns fsc ON fsc.id = fsi.campaign_id
      JOIN products p ON p.id = fsi.product_id
      WHERE fsi.shop_id = ?
      ORDER BY fsi.id DESC
    `, [shop.id]);

    res.json({ campaigns, nominations });
  } catch (error) {
    next(error);
  }
});

router.post('/flash-sales/nominate', async (req, res, next) => {
  try {
    const db = getDb();
    await ensureFlashSaleTables(db);
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.status(404).json({ message: 'Create your shop first.' });

    const { campaignId, productId, flashPrice, flashStock } = req.body || {};
    const priceNum = Number(flashPrice);
    const stockNum = Math.max(1, Number(flashStock) || 1);

    if (!campaignId || !productId || priceNum <= 0) {
      return res.status(400).json({ message: 'Campaign, product, and valid flash price are required.' });
    }

    const [[campaign]] = await db.query(
      "SELECT * FROM flash_sale_campaigns WHERE id = ? AND status = 'active' AND ends_at > NOW() LIMIT 1",
      [campaignId]
    );
    if (!campaign) {
      return res.status(400).json({ message: 'Selected flash sale campaign is not active.' });
    }

    const [[product]] = await db.query(
      "SELECT * FROM products WHERE id = ? AND shop_id = ? AND status = 'active' LIMIT 1",
      [productId, shop.id]
    );
    if (!product) {
      return res.status(404).json({ message: 'Product not found in your shop.' });
    }

    if (priceNum >= Number(product.price)) {
      return res.status(400).json({ message: `Flash price (৳${priceNum}) must be lower than regular price (৳${product.price}).` });
    }
    if (stockNum > Number(product.stock)) {
      return res.status(400).json({ message: `Flash stock (${stockNum}) cannot exceed available product stock (${product.stock}).` });
    }

    await db.query(`
      INSERT INTO flash_sale_items (campaign_id, product_id, shop_id, flash_price, flash_stock, approval_status)
      VALUES (?, ?, ?, ?, ?, 'pending')
      ON DUPLICATE KEY UPDATE
        flash_price = VALUES(flash_price),
        flash_stock = VALUES(flash_stock),
        approval_status = 'pending'
    `, [campaign.id, product.id, shop.id, priceNum, stockNum]);

    res.status(201).json({ message: 'Product nominated for Flash Sale! Waiting for Admin approval.' });
  } catch (error) {
    next(error);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.json([]);
    const [rows] = await getDb().query(`SELECT oi.id AS order_item_id,oi.order_id,oi.product_title,oi.product_image,oi.unit_price,oi.quantity,oi.status,
      o.order_number,o.placed_at,o.payment_status,o.payment_method,u.full_name AS customer_name,u.phone AS customer_phone
      FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN users u ON u.id=o.user_id WHERE oi.shop_id=? ORDER BY o.placed_at DESC`, [shop.id]);
    res.json(rows);
  } catch (error) { next(error); }
});

router.patch('/orders/:itemId/status', async (req, res, next) => {
  try {
    const shop = await getOwnedShop(req.user.id);
    if (!shop) return res.status(404).json({ message: 'Shop not found.' });
    const status = String(req.body.status || '');
    if (!['processing', 'shipped', 'delivered', 'cancelled'].includes(status)) return res.status(400).json({ message: 'Invalid order status.' });
    const db = getDb();
    const [items] = await db.query('SELECT id,order_id,product_id,quantity,status FROM order_items WHERE id=? AND shop_id=?', [req.params.itemId, shop.id]);
    if (!items.length) return res.status(404).json({ message: 'Order item not found.' });
    const item = items[0];
    if (item.status === 'cancelled' && status !== 'cancelled') return res.status(409).json({ message: 'A cancelled order item cannot be reopened.' });
    if (status === 'cancelled' && item.status !== 'cancelled' && item.product_id) {
      await db.query('UPDATE products SET stock=stock+? WHERE id=?', [item.quantity, item.product_id]);
      await db.query('INSERT INTO inventory_transactions (product_id,quantity_change,reason,reference_id) VALUES (?,?,?,?)', [item.product_id, item.quantity, 'order item cancelled', item.order_id]);
    }
    await db.query('UPDATE order_items SET status=? WHERE id=? AND shop_id=?', [status, req.params.itemId, shop.id]);
    const [states] = await db.query('SELECT status FROM order_items WHERE order_id=?', [item.order_id]);
    const values = states.map(x => x.status);
    let orderStatus = 'placed';
    if (values.length && values.every(x => x === 'delivered')) orderStatus = 'delivered';
    else if (values.length && values.every(x => x === 'cancelled')) orderStatus = 'cancelled';
    else if (values.some(x => x === 'shipped')) orderStatus = 'shipped';
    else if (values.some(x => x === 'processing')) orderStatus = 'processing';
    await db.query('UPDATE orders SET status=? WHERE id=?', [orderStatus, item.order_id]);
    try {
      const [[customer]] = await db.query('SELECT u.email,u.full_name,o.order_number FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?', [item.order_id]);
      if (customer?.email) await sendMail({ to: customer.email, subject: `Update for order ${customer.order_number}`, text: `Hi ${customer.full_name}, your order item status is now ${status}. You can see the latest status in your ShopSense account.` });
    } catch (mailError) { console.warn('Order status email was not sent:', mailError.message); }
    res.json({ message: 'Order status updated.', orderStatus });
  } catch (error) { next(error); }
});

export default router;