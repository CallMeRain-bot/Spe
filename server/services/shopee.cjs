const https = require('https');
const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first');


// ========== CONFIG ==========
const OTISTX_API_KEY = process.env.OTISTX_API_KEY;
const OTISTX_ORDER_DETAIL_URL = "https://otistx.com/api/tracking-checks/bulk";

const COMMON_HEADERS = {
    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    "content-type": "application/json",
    "X-API-Key": OTISTX_API_KEY,
    "X-Spreadsheet-Id": process.env.OTISTX_SPREADSHEET_ID
};

// Helper: Timestamp cho log
function ts() {
    return new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * 1. Fetch Orders cho một cookie duy nhất
 */
async function fetchOrders(cookie) {
    return fetchOrdersBatch([cookie]);
}

/**
 * 1.1 Fetch raw tracking-check result cho 1 cookie duy nhất
 * Dùng cho luồng check one-time, không parse/lọc, không đụng DB.
 */
async function fetchTrackingChecksRaw(cookie) {
    const result = await fetchTrackingChecksRawBatch([cookie]);
    return Array.isArray(result) ? (result[0] || null) : null;
}

/**
 * 2. Fetch Orders dưới dạng BATCH (Nhiều cookies cùng lúc)
 * Dùng API của Otisx để lấy dữ liệu JSON sạch.
 */
async function fetchOrdersBatch(cookies) {
    if (!cookies || cookies.length === 0) return [];

    try {
        console.log(`[${ts()}] [Otisx API] 🔄 Bắt đầu gọi API (Batch: ${cookies.length} cookies)...`);

        // 1. Chuẩn hóa danh sách cookies
        const entries = cookies.map((cookie, idx) => {
            let clean = cookie;
            if (cookie.includes('SPC_ST=')) {
                clean = 'SPC_ST=' + cookie.split('SPC_ST=')[1]?.split(';')[0];
            }

            const masked = clean.length > 20 ? clean.substring(0, 15) + '...' + clean.substring(clean.length - 5) : 'Short Cookie';
            console.log(`[${ts()}] [Otisx API]   → Cookie #${idx + 1}: ${masked}`);

            return { cookie: clean };
        });

        // 2. Gọi API Otisx
        const response = await fetch(OTISTX_ORDER_DETAIL_URL, {
            method: 'POST',
            headers: COMMON_HEADERS,
            body: JSON.stringify({ entries })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Otisx API error (${response.status}): ${errorText.substring(0, 100)}`);
        }

        const data = await response.json();
        const shopeeOrders = parseData(data);

        // Lưu kết quả parse để debug nếu cần
        try {
            require('fs').writeFileSync('debug_response.json', JSON.stringify(shopeeOrders, null, 2));
        } catch (e) { }

        console.log(`[${ts()}] [Otisx API] ✅ Đã lấy thành công ${shopeeOrders.length} đơn hàng.`);
        return shopeeOrders;
    } catch (e) {
        console.error(`[${ts()}] [Otisx API] ❌ Lỗi gọi API: ${e.message}`);
        throw new Error(e.message);
    }
}

/**
 * 2.1 Fetch raw tracking-check data dạng batch từ Otisx
 * Trả nguyên payload từng cookie để frontend hiển thị full chi tiết.
 */
async function fetchTrackingChecksRawBatch(cookies) {
    if (!cookies || cookies.length === 0) return [];

    try {
        console.log(`[${ts()}] [Otisx API] 🔄 Raw tracking-check (Batch: ${cookies.length} cookies)...`);

        const entries = cookies.map((cookie) => {
            let clean = cookie;
            if (cookie.includes('SPC_ST=')) {
                clean = 'SPC_ST=' + cookie.split('SPC_ST=')[1]?.split(';')[0];
            }
            return { cookie: clean };
        });

        const response = await fetch(OTISTX_ORDER_DETAIL_URL, {
            method: 'POST',
            headers: COMMON_HEADERS,
            body: JSON.stringify({ entries })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Otisx API error (${response.status}): ${errorText.substring(0, 200)}`);
        }

        const data = await response.json();
        return Array.isArray(data) ? data : [];
    } catch (e) {
        console.error(`[${ts()}] [Otisx API] ❌ Raw tracking-check lỗi: ${e.message}`);
        throw new Error(e.message);
    }
}

/**
 * 3. Bóc tách dữ liệu từ JSON của Otisx sang format chuẩn của Tracker
 * Chế độ đặc biệt: Chỉ lấy đơn hàng ĐẦU TIÊN được tìm thấy của mỗi cookie kết quả.
 */
function parseData(apiData) {
    let results = [];
    const cookieResults = Array.isArray(apiData) ? apiData : [];

    // Duyệt qua từng kết quả của từng cookie trong batch
    for (let i = 0; i < cookieResults.length; i++) {
        const cookieResult = cookieResults[i];

        // Kiểm tra nếu cookie hết hạn hoặc không hợp lệ (Dựa trên message của Otisx)
        if (cookieResult.status === false) {
            const msg = (cookieResult.message || "").toLowerCase();
            if (msg.includes('hết hạn') || msg.includes('hợp lệ') || msg.includes('login') || msg.includes('expired')) {
                console.log(`[Otisx] ❌ Cookie #${i + 1} hết hạn: ${cookieResult.message}`);
                throw new Error('COOKIE_EXPIRED_ERROR_19');
            }
            console.log(`[Otisx] ⚠️ Cookie #${i + 1}: ${cookieResult.message || "Không tìm thấy đơn hàng hoặc lỗi"}`);
            continue;
        }

        if (!cookieResult.orders || cookieResult.orders.length === 0) {
            console.log(`[Otisx] ℹ️ Cookie #${i + 1}: Không có đơn hàng.`);
            continue;
        }

        // Lấy đơn hàng đầu tiên của cookie này theo ý onichan
        const order = cookieResult.orders[0];
        try {
            results.push({
                id: order.order_id,
                cookie_index: i + 1, // Quan trọng để checker ánh xạ lại đúng cookie trong batch
                shop_id: order.shop_id,
                shop: `Shop ID ${order.shop_id}`,
                product: order.model_name
                    ? `${order.name || "Sản phẩm"} - ${order.model_name}`
                    : (order.name || "Sản phẩm"),
                amount: 1, // Otisx không trả về amount cụ thể trong context này, mặc định là 1
                image: order.image || null,
                tracking_number: order.tracking_number || "Không xác định",
                price: (order.final_total / 100000) || 0,
                status: order.description || "Đang xử lý",
                is_completed:
                    ((order.description || "").toLowerCase().includes('giao hàng thành công') ||
                        (order.description || "").toLowerCase().includes('đã giao')) &&
                    !(order.description || "").toLowerCase().includes('bàn giao'),
                is_cancelled:
                    (order.description || "").toLowerCase().includes('đã hủy'),
                shipping: {
                    name: order.shipping_name || "N/A",
                    phone: order.shipping_phone || "N/A",
                    address: order.shipping_address || null,
                },
                // Lưu thêm dữ liệu để sau này cần thì dùng (theo ý onichan)
                order_time: order.order_time,
                raw_details: order
            });

            console.log(`[Otisx] 🎯 Chỉ lấy 1 đơn hàng đầu tiên của Cookie #${i + 1} theo ý onichan.`);
        } catch (e) {
            console.error(`[Otisx] Parse error for cookie result #${i + 1}:`, e);
        }
    }
    return results;
}

module.exports = {
    fetchOrders,
    fetchOrdersBatch,
    fetchTrackingChecksRaw,
    fetchTrackingChecksRawBatch,
    parseData
};
