import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/admin/app-breadcrumb/app-breadcrumb.css';

const AppBreadcrumb: React.FC = () => {
    const location = useLocation();
    const { t } = useTranslation();

    const pathSegments = location.pathname.split('/').filter(i => i && i !== 'admin');
    const breadcrumbItems = [
        {
            title: <Link to="/admin/dashboard">{t('admin.layout.breadcrumb.home')}</Link>,
        },
    ];

    pathSegments.forEach((item, index) => {
        // Skip 'srl' or 'cmp' if the next segment is 'overview' or 'customers'
        if ((item === 'srl' || item === 'cmp') && index < pathSegments.length - 1) {
            const next = pathSegments[index + 1];
            if (next === 'overview' || next === 'customers') {
                return;
            }
        }

        const url = `/admin/${pathSegments.slice(0, index + 1).join('/')}`;
        const isLast = index === pathSegments.length - 1;

        // Map path segments to translation keys
        let breadcrumbKey = `admin.layout.breadcrumb.${item}`;

        // Special handling for nested paths (use true parent from pathSegments)
        if (index > 0) {
            const parent = pathSegments[index - 1];
            if (parent === 'hrm' && item === 'employees') {
                breadcrumbKey = 'admin.layout.breadcrumb.employees';
            } else if (parent === 'cmp') {
                if (item === 'devices') {
                    breadcrumbKey = 'admin.layout.breadcrumb.devices';
                } else if (item === 'brands') {
                    breadcrumbKey = 'admin.layout.breadcrumb.brands';
                } else if (item === 'categories') {
                    breadcrumbKey = 'admin.layout.breadcrumb.categories';
                } else if (item === 'manual') {
                    breadcrumbKey = 'admin.layout.breadcrumb.manual_device';
                } else if (item === 'customers') {
                    breadcrumbKey = 'admin.layout.breadcrumb.customers';
                } else if (item === 'overview') {
                    breadcrumbKey = 'admin.layout.breadcrumb.overview';
                } else if (item === 'expiring') {
                    breadcrumbKey = 'admin.layout.breadcrumb.expiring';
                }
            } else if (parent === 'settings' && item === 'prompts') {
                breadcrumbKey = 'admin.layout.breadcrumb.prompts';
            } else if (parent === 'settings' && item === 'roles') {
                breadcrumbKey = 'admin.layout.breadcrumb.roles';
            } else if (parent === 'settings' && item === 'reports') {
                breadcrumbKey = 'admin.layout.breadcrumb.reports';
            } else if (parent === 'admin' && item === 'email') {
                // This 'admin' check might be redundant given pathSegments content but keeping for safety
                breadcrumbKey = 'admin.layout.breadcrumb.email';
            } else if (parent === 'email' && item === 'smtp') {
                breadcrumbKey = 'admin.layout.breadcrumb.smtp';
            } else if (parent === 'email' && item === 'send') {
                breadcrumbKey = 'admin.layout.breadcrumb.send_mail';
            } else if (parent === 'email' && item === 'history') {
                breadcrumbKey = 'admin.layout.breadcrumb.email_history';
            } else if (parent === 'email' && item === 'test') {
                breadcrumbKey = 'admin.layout.breadcrumb.email_test';
            }
        }

        let breadcrumbLabel = t(breadcrumbKey) !== breadcrumbKey
            ? t(breadcrumbKey)
            : item.charAt(0).toUpperCase() + item.slice(1).replace(/_/g, ' ');

        // Further label fine-tuning
        if (index > 0) {
            const parent = pathSegments[index - 1];
            if (parent === 'email') {
                if (item === 'smtp') breadcrumbLabel = t('admin.smtp.menu', 'SMTP');
                else if (item === 'send') breadcrumbLabel = t('admin.email.send_menu', 'Gửi mail');
                else if (item === 'history') breadcrumbLabel = t('admin.email.history_menu', 'Lịch sử mail');
                else if (item === 'test') breadcrumbLabel = t('admin.email.test_menu', 'Test auto gửi');
            }
        }

        const nonClickableSegments = ['srl', 'cmp', 'hrm', 'settings', 'email'];
        breadcrumbItems.push({
            title: (isLast || nonClickableSegments.includes(item)) ? (
                <span>{breadcrumbLabel}</span>
            ) : (
                <Link to={url}>{breadcrumbLabel}</Link>
            ),
        });
    });

    return (
        <nav className="app-breadcrumb" aria-label="Breadcrumb">
            <ol>
                {breadcrumbItems.map((item, index) => (
                    <li key={index}>
                        {item.title}
                        {index < breadcrumbItems.length - 1 && <span className="app-breadcrumb-separator">/</span>}
                    </li>
                ))}
            </ol>
        </nav>
    );
};

export default AppBreadcrumb;
