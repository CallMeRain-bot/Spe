import { useEffect, useState } from 'react';
import { api } from '../services/api';

const OTISX_PRICE_DIVISOR = 100000;

const formatOtisxPrice = (rawValue) => {
    const value = Number(rawValue || 0);
    const normalized = value / OTISX_PRICE_DIVISOR;
    return `${normalized.toLocaleString()}đ`;
};

const getHistoryItems = (order) => {
    if (Array.isArray(order?.history) && order.history.length > 0) return order.history;
    if (Array.isArray(order?.logistics_history)) return order.logistics_history;
    return [];
};

const getPinCode = (obj) => {
    if (!obj || typeof obj !== 'object') return '';
    return obj.pin_code || obj.pinCode || obj.pincode || '';
};

function OneTimeCookieCheckModal({ open, onClose }) {
    const [cookieInput, setCookieInput] = useState('');
    const [isChecking, setIsChecking] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!open) return;
        setCookieInput('');
        setIsChecking(false);
        setResult(null);
        setError('');
    }, [open]);

    if (!open) return null;

    const handleCheck = async () => {
        const raw = cookieInput.trim();
        if (!raw) {
            setError('Vui lòng nhập cookie trước khi check.');
            return;
        }

        setIsChecking(true);
        setError('');
        setResult(null);

        try {
            const data = await api.checkCookieOnce(raw);
            setResult(data);
        } catch (e) {
            setError(e.message || 'Check cookie thất bại');
        } finally {
            setIsChecking(false);
        }
    };

    const orders = Array.isArray(result?.orders) ? result.orders : [];

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal one-time-check-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>Check Cookie (One-time)</h3>
                    <button className="modal-close" onClick={onClose}>
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>

                <div className="form-group">
                    <label>Cookie Shopee (SPC_ST hoặc full cookie)</label>
                    <textarea
                        rows={4}
                        placeholder="Paste cookie vào đây..."
                        value={cookieInput}
                        onChange={(e) => setCookieInput(e.target.value)}
                        disabled={isChecking}
                    />
                </div>

                <p className="modal-hint">Dữ liệu chỉ dùng để check 1 lần, không lưu vào database.</p>

                {error && (
                    <div className="one-time-check-error">
                        <span className="material-symbols-outlined">error</span>
                        <span>{error}</span>
                    </div>
                )}

                <div className="modal-actions">
                    <button className="btn btn-ghost" onClick={onClose} disabled={isChecking}>
                        Close
                    </button>
                    <button className="btn btn-secondary" onClick={handleCheck} disabled={isChecking}>
                        <span className={`material-symbols-outlined ${isChecking ? 'spinning' : ''}`}>
                            {isChecking ? 'sync' : 'fact_check'}
                        </span>
                        {isChecking ? 'Checking...' : 'Check Cookie'}
                    </button>
                </div>

                {result && (
                    <div className="one-time-check-result">
                        <div className="one-time-check-summary">
                            <div><strong>Status:</strong> {result.status ? 'Valid' : 'Invalid'}</div>
                            <div><strong>Message:</strong> {result.message || 'N/A'}</div>
                            <div><strong>Orders:</strong> {result.orderCount ?? orders.length}</div>
                        </div>

                        {orders.length === 0 ? (
                            <div className="one-time-check-empty">Không có đơn hàng để hiển thị.</div>
                        ) : (
                            <div className="one-time-check-orders">
                                {orders.map((order, idx) => {
                                    const historyItems = getHistoryItems(order);
                                    const pinCodeFromHistory = historyItems
                                        .map((item) => getPinCode(item))
                                        .find(Boolean);
                                    const orderPinCode = getPinCode(order) || pinCodeFromHistory;

                                    return (
                                    <div className="one-time-order-card" key={order.order_id || order.tracking_number || idx}>
                                        <div className="one-time-order-header">
                                            <div className="one-time-order-title">#{order.order_id || 'N/A'}</div>
                                            <div className="one-time-order-status">{order.description || 'Không có trạng thái'}</div>
                                        </div>

                                        <div className="one-time-order-grid">
                                            <div><strong>Tracking:</strong> {order.tracking_number || 'N/A'}</div>
                                            <div><strong>Shop ID:</strong> {order.shop_id || 'N/A'}</div>
                                            <div><strong>Sản phẩm:</strong> {order.name || 'N/A'}</div>
                                            <div><strong>Phân loại:</strong> {order.model_name || 'N/A'}</div>
                                            <div><strong>Người nhận:</strong> {order.shipping_name || 'N/A'}</div>
                                            <div><strong>SĐT:</strong> {order.shipping_phone || 'N/A'}</div>
                                            <div className="full-row"><strong>Địa chỉ:</strong> {order.shipping_address || 'N/A'}</div>
                                            <div><strong>Giá đơn:</strong> {formatOtisxPrice(order.order_price)}</div>
                                            <div><strong>Tổng thanh toán:</strong> {formatOtisxPrice(order.final_total)}</div>
                                            <div><strong>Pin code:</strong> {orderPinCode || 'N/A'}</div>
                                        </div>

                                        {historyItems.length > 0 && (
                                            <details className="one-time-order-details">
                                                <summary>Lịch sử vận chuyển ({historyItems.length})</summary>
                                                <div className="one-time-history-list">
                                                    {historyItems.map((item, hIdx) => {
                                                        const itemPinCode = getPinCode(item);
                                                        return (
                                                            <div className="one-time-history-item" key={hIdx}>
                                                                <div className="time">{item.ctime_text || item.ctime || 'N/A'}</div>
                                                                <div className="desc">{item.description || 'N/A'}</div>
                                                                {itemPinCode ? (
                                                                    <div className="desc"><strong>Pin code:</strong> {itemPinCode}</div>
                                                                ) : null}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </details>
                                        )}

                                        <details className="one-time-order-details">
                                            <summary>Raw JSON</summary>
                                            <pre>{JSON.stringify(order, null, 2)}</pre>
                                        </details>
                                    </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

export default OneTimeCookieCheckModal;
