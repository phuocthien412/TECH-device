import React, { useState } from 'react';
import { Download, FileSpreadsheet, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { saveAs } from 'file-saver';
import type { Workbook } from 'exceljs';
import axiosClient from '../../api/axiosClient';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { useNotify } from '../../hooks/useNotify';
import { usePermissions } from '../../hooks/usePermissions';
import { useAppStore } from '../../store/useAppStore';
import type { ApiResponse, ClientDevice } from '../../types/client';
import type { Brand } from '../../types/brand';
import type { Category } from '../../types/category';
import type { CmpDevice } from '../../types/cmp';
import {
    buildBrandsWorkbook,
    buildCategoriesWorkbook,
    buildCmpDevicesWorkbook,
    buildExpiringDevicesWorkbook,
    buildSrlDevicesWorkbook,
} from './export-excel/workbookBuilders';
import '../../styles/client/profile/client-profile.css';

type ExportTarget = 'srl' | 'cmp' | 'expiring' | 'brands' | 'categories';

const ExportExcel: React.FC = () => {
    const { t } = useTranslation();
    const { notify, contextHolder } = useNotify();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
    const [loading, setLoading] = useState<ExportTarget | null>(null);

    const canExport = hasPermission('settings.export');

    const saveWorkbook = async (workbook: Workbook, fileName: string) => {
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(new Blob([buffer]), fileName);
    };

    const getFormattedDate = () => {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        return `${yyyy}.${mm}.${dd}`;
    };

    const generateExportFileName = (contentName: string, version = 'v1.0') => {
        return `TEC-DOC-${contentName}-${version}-${getFormattedDate()}.xlsx`;
    };

    const exportSrlDevices = async () => {
        setLoading('srl');
        try {
            const res = await axiosClient.get<ApiResponse<ClientDevice[]>>('/srl/devices', {
                params: { limit: 10000 },
            });
            const devices = (res as unknown as ApiResponse<ClientDevice[]>).data || [];
            const workbook = await buildSrlDevicesWorkbook(devices);
            await saveWorkbook(workbook, generateExportFileName('ThietBiSRL'));
            notify('success', t('common.success'), t('admin.export.success'));
        } catch (err) {
            console.error(err);
            notify('error', t('common.error'), t('admin.export.failed'));
        } finally {
            setLoading(null);
        }
    };

    const exportCmpDevices = async () => {
        setLoading('cmp');
        try {
            const res = await axiosClient.get<ApiResponse<CmpDevice[]>>('/cmp/devices', { params: { limit: 10000 } });
            const devices = (res as unknown as ApiResponse<CmpDevice[]>).data || [];
            const workbook = await buildCmpDevicesWorkbook(devices);
            await saveWorkbook(workbook, generateExportFileName('ThietBiCMP'));
            notify('success', t('common.success'), t('admin.export.success'));
        } catch (err) {
            console.error(err);
            notify('error', t('common.error'), t('admin.export.failed'));
        } finally {
            setLoading(null);
        }
    };

    const exportExpiringDevices = async () => {
        setLoading('expiring');
        try {
            const res = await axiosClient.get<ApiResponse<ClientDevice[]>>('/srl/devices', {
                params: { limit: 10000 },
            });
            const devices = (res as unknown as ApiResponse<ClientDevice[]>).data || [];
            const workbook = await buildExpiringDevicesWorkbook(devices);
            await saveWorkbook(workbook, generateExportFileName('ThietBiSapHetHan'));
            notify('success', t('common.success'), t('admin.export.success'));
        } catch (err) {
            console.error(err);
            notify('error', t('common.error'), t('admin.export.failed'));
        } finally {
            setLoading(null);
        }
    };

    const exportBrands = async () => {
        setLoading('brands');
        try {
            const res = await axiosClient.get<ApiResponse<Brand[]>>('/brands');
            const brands = (res as unknown as ApiResponse<Brand[]>).data || [];
            const workbook = await buildBrandsWorkbook(brands);
            await saveWorkbook(workbook, generateExportFileName('ThuongHieu'));
            notify('success', t('common.success'), t('admin.export.success'));
        } catch (err) {
            console.error(err);
            notify('error', t('common.error'), t('admin.export.failed'));
        } finally {
            setLoading(null);
        }
    };

    const exportCategories = async () => {
        setLoading('categories');
        try {
            const res = await axiosClient.get<ApiResponse<Category[]>>('/categories');
            const categories = (res as unknown as ApiResponse<Category[]>).data || [];
            const workbook = await buildCategoriesWorkbook(categories);
            await saveWorkbook(workbook, generateExportFileName('DanhMuc'));
            notify('success', t('common.success'), t('admin.export.success'));
        } catch (err) {
            console.error(err);
            notify('error', t('common.error'), t('admin.export.failed'));
        } finally {
            setLoading(null);
        }
    };

    const exportItems: Array<{
        key: ExportTarget;
        label: string;
        description: string;
        onExport: () => void;
    }> = [
        {
            key: 'srl',
            label: t('admin.export.srl_label'),
            description: t('admin.export.srl_desc'),
            onExport: exportSrlDevices,
        },
        {
            key: 'cmp',
            label: t('admin.export.cmp_label'),
            description: t('admin.export.cmp_desc'),
            onExport: exportCmpDevices,
        },
        {
            key: 'expiring',
            label: t('admin.export.expiring_label'),
            description: t('admin.export.expiring_desc'),
            onExport: exportExpiringDevices,
        },
        {
            key: 'brands',
            label: t('admin.export.brands_label'),
            description: t('admin.export.brands_desc'),
            onExport: exportBrands,
        },
        {
            key: 'categories',
            label: t('admin.export.categories_label'),
            description: t('admin.export.categories_desc'),
            onExport: exportCategories,
        },
    ];

    return (
        <div className="client-profile-page">
            {contextHolder}
            <div className="client-profile-header">
                <div>
                    <div className="client-profile-title-row">
                        <h2>{t('admin.export.title')}</h2>
                    </div>
                    <p>{t('admin.export.subtitle')}</p>
                </div>
            </div>

            <Card
                className="client-profile-card"
                title={(
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <FileSpreadsheet size={18} />
                        <span>{t('admin.export.title')}</span>
                    </div>
                )}
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                    {canExport ? (
                        exportItems.map((item, index) => (
                            <div
                                key={item.key}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '16px 0',
                                    borderBottom: index < exportItems.length - 1 ? '1px solid var(--border-color, #e2e8f0)' : 'none',
                                    gap: 16,
                                }}
                            >
                                <div>
                                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>
                                        {item.label}
                                    </div>
                                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                                        {item.description}
                                    </div>
                                </div>
                                <Button
                                    variant="secondary"
                                    icon={<Download size={15} />}
                                    loading={loading === item.key}
                                    disabled={loading !== null && loading !== item.key}
                                    onClick={item.onExport}
                                    size="small"
                                >
                                    {t('admin.export.btn')}
                                </Button>
                            </div>
                        ))
                    ) : (
                        <div style={{ padding: '24px 0', textAlign: 'center' }}>
                            <Lock size={40} color="#94a3b8" style={{ marginBottom: 12 }} />
                            <div style={{ color: 'var(--text-secondary)' }}>
                                {t('admin.role_permissions.no_permission_hint', 'You do not have permission to access these export actions.')}
                            </div>
                        </div>
                    )}
                </div>
            </Card>
        </div>
    );
};

export default ExportExcel;
