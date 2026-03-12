import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    HelpCircle,
    LayoutDashboard,
    Lightbulb,
    Lock,
    Settings,
    Laptop,
    User,
    Users,
    Server,
    Building2,
} from 'lucide-react';
import Alert from '../../../components/ui/Alert';
import './helpGuide.css';

import OverviewTab from './tabs/OverviewTab';
import DashboardTab from './tabs/DashboardTab';
import UsersTab from './tabs/UsersTab';
import RolesTab from './tabs/RolesTab';
import HrmTab from './tabs/HrmTab';
import DepartmentsTab from './tabs/DepartmentsTab';
import DevicesTab from './tabs/DevicesTab';
import CustomersTab from './tabs/CustomersTab';
import SystemTab from './tabs/SystemTab';
import SettingsTab from './tabs/SettingsTab';
import TipsTab from './tabs/TipsTab';
import FaqTab from './tabs/FaqTab';

type TabKey =
    | 'overview' | 'dashboard' | 'users' | 'roles'
    | 'hrm' | 'departments' | 'devices' | 'customers'
    | 'system' | 'settings' | 'tips' | 'faq';

interface NavItem {
    key: TabKey;
    icon: React.ReactNode;
    labelKey: string;
    component: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
    { key: 'overview', icon: <HelpCircle size={16} />, labelKey: 'admin.layout.help.tabs.overview', component: <OverviewTab /> },
    { key: 'dashboard', icon: <LayoutDashboard size={16} />, labelKey: 'admin.layout.help.tabs.dashboard', component: <DashboardTab /> },
    { key: 'users', icon: <User size={16} />, labelKey: 'admin.layout.help.tabs.users', component: <UsersTab /> },
    { key: 'roles', icon: <Lock size={16} />, labelKey: 'admin.layout.help.tabs.roles_permissions', component: <RolesTab /> },
    { key: 'hrm', icon: <Users size={16} />, labelKey: 'admin.layout.help.tabs.hrm', component: <HrmTab /> },
    { key: 'departments', icon: <Building2 size={16} />, labelKey: 'admin.layout.help.tabs.departments', component: <DepartmentsTab /> },
    { key: 'devices', icon: <Laptop size={16} />, labelKey: 'admin.layout.help.tabs.devices', component: <DevicesTab /> },
    { key: 'customers', icon: <Users size={16} />, labelKey: 'admin.layout.help.tabs.customers', component: <CustomersTab /> },
    { key: 'system', icon: <Server size={16} />, labelKey: 'admin.layout.help.tabs.system', component: <SystemTab /> },
    { key: 'settings', icon: <Settings size={16} />, labelKey: 'admin.layout.help.tabs.settings', component: <SettingsTab /> },
    { key: 'tips', icon: <Lightbulb size={16} />, labelKey: 'admin.layout.help.tabs.tips', component: <TipsTab /> },
    { key: 'faq', icon: <HelpCircle size={16} />, labelKey: 'admin.layout.help.tabs.faq', component: <FaqTab /> },
];

const HelpGuide: React.FC = () => {
    const { t } = useTranslation();
    const [activeKey, setActiveKey] = useState<TabKey>('overview');

    const activeItem = NAV_ITEMS.find((item) => item.key === activeKey) ?? NAV_ITEMS[0];

    return (
        <div className="hg-wrapper">
            {/* Sidebar */}
            <aside className="hg-sidebar">
                <div className="hg-sidebar-header">
                    <h2 className="hg-sidebar-title">{t('admin.layout.help.title')}</h2>
                    <p className="hg-sidebar-subtitle">{t('admin.layout.help.description')}</p>
                </div>

                {NAV_ITEMS.map((item) => (
                    <button
                        key={item.key}
                        type="button"
                        className={`hg-nav-btn ${item.key === activeKey ? 'is-active' : ''}`}
                        onClick={() => setActiveKey(item.key)}
                    >
                        <span className="hg-nav-icon">{item.icon}</span>
                        {t(item.labelKey)}
                    </button>
                ))}
            </aside>

            {/* Content */}
            <main className="hg-panel" key={activeKey}>
                {activeItem.component}

                <div className="hg-footer">
                    <Alert
                        message={t('admin.layout.help.support_title')}
                        description={t('admin.layout.help.support_desc')}
                        tone="info"
                        showIcon
                        className="hg-alert"
                    />
                </div>
            </main>
        </div>
    );
};

export default HelpGuide;
