import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../styles/app-breadcrumb.css';

const AppBreadcrumb: React.FC = () => {
    const location = useLocation();
    const { t } = useTranslation();

    const breadcrumbItems = [
        {
            title: <Link to="/admin/dashboard">{t('admin.layout.breadcrumb.home')}</Link>,
        },
        ...location.pathname.split('/').filter(i => i && i !== 'admin').map((item, index, arr) => {
            const url = `/admin/${arr.slice(0, index + 1).join('/')}`;
            const isLast = index === arr.length - 1;

            // Map path segments to translation keys
            // Handle nested paths like hrm/employees, cmp/devices, settings/prompts
            let breadcrumbKey = `admin.layout.breadcrumb.${item}`;

            // Special handling for nested paths
            if (index > 0) {
                const parent = arr[index - 1];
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
                }
            }

            const breadcrumbLabel = t(breadcrumbKey) !== breadcrumbKey
                ? t(breadcrumbKey)
                : item.charAt(0).toUpperCase() + item.slice(1).replace(/_/g, ' ');

            return {
                title: isLast ? (
                    <span>{breadcrumbLabel}</span>
                ) : (
                    <Link to={url}>{breadcrumbLabel}</Link>
                ),
            };
        }),
    ];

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
