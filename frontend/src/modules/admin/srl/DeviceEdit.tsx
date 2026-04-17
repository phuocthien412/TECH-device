import React, { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowLeft, Save, Pencil, Code, RefreshCw } from 'lucide-react';
import ImageUploader from '../../../components/common/ImageUploader';
import VisualSpecEditor from '../cmp/components/VisualSpecEditor';
import JsonSpecEditor from '../cmp/components/JsonSpecEditor';
import CategorySelect from '../cmp/components/CategorySelect';
import BrandSelect from '../cmp/components/BrandSelect';
import Select from '../../../components/ui/Select';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import type { DeviceRecord, ServiceStatus } from '../../../types/device';
import Card from '../../../components/ui/Card';
import Tag from '../../../components/ui/Tag';
import Empty from '../../../components/ui/Empty';
import Spinner from '../../../components/ui/Spinner';
import { useBreakpoints, getDaysRemaining } from './deviceList/srlDeviceHelpers';
import { useDeviceEditData } from './deviceEdit/useDeviceEditData';
import { useNotify } from '../../../hooks/useNotify';
import '../../../styles/admin/srl/admin-device-detail.css';





const DeviceEdit: React.FC = () => {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const {
        device,
        setDevice,
        editorData,
        loading,
        hasChanges,
        localImages,
        noteValue,
        getServiceDates,
        updateEditorSpecValue,
        handleDataChange,
        updateImages,
        handleSave,
        handleBackToList,
        handleReset,
    } = useDeviceEditData(id, t);

    const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual');
    const screens = useBreakpoints();
    const isMobile = !screens.md;
    const { contextHolder } = useNotify();

    const serviceStatusOptions = useMemo(() => ([
        { value: 'normal', label: t('cmp.device_list.service_status_normal') },
        { value: 'replaced', label: t('cmp.device_list.service_status_replaced') },
        { value: 'exchanged', label: t('cmp.device_list.service_status_exchanged') },
        { value: 'repaired', label: t('cmp.device_list.service_status_repaired') },
    ]), [t]);

    const getServiceStatusMeta = (value?: string): { tone?: React.ComponentProps<typeof Tag>['tone']; label: string } | null => {
        if (!value) return null;
        const match = serviceStatusOptions.find((option) => option.value === value);
        if (match) {
            let tone: React.ComponentProps<typeof Tag>['tone'] = 'neutral';
            if (value === 'normal') tone = 'green';
            if (value === 'replaced') tone = 'blue';
            if (value === 'exchanged') tone = 'purple';
            if (value === 'repaired') tone = 'orange';
            return { tone, label: match.label };
        }
        return { label: value };
    };

    if (loading && !device) {
        return (
            <div className="device-detail-loading">
                <Spinner size={36} label={t('common.loading', 'Loading')} />
            </div>
        );
    }

    if (!device) return <Empty description={t('cmp.device_detail.not_found')} />;

    const todayValue = dayjs().format('YYYY-MM-DD');
    const { startDateObj: startDateValue, endDateObj: endDateValue } = getServiceDates();

    return (
        <div className={`device-detail-container ${isMobile ? 'mobile' : ''}`}>
            {contextHolder}
            <div className={`device-detail-header ${isMobile ? 'mobile' : 'desktop'}`}>
                <div className={`device-detail-header-content ${isMobile ? 'mobile' : ''}`}>
                    <button type="button" className="ui-button ui-button-outline" onClick={handleBackToList}>
                        <ArrowLeft size={16} />
                        {t('cmp.device_detail.back_to_list')}
                    </button>
                    <div className={`device-detail-header-actions ${isMobile ? 'mobile' : ''}`}>
                        <div className="device-edit-header-actions">
                            <button
                                type="button"
                                className="ui-button ui-button-outline"
                                onClick={handleReset}
                                disabled={loading}
                            >
                                <RefreshCw size={16} />
                                {t('cmp.device_detail.reset')}
                            </button>
                            <button
                                type="button"
                                className="ui-button ui-button-primary"
                                onClick={handleSave}
                                disabled={loading || !hasChanges}
                            >
                                <Save size={16} />
                                {t('cmp.device_detail.save_changes')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <Card
                title={
                    <div className="device-detail-title-wrapper">
                        {t('cmp.device_detail.edit_device')}: <span className="device-detail-title-product">{device?.name}</span>
                        {(() => {
                            const end = String(device?.display?.end_date || device?.display?.['End Date'] || '');
                            const days = getDaysRemaining(end);
                            if (days === null) return <Tag className="device-detail-status-tag">{t('cmp.device_list.status_unknown')}</Tag>;
                            if (days < 0) return <Tag tone="red" className="device-detail-status-tag">{t('cmp.device_list.expired')}</Tag>;
                            if (days <= 90) return <Tag tone="orange" className="device-detail-status-tag">{t('cmp.device_list.expiring_label')}</Tag>;
                            return <Tag tone="green" className="device-detail-status-tag">{t('cmp.device_list.active_short')}</Tag>;
                        })()}
                        {(() => {
                            const meta = getServiceStatusMeta(device?.service_status);
                            if (!meta) return null;
                            return <Tag tone={meta.tone} className="device-detail-status-tag">{meta.label}</Tag>;
                        })()}
                    </div>
                }
            >
                <div className="device-edit-grid device-detail-mb-24">
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('common.brand')}</div>
                        <BrandSelect
                            value={device?.brand}
                            onChange={(val) => setDevice((prev: DeviceRecord | null) => (prev ? { ...prev, brand: val } : prev))}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('common.category')}</div>
                        <CategorySelect
                            value={device?.category}
                            onChange={(val) => setDevice((prev: DeviceRecord | null) => (prev ? { ...prev, category: val } : prev))}
                            style={{ width: '100%' }}
                        />
                    </div>
                </div>

                <div className="device-edit-grid device-detail-mb-24">
                    <div className="device-edit-field">
                        <div className="device-detail-label">{t('cmp.device_detail.service_status')}</div>
                        <Select
                            placeholder={t('cmp.device_detail.service_status_placeholder')}
                            value={device?.service_status || ''}
                            onChange={(val) =>
                                setDevice((prev: DeviceRecord | null) =>
                                    prev ? { ...prev, service_status: (val || undefined) as ServiceStatus | undefined } : prev
                                )
                            }
                            options={serviceStatusOptions}
                            allowClear
                        />
                    </div>
                </div>

                {device?.service_status && device.service_status !== 'normal' && (
                    <div className="device-edit-grid device-detail-mb-24">
                        <div className="device-edit-field">
                            <div className="device-detail-label">{t('cmp.device_detail.service_start_date', 'Service Start Date')}</div>
                            <input
                                type="date"
                                className="device-edit-input"
                                value={startDateValue ? startDateValue.format('YYYY-MM-DD') : ''}
                                min={todayValue}
                                onChange={(event) => updateEditorSpecValue('Service Start Date', event.target.value)}
                            />
                        </div>
                        <div className="device-edit-field">
                            <div className="device-detail-label">{t('cmp.device_detail.service_end_date', 'Service End Date')}</div>
                            <input
                                type="date"
                                className="device-edit-input"
                                value={endDateValue ? endDateValue.format('YYYY-MM-DD') : ''}
                                min={(startDateValue || dayjs()).format('YYYY-MM-DD')}
                                onChange={(event) => updateEditorSpecValue('Service End Date', event.target.value)}
                            />
                        </div>
                    </div>
                )}

                <div className="device-detail-mb-24">
                    <div className="device-detail-label">{t('cmp.device_list.note')}</div>
                    <textarea
                        rows={3}
                        className="device-edit-textarea"
                        value={noteValue}
                        placeholder={t('cmp.manual_device.placeholders.note')}
                        onChange={(event) => updateEditorSpecValue('Note', event.target.value)}
                    />
                </div>

                <div className="device-detail-mb-24">
                    <ImageUploader
                        title={t('cmp.device_detail.images')}
                        value={localImages}
                        onChange={updateImages}
                        maxCount={5}
                        variant="card"
                    />
                </div>
            </Card>

            <div className="device-detail-mb-24" />

            <div className="device-edit-tabs">
                <button
                    type="button"
                    className={`device-edit-tab ${activeTab === 'visual' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('visual')}
                >
                    <Pencil size={16} />
                    {t('cmp.device_detail.visual_editor')}
                </button>
                <button
                    type="button"
                    className={`device-edit-tab ${activeTab === 'json' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('json')}
                >
                    <Code size={16} />
                    {t('cmp.device_detail.json_editor')}
                </button>
            </div>

            {activeTab === 'visual' ? (
                <VisualSpecEditor data={editorData || {}} onChange={handleDataChange} />
            ) : (
                <Card className="json-editor-card">
                    <JsonSpecEditor data={editorData || {}} onChange={handleDataChange} />
                </Card>
            )}
        </div>
    );
};

export default DeviceEdit;
