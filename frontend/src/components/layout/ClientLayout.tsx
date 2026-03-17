import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    LayoutDashboard,
    FileText,
    Laptop,
    Users,
    Clock,
    Rocket,
    User,
    LogOut,
    Menu,
    X,
    ChevronRight,
    Moon,
    Sun,
    Settings,
    GitCompare,
    MoreHorizontal
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useAppStore } from '../../store/useAppStore';
import { getUserRole, clearUserRole } from '../../utils/auth';
import { usePermissions } from '../../hooks/usePermissions';
import { SearchContext } from '../context/SearchContext';
import SearchInput from '../common/SearchInput';
import ScrollToTop from '../common/ScrollToTop';
import Button from '../ui/Button';
import Footer from './Footer';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import type { Device, ApiResponse } from '../../types/device';

import '../../styles/client-responsive.css';
import '../../styles/client-layout.css';

const ClientLayout: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { notify } = useNotify();
    const { t, i18n } = useTranslation();
    const { language, setLanguage, clientTheme, setClientTheme } = useAppStore();
    const { confirm } = useConfirmPopup();

    // Apply theme to DOM
    useEffect(() => {
        document.documentElement.setAttribute('data-theme', clientTheme);
        if (clientTheme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [clientTheme]);

    const [userRole] = useState(getUserRole());
    const { permissionsLoading, hasPermission } = usePermissions(userRole);

    const [searchText, setSearchText] = useState('');
    const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
    const [settingsDropdownVisible, setSettingsDropdownVisible] = useState(false);
    const [moreDropdownVisible, setMoreDropdownVisible] = useState(false);
    const [isXLDesktop, setIsXLDesktop] = useState(() =>
        window.matchMedia('(min-width: 1440px)').matches
    );
    const [isLargeDesktop, setIsLargeDesktop] = useState(() =>
        window.matchMedia('(min-width: 1200px)').matches
    );

    useEffect(() => {
        const mqXL = window.matchMedia('(min-width: 1440px)');
        const mqLG = window.matchMedia('(min-width: 1200px)');
        const handlerXL = (e: MediaQueryListEvent) => setIsXLDesktop(e.matches);
        const handlerLG = (e: MediaQueryListEvent) => setIsLargeDesktop(e.matches);
        mqXL.addEventListener('change', handlerXL);
        mqLG.addEventListener('change', handlerLG);
        return () => {
            mqXL.removeEventListener('change', handlerXL);
            mqLG.removeEventListener('change', handlerLG);
        };
    }, []);
    const [expiringCount, setExpiringCount] = useState(0);

    // Permissions
    const canSeeAdmin = !permissionsLoading && hasPermission('configs.manage');
    const canSeeExpiring = !permissionsLoading && hasPermission('client.expiring.view');
    const canSeeOverview = !permissionsLoading && hasPermission('client.overview.view');
    const canSeeProducts = !permissionsLoading && hasPermission('client.products.view');
    const canSeeCustomers = !permissionsLoading && hasPermission('client.customers.view');
    const canSeeComparison = !permissionsLoading && hasPermission('client.comparison.view');

    // Helpers
    const getDaysRemaining = (endDateValue: string): number | null => {
        if (!endDateValue) return null;
        const parseDateSafe = (value: string): Date | null => {
            if (!value) return null;
            const iso = new Date(value);
            if (!Number.isNaN(iso.getTime())) return iso;
            const parts = value.split(/[/-]/).map((p) => Number(p));
            if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
                const [a, b, c] = parts;
                const day = a > 12 ? a : b;
                const month = a > 12 ? b : a;
                const year = c;
                const parsed = new Date(Date.UTC(year, month - 1, day));
                if (!Number.isNaN(parsed.getTime())) return parsed;
            }
            return null;
        };
        const end = parseDateSafe(endDateValue);
        if (!end) return null;
        const today = new Date();
        const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        const diffMs = end.getTime() - todayUTC;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    };

    const getSpecValue = (record: Device, key: string): string => {
        const rawValue = record.display?.[key];
        if (rawValue === null || rawValue === undefined) return '';
        if (typeof rawValue === 'string') return rawValue;
        if (typeof rawValue === 'number') return String(rawValue);
        if (Array.isArray(rawValue)) return rawValue.join(', ');
        return String(rawValue);
    };

    const fetchExpiringCount = useCallback(async () => {
        try {
            const response = await axiosClient.get<ApiResponse<Device[]>>('/srl/devices', {
                params: { skip: 0, limit: 10000 }
            });
            const apiResponse = response as unknown as ApiResponse<Device[]>;
            if (apiResponse.success && Array.isArray(apiResponse.data)) {
                const count = apiResponse.data.filter(device => {
                    const end = getSpecValue(device, 'End Date') || getSpecValue(device, 'end_date');
                    const days = getDaysRemaining(end);
                    return days !== null && days <= 90;
                }).length;
                setExpiringCount(count);
            }
        } catch (error) {
            console.error('Failed to fetch expiring count', error);
        }
    }, []);

    useEffect(() => {
        if (!canSeeExpiring) return;
        (async () => { await fetchExpiringCount(); })();
        const interval = setInterval(() => { void fetchExpiringCount(); }, 60000 * 5);
        return () => clearInterval(interval);
    }, [canSeeExpiring, fetchExpiringCount]);

    // Handlers
    const handleLogout = () => {
        confirm({
            title: t('client.layout.logout', 'Logout'),
            content: t('common.logout_confirm'),
            okText: t('common.yes', 'Yes'),
            cancelText: t('common.no', 'No'),
            okType: 'danger',
            onConfirm: async () => {
                try {
                    await axiosClient.post('/auth/logout');
                    localStorage.removeItem('isLoggedIn');
                    clearUserRole();
                    notify('success', t('client.layout.logout') + ' ' + t('common.success'));
                    navigate('/login');
                } catch {
                    notify('error', t('client.layout.logout') + ' ' + t('common.error'));
                }
            }
        });
    };

    const handleSearch = (value: string) => {
        const query = value.trim();
        if (query) {
            navigate(`/client/search?q=${encodeURIComponent(query)}`);
        } else {
            navigate('/client/search');
        }
    };

    const changeLanguage = (lang?: 'en' | 'vi') => {
        const newLang = lang ? lang : (language === 'en' ? 'vi' : 'en');
        i18n.changeLanguage(newLang);
        setLanguage(newLang);
    };

    const handleMobileLinkClick = (path: string) => {
        navigate(path);
        setMobileMenuVisible(false);
    };

    // Menu Definitions
    const menuItems = [
        {
            key: '/client/dashboard',
            label: t('client.layout.menu_dashboard'),
            icon: <LayoutDashboard size={18} />,
        },
        ...(canSeeOverview ? [{
            key: '/client/overview',
            label: t('client.layout.menu_overview', 'Tổng quan'),
            icon: <FileText size={18} />,
        }] : []),
        ...(canSeeProducts ? [{
            key: '/client/products',
            label: t('client.layout.menu_products'),
            icon: <Laptop size={18} />,
        }] : []),
        ...(canSeeComparison ? [{
            key: '/client/comparison',
            label: t('client.layout.menu_compare', 'So sánh'),
            icon: <GitCompare size={18} />,
        }] : []),
        ...(canSeeCustomers ? [{
            key: '/client/customers',
            label: t('client.layout.menu_customers'),
            icon: <Users size={18} />,
        }] : []),
        ...(canSeeExpiring ? [{
            key: '/client/expiring',
            label: t('client.layout.menu_expiring', 'Sắp hết hạn'),
            icon: <Clock size={18} />,
            badge: expiringCount > 0 && location.pathname !== '/client/expiring'
        }] : []),
    ];

    // Breadcrumb Logic
    const breadcrumbItems = location.pathname.split('/').filter(i => i && i !== 'client').map((item, index, arr) => {
        const url = `/client/${arr.slice(0, index + 1).join('/')}`;
        const breadcrumbKey = `client.layout.breadcrumb.${item}`;
        const breadcrumbLabel = t(breadcrumbKey) !== breadcrumbKey ? t(breadcrumbKey) : item.charAt(0).toUpperCase() + item.slice(1);
        return {
            label: breadcrumbLabel,
            path: url,
            isLast: index === arr.length - 1
        };
    });

    return (
        <SearchContext.Provider value={{ searchText, setSearchText }}>
            <div className="client-layout">
                {/* Header */}
                <header className="client-header">
                    <div className="client-logo" onClick={() => navigate('/client/dashboard')}>
                        <img src="/images/customer-logo.png" alt="Customer Logo" />
                    </div>

                    {/* Desktop Nav */}
                    <nav className="client-nav">
                        {menuItems.map((item, index) => {
                            const visibleLimit = isXLDesktop ? menuItems.length : isLargeDesktop ? 4 : 3;
                            if (index < visibleLimit) {
                                return (
                                    <Link
                                        key={item.key}
                                        to={item.key}
                                        className={`client-nav-link ${location.pathname === item.key ? 'active' : ''}`}
                                        title={item.label}
                                    >
                                        {item.icon}
                                        <span className="nav-label-responsive">{item.label}</span>
                                        {item.badge && <span className="nav-badge-dot" />}
                                    </Link>
                                );
                            }
                            return null;
                        })}

                        {!isXLDesktop && menuItems.length > (isLargeDesktop ? 4 : 3) && (
                            <div className="client-nav-more-wrapper">
                                <button
                                    className={`client-nav-more-btn ${moreDropdownVisible ? 'active' : ''}`}
                                    onClick={() => setMoreDropdownVisible(!moreDropdownVisible)}
                                    title={t('common.more')}
                                >
                                    <MoreHorizontal size={18} />
                                </button>

                                {moreDropdownVisible && (
                                    <div className="language-dropdown more-menu-dropdown">
                                        {menuItems.slice(isLargeDesktop ? 4 : 3).map(item => (
                                            <Link
                                                key={item.key}
                                                to={item.key}
                                                className={`dropdown-nav-item ${location.pathname === item.key ? 'active' : ''}`}
                                                onClick={() => setMoreDropdownVisible(false)}
                                            >
                                                {item.icon}
                                                <span>{item.label}</span>
                                                {item.badge && <span className="nav-badge-dot nav-badge-inline" />}
                                            </Link>
                                        ))}
                                    </div>
                                )}

                                {moreDropdownVisible && (
                                    <div
                                        className="client-dropdown-overlay"
                                        onClick={() => setMoreDropdownVisible(false)}
                                    />
                                )}
                            </div>
                        )}
                    </nav>

                    {/* Desktop Search */}
                    <div className="desktop-search desktop-search-container">
                        <SearchInput
                            placeholder={t('client.layout.search_placeholder')}
                            value={searchText}
                            onChange={setSearchText}
                            onSearch={handleSearch}
                            allowClear
                        />
                    </div>

                    {/* Actions */}
                    <div className="client-actions">
                        {/* Desktop Actions - Hidden on Mobile */}
                        <div className="client-actions-desktop mobile-hide">
                            <div className="client-settings-wrapper">
                                <Button
                                    variant="text"
                                    className="hide-on-tablet"
                                    icon={<Settings size={20} />}
                                    onClick={() => setSettingsDropdownVisible(!settingsDropdownVisible)}
                                    title={t('common.settings')}
                                />

                                {settingsDropdownVisible && (
                                    <div className="language-dropdown client-settings-dropdown">
                                        {/* Language Section */}
                                        <div className="client-settings-section">
                                            <div className="client-settings-section-title">
                                                {t('common.language')}
                                            </div>
                                            <div className="client-settings-lang-list">
                                                <button
                                                    className={`language-dropdown-item ${language === 'vi' ? 'active' : ''}`}
                                                    onClick={() => {
                                                        changeLanguage('vi');
                                                        // Keep open or close? Usually users might want to change multiple things, but let's keep it simple.
                                                    }}
                                                >
                                                    <span>🇻🇳</span>
                                                    <span>Tiếng Việt</span>
                                                    {language === 'vi' && <span className="client-settings-check">✓</span>}
                                                </button>
                                                <button
                                                    className={`language-dropdown-item ${language === 'en' ? 'active' : ''}`}
                                                    onClick={() => {
                                                        changeLanguage('en');
                                                    }}
                                                >
                                                    <span>🇺🇸</span>
                                                    <span>English</span>
                                                    {language === 'en' && <span className="client-settings-check">✓</span>}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Theme Section */}
                                        <div>
                                            <div className="client-settings-section-title">
                                                {t('common.theme')}
                                            </div>
                                            <div className="client-settings-theme-grid">
                                                <button
                                                    type="button"
                                                    className={`client-settings-theme-btn${clientTheme === 'light' ? ' active' : ''}`}
                                                    onClick={() => setClientTheme('light')}
                                                >
                                                    <Sun size={14} /> {t('common.light')}
                                                </button>
                                                <button
                                                    type="button"
                                                    className={`client-settings-theme-btn${clientTheme === 'dark' ? ' active' : ''}`}
                                                    onClick={() => setClientTheme('dark')}
                                                >
                                                    <Moon size={14} /> {t('common.dark')}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Dropdown Overlay to close on click outside */}
                            {settingsDropdownVisible && (
                                <div
                                    className="client-dropdown-overlay"
                                    onClick={() => setSettingsDropdownVisible(false)}
                                />
                            )}
                            <Button
                                variant="text"
                                icon={<User size={20} />}
                                onClick={() => navigate('/client/profile')}
                            />

                            {canSeeAdmin && (
                                <Button
                                    variant="primary"
                                    className="hide-on-tablet"
                                    size="small"
                                    icon={<Rocket size={16} />}
                                    onClick={() => navigate('/admin/dashboard')}
                                    title={t('client.layout.admin_portal')}
                                />
                            )}

                            <Button
                                variant="text"
                                className="text-red-500"
                                icon={<LogOut size={20} />}
                                onClick={handleLogout}
                                title={t('client.layout.logout')}
                            />
                        </div>

                        {/* Mobile Toggle */}
                        <div className="client-mobile-toggle">
                            <Button
                                variant="text"
                                icon={<Menu size={24} />}
                                onClick={() => setMobileMenuVisible(true)}
                            />
                        </div>
                    </div>
                </header>

                {/* Mobile Search */}
                <div className="client-mobile-search">
                    <SearchInput
                        placeholder={t('client.layout.search_placeholder')}
                        value={searchText}
                        onChange={setSearchText}
                        onSearch={handleSearch}
                        allowClear
                    />
                </div>

                {/* Main Content */}
                <main className="client-content">
                    <div className="client-content-inner">
                        {/* Breadcrumbs */}
                        {!location.pathname.includes('/products/') && (
                            <div className="client-breadcrumb">
                                <Link to="/client/dashboard">{t('client.layout.home')}</Link>
                                {breadcrumbItems.map((item) => (
                                    <React.Fragment key={item.path}>
                                        <ChevronRight size={14} className="client-breadcrumb-separator" />
                                        {item.isLast ? (
                                            <span className="client-breadcrumb-current">{item.label}</span>
                                        ) : (
                                            <Link to={item.path}>{item.label}</Link>
                                        )}
                                    </React.Fragment>
                                ))}
                            </div>
                        )}
                        <Outlet />
                    </div>
                </main>

                <Footer />
                <ScrollToTop />

                {/* Mobile Drawer */}
                <div
                    className={`client-drawer-overlay ${mobileMenuVisible ? 'open' : ''}`}
                    onClick={() => setMobileMenuVisible(false)}
                />
                <div className={`client-drawer ${mobileMenuVisible ? 'open' : ''}`}>
                    <div className="client-drawer-header">
                        <span>{t('common.menu')}</span>
                        <Button
                            variant="text"
                            icon={<X size={24} />}
                            onClick={() => setMobileMenuVisible(false)}
                        />
                    </div>
                    <div className="client-drawer-body">
                        <div className="client-drawer-menu">
                            {menuItems.map(item => (
                                <Link
                                    key={item.key}
                                    to={item.key}
                                    className={`client-drawer-link ${location.pathname === item.key ? 'active' : ''}`}
                                    onClick={() => setMobileMenuVisible(false)}
                                >
                                    {item.icon}
                                    <span>{item.label}</span>
                                    {item.badge && <span className="nav-badge-dot" />}
                                </Link>
                            ))}
                        </div>

                        {/* Mobile Actions in Drawer */}
                        <div className="client-drawer-actions">
                            <div
                                className="client-drawer-link"
                                onClick={() => handleMobileLinkClick('/client/profile')}
                            >
                                <User size={18} />
                                <span>{t('client.profile.title')}</span>
                            </div>

                            {canSeeAdmin && (
                                <div
                                    className="client-drawer-link"
                                    onClick={() => handleMobileLinkClick('/admin/dashboard')}
                                >
                                    <Rocket size={18} />
                                    <span>{t('client.layout.admin_portal')}</span>
                                </div>
                            )}

                            <div className="client-drawer-section-inner">
                                <div className="client-settings-section-title">
                                    {t('common.language')}
                                </div>
                                <div className="client-drawer-option-grid">
                                    <button
                                        type="button"
                                        className={`client-drawer-option-btn${language === 'vi' ? ' active' : ''}`}
                                        onClick={() => changeLanguage('vi')}
                                    >
                                        🇻🇳 {t('common.vietnamese')}
                                    </button>
                                    <button
                                        type="button"
                                        className={`client-drawer-option-btn${language === 'en' ? ' active' : ''}`}
                                        onClick={() => changeLanguage('en')}
                                    >
                                        🇺🇸 {t('common.english')}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="client-drawer-section-bottom">
                            <div className="client-settings-section-title">
                                {t('common.theme')}
                            </div>
                            <div className="client-drawer-option-grid">
                                <button
                                    type="button"
                                    className={`client-drawer-option-btn${clientTheme === 'light' ? ' active' : ''}`}
                                    onClick={() => setClientTheme('light')}
                                >
                                    <Sun size={14} /> {t('common.light')}
                                </button>
                                <button
                                    type="button"
                                    className={`client-drawer-option-btn${clientTheme === 'dark' ? ' active' : ''}`}
                                    onClick={() => setClientTheme('dark')}
                                >
                                    <Moon size={14} /> {t('common.dark')}
                                </button>
                            </div>
                        </div>

                        <div
                            className="client-drawer-link client-drawer-link-danger"
                            onClick={handleLogout}
                        >
                            <LogOut size={18} />
                            <span>{t('client.layout.logout')}</span>
                        </div>
                    </div>
                </div>
            </div>
        </SearchContext.Provider>
    );
};

export default ClientLayout;
