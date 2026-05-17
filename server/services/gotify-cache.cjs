const fs = require('fs');
const path = require('path');

const CACHE_DIR = path.join(__dirname, '..', '..', '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'gotify_orders.json');

/**
 * Đảm bảo thư mục cache tồn tại
 */
function ensureCacheDir() {
    if (!fs.existsSync(CACHE_DIR)) {
        fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
}

/**
 * Đọc dữ liệu từ file cache
 */
function loadCache() {
    ensureCacheDir();
    if (!fs.existsSync(CACHE_FILE)) {
        return {};
    }
    try {
        const data = fs.readFileSync(CACHE_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (e) {
        console.error('[Gotify Cache] Error loading cache:', e.message);
        return {};
    }
}

/**
 * Lưu dữ liệu vào file cache
 */
function saveCache(data) {
    ensureCacheDir();
    try {
        fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
        console.error('[Gotify Cache] Error saving cache:', e.message);
    }
}

/**
 * Kiểm tra xem thông báo có bị trùng lặp không
 * @param {string} orderId 
 * @param {string} status 
 * @returns {boolean} true nếu là trùng lặp
 */
function isDuplicate(orderId, status) {
    const cache = loadCache();
    const cached = cache[orderId];
    const duplicate = !!(cached && cached.status === status);
    if (duplicate) {
        console.log(`[Gotify] Order ${orderId} -> duplicate -> Skip notification`);
    }
    return duplicate;
}

/**
 * Cập nhật trạng thái mới vào cache
 * @param {string} orderId 
 * @param {string} status 
 */
function updateCache(orderId, status) {
    const cache = loadCache();
    cache[orderId] = {
        status: status,
        updated_at: new Date().toISOString()
    };
    saveCache(cache);
}

module.exports = { isDuplicate, updateCache };
