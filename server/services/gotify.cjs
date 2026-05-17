/**
 * Gotify Service - Gửi thông báo đến Gotify Server
 * 
 * @module services/gotify
 */

const GOTIFY_URL = process.env.GOTIFY_URL;
const GOTIFY_TOKEN = process.env.GOTIFY_TOKEN || '';
const cache = require('./gotify-cache.cjs');

/**
 * Gửi thông báo đến Gotify
 * @param {Object} order - Dữ liệu đơn hàng
 * @param {string} event - Loại sự kiện (new_order, status_updated, delivered)
 */
async function sendNotification(order, event) {
    if (!order || !GOTIFY_TOKEN) return;

    // Check for duplicates (only for status updates)
    if (event === 'status_updated' && cache.isDuplicate(order.id, order.status)) {
        return;
    }

    try {
        let title = '';
        let message = '';
        let priority = 10; // Default priority

        switch (event) {
            case 'new_order':
                title = `🛒 Đơn hàng mới: ${order.product || 'Shopee Order'}`;
                message = `Số lượng: ${order.amount || 1} - Chờ lấy hàng (🆕)`;
                break;
            case 'status_updated':
                title = `🚚 ${order.product || 'Shopee Order'}`;
                message = `Mã vận đơn: ${order.tracking_number || order.id}\nTrạng thái: ${order.status} (🚛)`;
                break;
            case 'delivered':
                title = `✅ Giao thành công: ${order.product || 'Shopee Order'}`;
                message = `Mã vận đơn: ${order.tracking_number || order.id}\nĐã giao hàng thành công! (🎁)`;
                break;
            default:
                title = `Shopee: ${order.product || order.id}`;
                message = order.status || '';
        }

        const payload = {
            title: title,
            message: message,
            priority: priority,
            extras: {
                "client::display": {
                    "contentType": "text/markdown"
                },
                "client::notification": {
                    "click": {
                        "url": `https://shopee.huu.io.vn/tracker/order/${order.id}`
                    }
                }
            }
        };

        const response = await fetch(`${GOTIFY_URL}/message?token=${GOTIFY_TOKEN}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'ShopeeTracker/1.0 (VPS; Ubuntu)'
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            const result = await response.json();
            console.log(`[Gotify] ✅ Sent ${event} notification for ${order.id} - ID: ${result.id}`);

            // Update cache after successful notification
            cache.updateCache(order.id, order.status);
        } else {
            const errorText = await response.text();
            console.error(`[Gotify] ❌ Error (${response.status}):`, errorText || 'Unknown error');
        }
    } catch (e) {
        console.error('[Gotify] Failed to send notification:', e.message);
    }
}

module.exports = { sendNotification };
