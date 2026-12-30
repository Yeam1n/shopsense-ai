import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb } from '../db.js';
import { authRequired, optionalAuth, allowRoles } from '../middleware/auth.js';

const router = Router();

export const SQUAD_TIERS = [
  { minMembers: 2, discountPct: 8 },
  { minMembers: 3, discountPct: 12 },
  { minMembers: 5, discountPct: 20 }
];

export function calcSquadDiscount(memberCount) {
  const n = Number(memberCount || 0);
  if (n >= 5) return 20;
  if (n >= 3) return 12;
  if (n >= 2) return 8;
  return 0;
}

let tablesReadyPromise = null;

export async function ensureSquadTables(db = getDb()) {
  if (!tablesReadyPromise) {
    tablesReadyPromise = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS squad_deals (
          id INT AUTO_INCREMENT PRIMARY KEY,
          code VARCHAR(24) NOT NULL UNIQUE,
          shop_id INT NOT NULL,
          creator_user_id INT NOT NULL,
          is_public TINYINT(1) NOT NULL DEFAULT 1,
          status ENUM('active','expired','cancelled') NOT NULL DEFAULT 'active',
          expires_at DATETIME NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_squad_shop_status (shop_id, status, expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
      await db.query(`
        CREATE TABLE IF NOT EXISTS squad_members (
          id INT AUTO_INCREMENT PRIMARY KEY,
          squad_id INT NOT NULL,
          user_id INT NOT NULL,
          joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uq_squad_user (squad_id, user_id),
          INDEX idx_member_user (user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    })().catch(err => {
      tablesReadyPromise = null;
      throw err;
    });
  }
  return tablesReadyPromise;
}

export async function getUserActiveSquadDiscounts(db, userId) {
  await ensureSquadTables(db);
  const [rows] = await db.query(
    `SELECT sd.id, sd.code, sd.shop_id, sd.expires_at, s.name AS shop_name, s.slug AS shop_slug,
            (SELECT COUNT(*) FROM squad_members sm2 WHERE sm2.squad_id = sd.id) AS member_count
     FROM squad_members sm
     JOIN squad_deals sd ON sd.id = sm.squad_id
     JOIN shops s ON s.id = sd.shop_id
     WHERE sm.user_id = ? AND sd.status = 'active' AND sd.expires_at > NOW()`,
    [userId]
  );

  const byShop = {};
  for (const row of rows) {
    const memberCount = Number(row.member_count || 0);
    const discountPct = calcSquadDiscount(memberCount);
    if (discountPct <= 0) continue;
    const prev = byShop[row.shop_id];
    if (!prev || discountPct > prev.discountPct) {
      byShop[row.shop_id] = {
        squadId: row.id,
        code: row.code,
        shopId: row.shop_id,
        shopName: row.shop_name,
        shopSlug: row.shop_slug,
        memberCount,
        discountPct,
        expiresAt: row.expires_at
      };
    }
  }
  return byShop;
}

async function buildSquadDetails(db, code, currentUserId = null) {
  await ensureSquadTables(db);
  const [[squad]] = await db.query(
    `SELECT sd.*, s.name AS shop_name, s.slug AS shop_slug, s.logo_url AS shop_logo, s.description AS shop_description
     FROM squad_deals sd
     JOIN shops s ON s.id = sd.shop_id
     WHERE sd.code = ? LIMIT 1`,
    [String(code || '').trim().toUpperCase()]
  );
  if (!squad) return null;

  const [members] = await db.query(
    `SELECT sm.user_id, sm.joined_at, u.full_name
     FROM squad_members sm
     JOIN users u ON u.id = sm.user_id
     WHERE sm.squad_id = ?
     ORDER BY sm.joined_at ASC`,
    [squad.id]
  );

  const isExpired = new Date(squad.expires_at).getTime() <= Date.now() || squad.status !== 'active';
  const memberCount = members.length;
  const discountPct = isExpired ? 0 : calcSquadDiscount(memberCount);
  const nextTier = SQUAD_TIERS.find(t => t.minMembers > memberCount) || null;
  const isMember = currentUserId ? members.some(m => Number(m.user_id) === Number(currentUserId)) : false;

  return {
    id: squad.id,
    code: squad.code,
    shopId: squad.shop_id,
    shopName: squad.shop_name,
    shopSlug: squad.shop_slug,
    shopLogo: squad.shop_logo,
    shopDescription: squad.shop_description,
    creatorUserId: squad.creator_user_id,
    isPublic: Boolean(squad.is_public),
    status: isExpired ? 'expired' : squad.status,
    isExpired,
    expiresAt: squad.expires_at,
    createdAt: squad.created_at,
    memberCount,
    maxMembers: 6,
    discountPct,
    tiers: SQUAD_TIERS,
    nextTier,
    isMember,
    members: members.map(m => ({
      userId: m.user_id,
      fullName: m.full_name,
      isHost: Number(m.user_id) === Number(squad.creator_user_id),
      joinedAt: m.joined_at
    }))
  };
}

router.get('/shop/:shopRef', optionalAuth, async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSquadTables(db);
    const ref = String(req.params.shopRef || '').trim();
    const [[shop]] = await db.query(
      "SELECT id, name, slug, logo_url FROM shops WHERE (slug = ? OR id = ?) AND status = 'active' LIMIT 1",
      [ref, Number(ref) || 0]
    );
    if (!shop) return res.status(404).json({ message: 'Shop not found.' });

    const [publicRows] = await db.query(
      `SELECT sd.id, sd.code, sd.expires_at, sd.creator_user_id, u.full_name AS host_name,
              COUNT(sm.id) AS member_count
       FROM squad_deals sd
       JOIN users u ON u.id = sd.creator_user_id
       LEFT JOIN squad_members sm ON sm.squad_id = sd.id
       WHERE sd.shop_id = ? AND sd.status = 'active' AND sd.is_public = 1 AND sd.expires_at > NOW()
       GROUP BY sd.id
       HAVING member_count < 6
       ORDER BY member_count DESC, sd.created_at DESC
       LIMIT 6`,
      [shop.id]
    );

    let mySquad = null;
    if (req.user?.id) {
      const [[mine]] = await db.query(
        `SELECT sd.code
         FROM squad_members sm
         JOIN squad_deals sd ON sd.id = sm.squad_id
         WHERE sm.user_id = ? AND sd.shop_id = ? AND sd.status = 'active' AND sd.expires_at > NOW()
         ORDER BY sd.created_at DESC LIMIT 1`,
        [req.user.id, shop.id]
      );
      if (mine?.code) mySquad = await buildSquadDetails(db, mine.code, req.user.id);
    }

    res.json({
      shop,
      tiers: SQUAD_TIERS,
      mySquad,
      publicSquads: publicRows.map(r => ({
        id: r.id,
        code: r.code,
        hostName: r.host_name,
        memberCount: Number(r.member_count || 0),
        maxMembers: 6,
        discountPct: calcSquadDiscount(r.member_count),
        expiresAt: r.expires_at
      }))
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:code', optionalAuth, async (req, res, next) => {
  try {
    const details = await buildSquadDetails(getDb(), req.params.code, req.user?.id || null);
    if (!details) return res.status(404).json({ message: 'Squad deal not found.' });
    res.json(details);
  } catch (error) {
    next(error);
  }
});

// নতুন SQUAD DEAL তৈরি অথবা একই শপে ওপেন পাবলিক স্কোয়াড থাকলে অটো-মার্জ (Customer Only)
router.post('/', authRequired, allowRoles('customer'), async (req, res, next) => {
  try {
    const db = getDb();
    await ensureSquadTables(db);
    const { shopId, shopSlug, isPublic = true, forceNew = false } = req.body || {};

    const [[shop]] = await db.query(
      "SELECT id, name, slug FROM shops WHERE (id = ? OR slug = ?) AND status = 'active' LIMIT 1",
      [Number(shopId) || 0, String(shopSlug || '')]
    );
    if (!shop) return res.status(404).json({ message: 'Shop not found.' });

    // ইউজার অলরেডি এই শপের অ্যাক্টিভ স্কোয়াডে থাকলে সেটাই রিটার্ন করবে
    const [[existing]] = await db.query(
      `SELECT sd.code
       FROM squad_members sm
       JOIN squad_deals sd ON sd.id = sm.squad_id
       WHERE sm.user_id = ? AND sd.shop_id = ? AND sd.status = 'active' AND sd.expires_at > NOW()
       LIMIT 1`,
      [req.user.id, shop.id]
    );
    if (existing?.code) {
      const squad = await buildSquadDetails(db, existing.code, req.user.id);
      return res.json({ message: 'Opened your active Squad Deal in this shop.', squad });
    }

    // এই শপে আগে থেকে কোনো ওপেন পাবলিক স্কোয়াড থাকলে (৬ জনের কম) অটোমেটিক সেটার সাথেই মার্জ করে দেবে
    if (isPublic && !forceNew) {
      const [[openPublic]] = await db.query(
        `SELECT sd.id, sd.code, COUNT(sm.id) AS member_count
         FROM squad_deals sd
         LEFT JOIN squad_members sm ON sm.squad_id = sd.id
         WHERE sd.shop_id = ? AND sd.status = 'active' AND sd.is_public = 1 AND sd.expires_at > NOW()
         GROUP BY sd.id
         HAVING member_count > 0 AND member_count < 6
         ORDER BY member_count DESC, sd.created_at ASC
         LIMIT 1`,
        [shop.id]
      );
      if (openPublic) {
        await db.query('INSERT IGNORE INTO squad_members (squad_id, user_id) VALUES (?, ?)', [openPublic.id, req.user.id]);
        const merged = await buildSquadDetails(db, openPublic.code, req.user.id);
        return res.json({
          message: merged.discountPct > 0
            ? `Matched into live Squad ${merged.code}! ${merged.discountPct}% OFF unlocked for ${shop.name}!`
            : `Joined live Squad ${merged.code}!`,
          squad: merged
        });
      }
    }

    const code = `SQD-${crypto.randomBytes(2).toString('hex').toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const [created] = await db.query(
      "INSERT INTO squad_deals (code, shop_id, creator_user_id, is_public, status, expires_at) VALUES (?, ?, ?, ?, 'active', ?)",
      [code, shop.id, req.user.id, isPublic ? 1 : 0, expiresAt]
    );
    await db.query('INSERT INTO squad_members (squad_id, user_id) VALUES (?, ?)', [created.insertId, req.user.id]);

    const squad = await buildSquadDetails(db, code, req.user.id);
    res.status(201).json({ message: 'Squad Deal created! Share the link with friends to unlock up to 20% OFF.', squad });
  } catch (error) {
    next(error);
  }
});

router.post('/:code/join', authRequired, allowRoles('customer'), async (req, res, next) => {
  try {
    const db = getDb();
    const details = await buildSquadDetails(db, req.params.code, req.user.id);
    if (!details) return res.status(404).json({ message: 'Squad Deal not found.' });
    if (details.isExpired) return res.status(410).json({ message: 'This Squad Deal has expired.' });
    if (details.isMember) return res.json({ message: 'You are already in this Squad Deal.', squad: details });
    if (details.memberCount >= details.maxMembers) {
      return res.status(409).json({ message: 'This Squad Deal is already full (6/6 members).' });
    }

    await db.query('INSERT IGNORE INTO squad_members (squad_id, user_id) VALUES (?, ?)', [details.id, req.user.id]);
    const updated = await buildSquadDetails(db, details.code, req.user.id);
    res.json({
      message: updated.discountPct > 0
        ? `Joined! ${updated.discountPct}% SQUAD DEAL discount is now active for ${updated.shopName}!`
        : 'Joined Squad Deal! Invite 1 more friend to unlock 8% OFF.',
      squad: updated
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:code/leave', authRequired, allowRoles('customer'), async (req, res, next) => {
  try {
    const db = getDb();
    const details = await buildSquadDetails(db, req.params.code, req.user.id);
    if (!details) return res.status(404).json({ message: 'Squad Deal not found.' });
    await db.query('DELETE FROM squad_members WHERE squad_id = ? AND user_id = ?', [details.id, req.user.id]);
    const [[left]] = await db.query('SELECT COUNT(*) AS cnt FROM squad_members WHERE squad_id = ?', [details.id]);
    if (Number(left.cnt) === 0) {
      await db.query("UPDATE squad_deals SET status = 'cancelled' WHERE id = ?", [details.id]);
    }
    res.json({ message: 'You left the Squad Deal.' });
  } catch (error) {
    next(error);
  }
});

export default router;