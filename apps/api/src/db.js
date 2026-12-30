import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
dotenv.config();

const here = path.dirname(fileURLToPath(import.meta.url));
const dbName = (process.env.DB_NAME || 'shopsense_ai').replace(/[^a-zA-Z0-9_]/g, '');
let pool;

export function getDb() {
  if (!pool) throw new Error('Database is not initialised. Start the API after starting XAMPP MySQL.');
  return pool;
}

export async function initDatabase() {
  const config = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    charset: 'utf8mb4'
  };
  const bootstrap = await mysql.createConnection(config);
  await bootstrap.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await bootstrap.end();

  pool = mysql.createPool({
    ...config,
    database: dbName,
    waitForConnections: true,
    connectionLimit: 12,
    queueLimit: 0,
    decimalNumbers: true,
    namedPlaceholders: false
  });

  const schema = fs.readFileSync(path.join(here, '../database/schema.sql'), 'utf8');
  const statements = schema.split(';').map(s => s.trim()).filter(Boolean);
  for (const statement of statements) await pool.query(statement);
  await runSafeMigrations();
  await seedDemoData();
  console.log(`MySQL database ready: ${dbName}`);
}

async function runSafeMigrations() {
  const columns = [
    ['cart_items', 'variant_json', 'JSON NULL'],
    ['order_items', 'variant_json', 'JSON NULL'],
    ['orders', 'shipping_method', "VARCHAR(40) NOT NULL DEFAULT 'standard'"],
    ['orders', 'shipping_company', 'VARCHAR(80) NULL'],
    ['orders', 'shipping_insurance_fee', 'DECIMAL(12,2) NOT NULL DEFAULT 0'],
    ['orders', 'delivery_estimate', 'VARCHAR(80) NULL'],
    ['password_reset_tokens', 'new_password_hash', 'VARCHAR(255) NULL']
  ];
  for (const [table, column, definition] of columns) {
    const [found] = await pool.query('SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', [table, column]);
    if (!found.length) await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'subscribed',
    subscribed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

async function seedDemoData() {
  const db = getDb();
  const accounts = [
    { name: 'ShopSense Administrator', email: 'admin@shopsense.local', role: 'admin', password: process.env.DEMO_ADMIN_PASSWORD || 'Admin@12345' },
    { name: 'Luminae Store Owner', email: 'seller@shopsense.local', role: 'seller', password: process.env.DEMO_SELLER_PASSWORD || 'Seller@12345' },
    { name: 'Demo Customer', email: 'customer@shopsense.local', role: 'customer', password: process.env.DEMO_CUSTOMER_PASSWORD || 'Customer@12345' }
  ];
  for (const account of accounts) {
    const [rows] = await db.query('SELECT id FROM users WHERE email = ?', [account.email]);
    if (!rows.length) {
      const hash = await bcrypt.hash(account.password, 12);
      await db.query('INSERT INTO users (full_name,email,password_hash,role,email_verified,status) VALUES (?,?,?,?,1,\'active\')', [account.name, account.email, hash, account.role]);
    }
  }
  const [[seller]] = await db.query('SELECT id FROM users WHERE email = ?', ['seller@shopsense.local']);
  const [[shop]] = await db.query('SELECT id FROM shops WHERE slug = ?', ['luminae-demo-store']);
  let shopId = shop?.id;
  if (!shopId) {
    const [result] = await db.query('INSERT INTO shops (owner_user_id,name,slug,description,status,shipping_policy,return_policy) VALUES (?,?,?,?,?,?,?)', [seller.id, 'Luminae Store', 'luminae-demo-store', 'Curated fashion, lifestyle and electronics from the Luminae team.', 'active', 'Standard delivery usually takes 2–5 business days. Delivery fees are shown at checkout.', 'Unused products can be returned within 7 days with original packaging. Contact the shop for return approval.']);
    shopId = result.insertId;
  }

  const categories = [
    ['Fashion & Clothing', 'fashion-clothing', '/assets/products/summer-dress.webp'],
    ['Shoes & Footwear', 'shoes-footwear', '/assets/banners/new-balance.jpg'],
    ['Sports & Outdoor', 'sports-outdoor', '/assets/banners/barca.jpg'],
    ['Electronics', 'electronics', '/assets/products/iphone.webp'],
    ['Computers & Gaming', 'computers-gaming', '/assets/banners/gpu.jpg'],
    ['Bags & Luggage', 'bags-luggage', '/assets/products/camera.webp'],
    ['Watches & Jewelry', 'watches-jewelry', '/assets/products/phone-angle.webp'],
    ['Accessories', 'accessories', '/assets/products/camera.webp'],
    ['Beauty & Care', 'beauty-care', '/assets/products/green-dress.webp'],
    ['Home & Living', 'home-living', '/assets/products/printed-dress.webp'],
    ['Baby & Kids', 'baby-kids', '/assets/products/floral-dress.webp'],
    ['Groceries & Daily Needs', 'groceries-daily', '/assets/products/printed-dress.webp']
  ];
  for (const [name, slug, image] of categories) {
    await db.query('INSERT IGNORE INTO categories (name,slug,image_url) VALUES (?,?,?)', [name, slug, image]);
  }

  const [categoryRows] = await db.query('SELECT id,slug FROM categories');
  const cat = Object.fromEntries(categoryRows.map(c => [c.slug, c.id]));
  const products = [
    ['Summer Linen Midi Dress','summer-linen-midi-dress','Lightweight breathable linen dress for everyday summer styling.',2490,3290,34,'/assets/products/summer-dress.webp','fashion-clothing',{color:'Sage green',material:'Linen blend',fit:'Regular',occasion:'Casual'}],
    ['Floral Print Day Dress','floral-print-day-dress','A relaxed floral dress with a flattering silhouette and soft fabric.',2190,2790,21,'/assets/products/floral-dress.webp','fashion-clothing',{color:'Multicolor',material:'Cotton blend',fit:'Relaxed'}],
    ['Pink Occasion Dress','pink-occasion-dress','A statement pink outfit for parties and special occasions.',2890,3590,16,'/assets/products/pink-dress.webp','fashion-clothing',{color:'Pink',material:'Polyester blend',fit:'Regular'}],
    ['Blue Pattern Dress','blue-pattern-dress','A comfortable patterned dress designed for versatile everyday wear.',1990,2490,27,'/assets/products/blue-dress.webp','fashion-clothing',{color:'Blue',material:'Cotton',fit:'Regular'}],
    ['Samsung Galaxy S24 Ultra','samsung-galaxy-s24-ultra','Premium smartphone with a vivid display, advanced camera and all-day battery.',119990,129990,8,'/assets/products/iphone.webp','electronics',{brand:'Samsung',color:'Titanium',storage:'256 GB',display:'6.8 inch'}],
    ['Luminae Mirrorless Camera','luminae-mirrorless-camera','Compact mirrorless camera for creators, travel and everyday photography.',58900,64900,6,'/assets/products/camera.webp','electronics',{brand:'Luminae',sensor:'APS-C',video:'4K',connectivity:'Wi-Fi'}],
    ['Everyday Printed Kurti','everyday-printed-kurti','Soft printed kurti with a comfortable fit and easy-care fabric.',1590,1990,40,'/assets/products/printed-dress.webp','fashion-clothing',{color:'Coral',material:'Cotton blend',fit:'Comfort'}],
    ['Minimal Striped Shirt','minimal-striped-shirt','A timeless striped shirt that pairs with casual and smart outfits.',1790,2290,25,'/assets/products/striped-dress.webp','fashion-clothing',{color:'Blue and white',material:'Cotton',fit:'Regular'}],
    ['Compact Phone Camera Kit','compact-phone-camera-kit','A compact creator kit for clear photos and everyday content.',3990,4590,15,'/assets/products/phone-angle.webp','accessories',{compatibility:'Universal',use:'Photography'}],
    ['Wireless Lifestyle Bundle','wireless-lifestyle-bundle','A curated everyday tech bundle for work, travel and entertainment.',6990,7990,12,'/assets/products/phone-back.webp','electronics',{connectivity:'Bluetooth',use:'Everyday'}]
  ];
  for (const p of products) {
    await db.query('INSERT IGNORE INTO products (shop_id,category_id,title,slug,description,price,compare_at_price,currency,stock,status,image_url,images_json,attributes_json,tags_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [shopId, cat[p[7]], p[0], p[1], p[2], p[3], p[4], 'BDT', p[5], 'active', p[6], JSON.stringify([p[6]]), JSON.stringify(p[8]), JSON.stringify([p[7], 'featured'])]);
  }
}

export async function closeDatabase() {
  if (pool) await pool.end();
}