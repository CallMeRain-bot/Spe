import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';
import { api } from '../services/api';
import './Account.css';

const OTISX_PRICE_DIVISOR = 100000;

const formatOtisxPrice = (rawValue) => {
    const value = Number(rawValue || 0);
    const normalized = value / OTISX_PRICE_DIVISOR;
    return `${normalized.toLocaleString()}đ`;
};

const Account = () => {
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState('desc'); // 'desc' or 'asc'

    // Form states for Add/Edit
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentId, setCurrentId] = useState(null);
    const [showQuickModal, setShowQuickModal] = useState(false);
    const [quickAccount, setQuickAccount] = useState(null);
    const [isQuickChecking, setIsQuickChecking] = useState(false);
    const [quickResult, setQuickResult] = useState(null);
    const [quickError, setQuickError] = useState('');
    const [formData, setFormData] = useState({
        phone: '',
        password: '',
        email: '',
        voucher: '',
        notes: '',
        spc_st: '',
        spc_f: ''
    });

    const fetchAccounts = useCallback(async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('registered_accounts')
                .select('*')
                .order('created_at', { ascending: sortOrder === 'asc' });

            if (error) throw error;
            setAccounts(data || []);
        } catch (error) {
            console.error('Error fetching accounts:', error.message);
            alert('Lỗi khi lấy danh sách tài khoản: ' + error.message);
        } finally {
            setLoading(false);
        }
    }, [sortOrder]);

    useEffect(() => {
        fetchAccounts();
    }, [fetchAccounts]);

    const handleCopy = (text, label) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        alert(`Đã copy ${label}!`);
    };

    const handleOpenModal = (account = null) => {
        if (account) {
            setIsEditing(true);
            setCurrentId(account.id);
            setFormData({
                phone: account.phone || '',
                password: account.password || '',
                email: account.email || '',
                voucher: account.voucher || '',
                notes: account.notes || '',
                spc_st: account.spc_st || '',
                spc_f: account.spc_f || ''
            });
        } else {
            setIsEditing(false);
            setFormData({
                phone: '',
                password: '',
                email: '',
                voucher: '',
                notes: '',
                spc_st: '',
                spc_f: ''
            });
        }
        setShowModal(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                phone: formData.phone,
                password: formData.password,
                email: formData.email,
                voucher: formData.voucher,
                notes: formData.notes,
                spc_st: formData.spc_st,
                spc_f: formData.spc_f
            };

            if (isEditing) {
                const { data, error } = await supabase
                    .from('registered_accounts')
                    .update(payload)
                    .eq('id', currentId)
                    .select();

                if (error) throw error;
                alert('Cập nhật thành công!');
            } else {
                const { error } = await supabase
                    .from('registered_accounts')
                    .insert([payload]);
                if (error) throw error;
                alert('Thêm tài khoản thành công!');
            }
            setShowModal(false);
            fetchAccounts();
        } catch (error) {
            console.error('Lỗi khi lưu:', error);
            alert('Lỗi khi lưu: ' + error.message);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Onichan có chắc chắn muốn xóa tài khoản này không? (@@)')) return;
        try {
            const { error } = await supabase
                .from('registered_accounts')
                .delete()
                .eq('id', id);
            if (error) throw error;
            fetchAccounts();
        } catch (error) {
            alert('Lỗi khi xóa: ' + error.message);
        }
    };

    const normalizeSpcF = (rawValue) => {
        const input = String(rawValue || '').trim();
        if (!input) return 'SPC_F=';

        const match = input.match(/SPC_F=([^;\s]+)/i);
        if (match?.[1]) {
            return `SPC_F=${match[1].trim()}`;
        }

        const normalizedRaw = input.replace(/^SPC_F=/i, '').trim();
        return `SPC_F=${normalizedRaw}`;
    };

    const resetQuickState = () => {
        setQuickResult(null);
        setQuickError('');
        setIsQuickChecking(false);
    };

    const handleOpenQuickModal = (account) => {
        setQuickAccount(account || null);
        resetQuickState();
        setShowQuickModal(true);
    };

    const handleCloseQuickModal = () => {
        setShowQuickModal(false);
        setQuickAccount(null);
        resetQuickState();
    };

    const handleCopyQuickBundle = async () => {
        if (!quickAccount) return;
        const bundle = `${quickAccount.phone || ''}|${quickAccount.password || ''}|${normalizeSpcF(quickAccount.spc_f)}`;
        try {
            await navigator.clipboard.writeText(bundle);
            alert('Đã copy nhanh: phone|password|SPC_F');
        } catch (error) {
            alert('Không thể copy dữ liệu: ' + (error.message || 'Unknown error'));
        }
    };

    const handleQuickCheckSpcSt = async () => {
        const rawCookie = quickAccount?.spc_st?.trim();
        if (!rawCookie) {
            setQuickError('Tài khoản này chưa có SPC_ST để check.');
            setQuickResult(null);
            return;
        }

        setIsQuickChecking(true);
        setQuickError('');
        setQuickResult(null);

        try {
            const data = await api.checkCookieOnce(rawCookie);
            setQuickResult(data);
        } catch (error) {
            setQuickError(error.message || 'Check SPC_ST thất bại');
        } finally {
            setIsQuickChecking(false);
        }
    };

    const filteredAccounts = accounts.filter(acc =>
        (acc.phone?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (acc.email?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (acc.voucher?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (acc.notes?.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const formatDate = (dateStr) => {
        if (!dateStr) return 'N/A';
        const d = new Date(dateStr);
        return d.toLocaleString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    return (
        <div className="account-container">
            <div className="account-header-actions">
                <div className="search-box">
                    <span className="material-symbols-outlined search-icon">search</span>
                    <input
                        type="text"
                        placeholder="Tìm kiếm phone, email, voucher..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="action-buttons">
                    <button className="btn btn-ghost" onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')} title="Sắp xếp theo ngày">
                        <span className="material-symbols-outlined">
                            {sortOrder === 'asc' ? 'calendar_month' : 'event_repeat'}
                        </span>
                        <span>{sortOrder === 'asc' ? 'Oldest first' : 'Newest first'}</span>
                    </button>
                    <button className="btn btn-primary" onClick={() => handleOpenModal()}>
                        <span className="material-symbols-outlined">add</span>
                        Thêm tài khoản
                    </button>
                </div>
            </div>

            <div className="account-list-card">
                {loading ? (
                    <div className="account-loading-state">
                        <div className="spinner"></div>
                        <p>Đang tải danh sách tài khoản...</p>
                    </div>
                ) : filteredAccounts.length === 0 ? (
                    <div className="account-empty-state">
                        <span className="material-symbols-outlined icon">person_off</span>
                        <h4>Không tìm thấy tài khoản nào</h4>
                        <p>Onichan hãy thử tìm kiếm từ khóa khác hoặc thêm tài khoản mới nhé!</p>
                    </div>
                ) : (
                    <>
                        {/* Table view for Desktop */}
                        <div className="account-table-wrapper desktop-only">
                            <table className="account-table">
                                <thead>
                                    <tr>
                                        <th>Phone / Password</th>
                                        <th>Email</th>
                                        <th>Voucher / Notes</th>
                                        <th>SPC Cookies</th>
                                        <th>Ngày tạo</th>
                                        <th>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredAccounts.map(acc => (
                                        <tr key={acc.id}>
                                            <td className="account-phone-cell">
                                                <div className="main-info">
                                                    <span className="phone clickable" onClick={() => handleCopy(acc.phone, 'Số điện thoại')}>
                                                        {acc.phone}
                                                    </span>
                                                    <span className="pwd clickable" onClick={() => handleCopy(acc.password, 'Mật khẩu')}>
                                                        {acc.password}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="account-email-cell">
                                                <span className="email clickable" title={acc.email} onClick={() => handleCopy(acc.email, 'Email')}>
                                                    {acc.email || 'N/A'}
                                                </span>
                                            </td>
                                            <td className="account-voucher-cell">
                                                <div className="voucher-container">
                                                    <span className="voucher badge" onClick={() => handleCopy(acc.voucher, 'Voucher')}>
                                                        {acc.voucher || 'No voucher'}
                                                    </span>
                                                </div>
                                                {acc.notes && (
                                                    <div className="notes-display" title={acc.notes}>
                                                        <span className="material-symbols-outlined note-icon">sticky_note_2</span>
                                                        <span className="notes-text">{acc.notes}</span>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="account-cookies-cell">
                                                <div className="cookie-badges">
                                                    <span
                                                        className={`cookie-badge st ${acc.spc_st ? 'active' : ''}`}
                                                        onClick={() => handleCopy(acc.spc_st, 'SPC_ST')}
                                                        title="SPC_ST"
                                                    >ST</span>
                                                    <span
                                                        className={`cookie-badge f ${acc.spc_f ? 'active' : ''}`}
                                                        onClick={() => handleCopy(acc.spc_f, 'SPC_F')}
                                                        title="SPC_F"
                                                    >F</span>
                                                </div>
                                            </td>
                                            <td className="account-date-cell">
                                                <span className="date">{formatDate(acc.created_at)}</span>
                                            </td>
                                            <td className="account-actions-cell">
                                                <div className="row-actions">
                                                    <button className="btn btn-icon quick" onClick={() => handleOpenQuickModal(acc)} title="Tính năng nhanh">
                                                        <span className="material-symbols-outlined">bolt</span>
                                                    </button>
                                                    <button className="btn btn-icon" onClick={() => handleOpenModal(acc)} title="Sửa">
                                                        <span className="material-symbols-outlined">edit</span>
                                                    </button>
                                                    <button className="btn btn-icon delete" onClick={() => handleDelete(acc.id)} title="Xóa">
                                                        <span className="material-symbols-outlined">delete</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Card view for Mobile */}
                        <div className="account-cards-wrapper mobile-only">
                            {filteredAccounts.map(acc => (
                                <div className="account-card" key={acc.id}>
                                    <div className="card-header">
                                        <div className="card-title">
                                            <span className="phone clickable" onClick={() => handleCopy(acc.phone, 'Số điện thoại')}>
                                                {acc.phone}
                                            </span>
                                            <span className="date">{formatDate(acc.created_at)}</span>
                                        </div>
                                        <div className="card-actions">
                                            <button className="btn btn-icon quick" onClick={() => handleOpenQuickModal(acc)} title="Tính năng nhanh">
                                                <span className="material-symbols-outlined">bolt</span>
                                            </button>
                                            <button className="btn btn-icon" onClick={() => handleOpenModal(acc)}>
                                                <span className="material-symbols-outlined">edit</span>
                                            </button>
                                            <button className="btn btn-icon delete" onClick={() => handleDelete(acc.id)}>
                                                <span className="material-symbols-outlined">delete</span>
                                            </button>
                                        </div>
                                    </div>
                                    <div className="card-body">
                                        <div className="info-row">
                                            <span className="label">Password:</span>
                                            <span className="value clickable" onClick={() => handleCopy(acc.password, 'Mật khẩu')}>
                                                {acc.password}
                                            </span>
                                        </div>
                                        <div className="info-row">
                                            <span className="label">Email:</span>
                                            <span className="value clickable truncate" onClick={() => handleCopy(acc.email, 'Email')}>
                                                {acc.email || 'N/A'}
                                            </span>
                                        </div>
                                        <div className="info-row">
                                            <span className="label">Voucher:</span>
                                            <span className="voucher badge" onClick={() => handleCopy(acc.voucher, 'Voucher')}>
                                                {acc.voucher || 'None'}
                                            </span>
                                        </div>
                                        {acc.notes && (
                                            <div className="info-row notes">
                                                <span className="label">Notes:</span>
                                                <span className="value">{acc.notes}</span>
                                            </div>
                                        )}
                                        <div className="info-row">
                                            <span className="label">Cookies:</span>
                                            <div className="cookie-badges">
                                                <span
                                                    className={`cookie-badge st ${acc.spc_st ? 'active' : ''}`}
                                                    onClick={() => handleCopy(acc.spc_st, 'SPC_ST')}
                                                >ST</span>
                                                <span
                                                    className={`cookie-badge f ${acc.spc_f ? 'active' : ''}`}
                                                    onClick={() => handleCopy(acc.spc_f, 'SPC_F')}
                                                >F</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {/* Modal Add/Edit */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal account-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>{isEditing ? 'Sửa tài khoản' : 'Thêm tài khoản mới'}</h3>
                            <button className="modal-close" onClick={() => setShowModal(false)}>
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>Số điện thoại</label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.phone}
                                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Mật khẩu</label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.password}
                                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label>Email</label>
                                    <input
                                        type="email"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Voucher</label>
                                    <input
                                        type="text"
                                        value={formData.voucher}
                                        onChange={(e) => setFormData({ ...formData, voucher: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Ghi chú (Notes)</label>
                                    <input
                                        type="text"
                                        value={formData.notes}
                                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>SPC_ST Cookie</label>
                                    <textarea
                                        rows={3}
                                        value={formData.spc_st}
                                        onChange={(e) => setFormData({ ...formData, spc_st: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>SPC_F Cookie</label>
                                    <textarea
                                        rows={3}
                                        value={formData.spc_f}
                                        onChange={(e) => setFormData({ ...formData, spc_f: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Hủy</button>
                                <button type="submit" className="btn btn-primary">
                                    <span className="material-symbols-outlined">save</span>
                                    Lưu tài khoản
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showQuickModal && (
                <div className="modal-overlay" onClick={handleCloseQuickModal}>
                    <div className="modal one-time-check-modal quick-actions-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Tính năng nhanh tài khoản</h3>
                            <button className="modal-close" onClick={handleCloseQuickModal}>
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <div className="quick-account-meta">
                            <div><strong>Phone:</strong> {quickAccount?.phone || 'N/A'}</div>
                            <div><strong>Email:</strong> {quickAccount?.email || 'N/A'}</div>
                        </div>

                        <p className="modal-hint">
                            Nút copy sẽ lấy đúng định dạng: phone|password|SPC_F=...
                        </p>

                        <div className="quick-actions-buttons">
                            <button className="btn btn-secondary quick-action-btn" onClick={handleCopyQuickBundle}>
                                <span className="material-symbols-outlined">content_copy</span>
                                Copy phone|password|SPC_F
                            </button>

                            <button
                                className="btn btn-secondary quick-action-btn"
                                onClick={handleQuickCheckSpcSt}
                                disabled={isQuickChecking || !quickAccount?.spc_st?.trim()}
                            >
                                <span className={`material-symbols-outlined ${isQuickChecking ? 'spinning' : ''}`}>
                                    {isQuickChecking ? 'sync' : 'fact_check'}
                                </span>
                                {isQuickChecking ? 'Checking SPC_ST...' : 'Check SPC_ST nhanh'}
                            </button>
                        </div>

                        {quickError && (
                            <div className="one-time-check-error">
                                <span className="material-symbols-outlined">error</span>
                                <span>{quickError}</span>
                            </div>
                        )}

                        {quickResult && (
                            <div className="one-time-check-result">
                                <div className="one-time-check-summary">
                                    <div><strong>Status:</strong> {quickResult.status ? 'Valid' : 'Invalid'}</div>
                                    <div><strong>Message:</strong> {quickResult.message || 'N/A'}</div>
                                    <div><strong>Orders:</strong> {quickResult.orderCount ?? (Array.isArray(quickResult.orders) ? quickResult.orders.length : 0)}</div>
                                </div>

                                {Array.isArray(quickResult.orders) && quickResult.orders.length > 0 ? (
                                    <div className="one-time-check-orders">
                                        {quickResult.orders.map((order, idx) => (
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
                                                </div>

                                                {Array.isArray(order.logistics_history) && order.logistics_history.length > 0 && (
                                                    <details className="one-time-order-details">
                                                        <summary>Lịch sử vận chuyển ({order.logistics_history.length})</summary>
                                                        <div className="one-time-history-list">
                                                            {order.logistics_history.map((item, hIdx) => (
                                                                <div className="one-time-history-item" key={hIdx}>
                                                                    <div className="time">{item.ctime_text || item.ctime || 'N/A'}</div>
                                                                    <div className="desc">{item.description || 'N/A'}</div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </details>
                                                )}

                                                <details className="one-time-order-details">
                                                    <summary>Raw JSON</summary>
                                                    <pre>{JSON.stringify(order, null, 2)}</pre>
                                                </details>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="one-time-check-empty">Không có đơn hàng để hiển thị.</div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Account;
