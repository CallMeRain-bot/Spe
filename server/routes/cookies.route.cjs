const express = require('express');
const router = express.Router();
const db = require('../database/db.cjs');
const { emitEvent, checkSingleCookie, processShopeeOrders } = require('../logic/checker.cjs');
const { fetchOrders, fetchTrackingChecksRaw } = require('../services/shopee.cjs');
const { detectCarrier, getTrackingMethodCode } = require('../services/carrier-factory.cjs');

// GET all cookies
router.get('/', async (req, res) => {
    try {
        const cookies = await db.getAllCookies();
        res.json(cookies);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET cookies by status
router.get('/status/:status', async (req, res) => {
    try {
        const cookies = await db.getCookies(req.params.status);
        res.json(cookies);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Input validation helper
const validateCookieInput = (cookie) => {
    if (!cookie || typeof cookie !== 'string') {
        return { valid: false, error: 'Cookie is required and must be a string' };
    }
    // Trim and check length
    const trimmed = cookie.trim();
    if (trimmed.length < 10) {
        return { valid: false, error: 'Cookie too short' };
    }
    if (trimmed.length > 5000) {
        return { valid: false, error: 'Cookie too long (max 5000 chars)' };
    }
    // Check for potential injection patterns
    const dangerousPatterns = [/<script/i, /javascript:/i, /data:/i, /vbscript:/i];
    for (const pattern of dangerousPatterns) {
        if (pattern.test(trimmed)) {
            return { valid: false, error: 'Invalid cookie format' };
        }
    }
    return { valid: true, value: trimmed };
};

// POST add new cookie
router.post('/', async (req, res) => {
    try {
        const { cookie } = req.body;

        // Validate input
        const validation = validateCookieInput(cookie);
        if (!validation.valid) {
            return res.status(400).json({ error: validation.error });
        }
        const validatedCookie = validation.value;

        const id = await db.addCookie(validatedCookie, 'pending');
        res.status(201).json({ id, status: 'pending' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST one-time check cookie (không lưu DB)
router.post('/check-once', async (req, res) => {
    try {
        const { cookie } = req.body;

        const validation = validateCookieInput(cookie);
        if (!validation.valid) {
            return res.status(400).json({ error: validation.error });
        }

        let normalized = validation.value;
        if (normalized.includes('SPC_ST=')) {
            normalized = 'SPC_ST=' + normalized.split('SPC_ST=')[1]?.split(';')[0];
        } else {
            normalized = `SPC_ST=${normalized}`;
        }

        const entry = await fetchTrackingChecksRaw(normalized);
        const orders = Array.isArray(entry?.orders) ? entry.orders : [];

        res.json({
            success: true,
            status: !!entry?.status,
            message: entry?.message || (orders.length > 0 ? 'Check thành công' : 'Không có dữ liệu từ Otisx'),
            cookieId: entry?.cookieId || null,
            orderCount: Number.isFinite(entry?.orderCount) ? entry.orderCount : orders.length,
            orders,
            proxy: entry?.proxy ?? null
        });
    } catch (e) {
        res.status(500).json({ error: e.message || 'Failed to check cookie' });
    }
});

// DELETE cookie
router.delete('/:id', async (req, res) => {
    try {
        const cookieId = parseInt(req.params.id, 10);
        if (Number.isNaN(cookieId)) {
            return res.status(400).json({ error: 'Invalid cookie id' });
        }

        // Keep My Orders in sync by deleting all active orders attached to this cookie.
        await db.deleteCachesByCookie(cookieId);
        await db.deleteCookie(cookieId);
        emitEvent('cookie_deleted', { cookieId });

        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PATCH update cookie (status and/or cookie content)
router.patch('/:id', async (req, res) => {
    try {
        const { status, cookie } = req.body;
        const updates = {};

        if (status) updates.status = status;

        if (cookie) {
            const validation = validateCookieInput(cookie);
            if (!validation.valid) {
                return res.status(400).json({ error: validation.error });
            }
            updates.cookie = validation.value;
            updates.status = 'pending';
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'No update fields provided' });
        }

        await db.updateCookie(parseInt(req.params.id), updates);
        res.json({ success: true, status: updates.status || 'unchanged' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST force check a cookie (also activates pending cookies)
router.post('/:id/check', async (req, res) => {
    try {
        const result = await checkSingleCookie(parseInt(req.params.id));

        // Handle result status based on what was found
        let status = 'active';
        let activated = false;

        const cookieRow = await db.getCookie(parseInt(req.params.id));
        if (!cookieRow) {
            status = 'deleted_empty';
        } else {
            status = cookieRow.status;
            if (status === 'active' && result.ordersFound > 0) {
                activated = true;
            }
        }

        res.json({
            cookieId: parseInt(req.params.id),
            status: status,
            activated: activated,
            ordersCount: result.ordersFound,
            completedCount: result.completedCount,
            cancelledCount: result.cancelledCount,
            orders: result.orders
        });
    } catch (e) {
        if (e.message === 'Cookie not found') {
            return res.status(404).json({ error: 'Cookie not found' });
        }
        if (e.message === 'COOKIE_EXPIRED_ERROR_19') {
            return res.status(401).json({ error: 'Cookie expired' });
        }
        res.status(500).json({ error: e.message });
    }
});

// POST manual input orders for a cookie
router.post('/:id/manual', async (req, res) => {
    try {
        const { orders } = req.body;
        const cookieId = parseInt(req.params.id);

        if (!orders || !Array.isArray(orders)) {
            return res.status(400).json({ error: 'Orders must be an array' });
        }

        const cookieRow = await db.getCookie(cookieId);
        if (!cookieRow) {
            return res.status(404).json({ error: 'Cookie not found' });
        }

        const results = { updated: [], errors: [] };
        const cookieMap = { [cookieId]: cookieRow.cookie };
        const ordersByCookie = { [cookieId]: await db.getCachesByCookie(cookieId) };

        // Reuse processShopeeOrders for manual data
        await processShopeeOrders(orders, [String(cookieId)], cookieMap, results, ordersByCookie);

        // Mark cookie as active if it was pending and we added active orders
        const activeCount = orders.filter(o => !o.is_completed && !o.is_cancelled).length;
        if (cookieRow.status === 'pending' && activeCount > 0) {
            await db.updateCookie(cookieId, { status: 'active' });
        }

        res.json({
            success: true,
            cookieId,
            ordersFound: activeCount,
            updatedCount: results.updated.length,
            updates: results.updated
        });
    } catch (e) {
        console.error('Manual input error:', e);
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
