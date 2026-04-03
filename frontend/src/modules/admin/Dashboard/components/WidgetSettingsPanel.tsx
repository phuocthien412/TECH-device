import React from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, LayoutGrid } from 'lucide-react';
import type { WidgetConfig, WidgetId } from '../hooks/useDashboardLayout';

interface WidgetSettingsPanelProps {
    layout: WidgetConfig[];
    onToggleVisibility: (id: WidgetId) => void;
    onReset: () => void;
    onClose: () => void;
}

const WIDGET_NAMES: Record<WidgetId, string> = {
    'device-growth': 'admin.dashboard.widgets.device_growth',
    'brand-status': 'admin.dashboard.widgets.brand_status',
    'category-status': 'admin.dashboard.widgets.category_status',
    'cpu-usage': 'admin.dashboard.widgets.cpu_usage',
    'memory-usage': 'admin.dashboard.widgets.memory_usage',
    'trend-chart': 'admin.dashboard.widgets.trend_chart',
    'recent-devices': 'admin.dashboard.widgets.recent_devices',
    'taxonomy-snapshot': 'admin.dashboard.widgets.taxonomy_snapshot',
};

const WidgetSettingsPanel: React.FC<WidgetSettingsPanelProps> = ({
    layout,
    onToggleVisibility,
    onReset,
    onClose
}) => {
    const { t } = useTranslation();

    return (
        <div className="admin-dashboard-widget-settings">
            <div className="admin-dashboard-widget-settings-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    <LayoutGrid size={16} />
                    {t('admin.dashboard.customize_layout', 'Customize Layout')}
                </div>
                <button type="button" className="admin-dashboard-widget-settings-close" onClick={onClose}>&times;</button>
            </div>
            
            <p className="admin-dashboard-widget-settings-desc">
                {t('admin.dashboard.customize_layout_desc', 'Toggle visibility and drag widgets to arrange.')}
            </p>

            <div className="admin-dashboard-widget-list">
                {layout.map((widget) => (
                    <div key={widget.id} className="admin-dashboard-widget-toggle-item">
                        <span>{t(WIDGET_NAMES[widget.id] || widget.id, widget.id)}</span>
                        <button
                            type="button"
                            className={`admin-dashboard-visibility-btn ${widget.visible ? 'is-visible' : 'is-hidden'}`}
                            onClick={() => onToggleVisibility(widget.id)}
                            title={widget.visible ? t('common.hide', 'Hide') : t('common.show', 'Show')}
                        >
                            {widget.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                        </button>
                    </div>
                ))}
            </div>

            <div className="admin-dashboard-widget-settings-footer">
                <button type="button" className="ui-button ui-button-outline" onClick={onReset} style={{ width: '100%', justifyContent: 'center' }}>
                    {t('common.reset_default', 'Reset to Default')}
                </button>
            </div>
        </div>
    );
};

export default WidgetSettingsPanel;
