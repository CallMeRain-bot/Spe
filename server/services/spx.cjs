/**
 * SPX (Shopee Express) API Client
 * Gọi trực tiếp SPX.vn API để lấy trạng thái đơn hàng
 * 
 * @module services/spx
 */

const axios = require('axios');

const SPX_API_URL = 'https://spx.vn/shipment/order/open/order/get_order_info';

// Helper: Timestamp cho log
function ts() {
    return new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * Fetch trạng thái đơn hàng từ SPX API
 * @param {string} trackingNumber - Mã vận đơn (VD: SPXVN068797458621)
 * @returns {Promise<Object>} Parsed tracking status
 */
async function fetchSPXStatus(trackingNumber) {
    try {
        const { data } = await axios.get(SPX_API_URL, {
            params: {
                spx_tn: trackingNumber,
                language_code: 'vi'
            },
            headers: {
                'Accept': 'application/json, text/plain, */*',
                'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
                'Cookie': 'app_lang=vi; app_source=nss',
                'Referer': `https://spx.vn/m/tracking-detail/${trackingNumber}`,
                'Source': 'mobile',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
            },
            timeout: 15000
        });

        if (data.message !== 'success' || !data.data?.sls_tracking_info?.records?.length) {
            console.log(`[${ts()}] [SPX API] ⚠️ MVD ${trackingNumber}: Không có dữ liệu tracking`);
            return {
                success: false,
                trackingNumber,
                carrier: 'SPX',
                error: 'No tracking data found'
            };
        }

        const records = data.data.sls_tracking_info.records;
        const latestRecord = records[0];

        return {
            success: true,
            trackingNumber,
            carrier: 'SPX',

            currentStatus: {
                code: latestRecord.tracking_code,
                name: latestRecord.tracking_name,
                description: latestRecord.buyer_description,
                timestamp: latestRecord.actual_time
            },

            currentLocation: latestRecord.current_location?.location_name || null,
            nextLocation: latestRecord.next_location?.location_name || null,

            isDelivered: latestRecord.milestone_code === 8
                || (latestRecord.buyer_description || '').toLowerCase().includes('your parcel has arrived at collection')
                || (latestRecord.tracking_name || '').toLowerCase().includes('your parcel has arrived at collection'),
            isInTransit: [5, 6].includes(latestRecord.milestone_code),
            isPreparing: latestRecord.milestone_code === 1,
            isReturned: false,

            rawRecordsCount: records.length,
            records: records
        };

    } catch (error) {
        console.error(`[${ts()}] [SPX API] ❌ MVD ${trackingNumber}: ${error.message}`);
        return {
            success: false,
            trackingNumber,
            carrier: 'SPX',
            error: error.response?.data?.message || error.message
        };
    }
}

/**
 * Fetch full tracking records from SPX API
 * @param {string} trackingNumber 
 */
async function fetchSPXJourney(trackingNumber) {
    try {
        const { data } = await axios.get(SPX_API_URL, {
            params: {
                spx_tn: trackingNumber,
                language_code: 'vi'
            },
            headers: {
                'Accept': 'application/json, text/plain, */*',
                'Cookie': 'app_lang=vi; app_source=nss',
                'Referer': `https://spx.vn/m/tracking-detail/${trackingNumber}`,
                'Source': 'mobile',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
            },
            timeout: 15000
        });

        if (data.message !== 'success' || !data.data?.sls_tracking_info?.records) {
            return [];
        }

        return data.data.sls_tracking_info.records;
    } catch (error) {
        console.error(`[SPX Journey] ❌ Lỗi ${trackingNumber}: ${error.message}`);
        return [];
    }
}

module.exports = { fetchSPXStatus, fetchSPXJourney };
