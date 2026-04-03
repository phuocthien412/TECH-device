import React, { useState } from 'react';
import { FileSpreadsheet, Download, Lock } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { saveAs } from 'file-saver';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { useNotify } from '../../hooks/useNotify';
import type { ClientDevice, ApiResponse } from '../../types/client';
import type { Brand } from '../../types/brand';
import type { Category } from '../../types/category';
import type { CmpDevice } from '../../types/cmp';
import { usePermissions } from '../../hooks/usePermissions';
import { useAppStore } from '../../store/useAppStore';
import '../../styles/client-profile.css';

const parseDateSafe = (value?: string): Date | null => {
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

const getDaysRemaining = (endDateValue?: string): number | null => {
    if (!endDateValue) return null;
    const end = parseDateSafe(endDateValue);
    if (!end) return null;
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.floor((end.getTime() - todayUTC) / (1000 * 60 * 60 * 24));
};

const formatDate = (value?: string): string => {
    if (!value) return '';
    if (!Number.isNaN(Number(value))) {
        const serial = Number(value);
        const date = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
        if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
    }
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return value;
};

const formatDateDMY = (value?: string): string => {
    if (!value) return '';
    let date: Date;
    if (!Number.isNaN(Number(value))) {
        const serial = Number(value);
        date = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    } else {
        date = new Date(value);
    }
    if (Number.isNaN(date.getTime())) return value;
    const day = String(date.getUTCDate()).padStart(2, '0');
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const year = date.getUTCFullYear();
    return `${day}/${month}/${year}`;
};

type ExportTarget = 'srl' | 'cmp' | 'expiring' | 'brands' | 'categories';


const ExportExcel: React.FC = () => {
    const { t } = useTranslation();
    const { notify, contextHolder } = useNotify();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
    const [loading, setLoading] = useState<ExportTarget | null>(null);

    const canExport = hasPermission('settings.export');

    const exportSrlDevices = async () => {
        setLoading('srl');
        try {
            const res = await axiosClient.get<ApiResponse<ClientDevice[]>>('/srl/devices', {
                params: { limit: 10000 },
            });
            const devices = (res as unknown as ApiResponse<ClientDevice[]>).data || [];

            const ExcelJS = await import('exceljs');
            const wb = new ExcelJS.Workbook();

            const makeGetVal = (disp: Record<string, unknown>) => (keys: string[]) => {
                for (const k of keys) {
                    const v = disp[k];
                    if (v !== undefined && v !== null) return String(v);
                }
                return '';
            };

            // === Sheet 1: Customer_Requests ===
            const wsCustomer = wb.addWorksheet('Customer_Requests');
            wsCustomer.addRow([
                'Contract_ID',
                'Deal_Name',
                'ENDUSER',
                'NAME PIC',
                // 'Email',
                // 'Phone',
                'SI',
                'NAME PIC (SI)',
                'Email (SI)',
                'Phone (SI)',
                'DISTRIBUTOR',
                // 'Email (Distributor)',
                // 'Phone (Distributor)'
            ]);
            wsCustomer.getRow(1).font = { bold: true };

            // Deduplicate by Contract_ID and Deal_Name
            const contractsMap = new Map<string, { disp: Record<string, unknown>; getVal: (keys: string[]) => string }>();
            devices.forEach((d) => {
                const disp = (d.display || {}) as Record<string, unknown>;
                const getVal = makeGetVal(disp);
                const contractId = getVal(['Contract ID', 'contract_id']) || '';
                const dealName = getVal(['Deal Name', 'deal_name']) || '';
                const key = `${contractId}_${dealName}`;
                if (!contractsMap.has(key)) {
                    contractsMap.set(key, { disp, getVal });
                }
            });

            contractsMap.forEach((c) => {
                const { getVal } = c;
                wsCustomer.addRow([
                    getVal(['Contract ID', 'contract_id']),
                    getVal(['Deal Name', 'deal_name']),
                    getVal(['End User', 'end_user', 'ENDUSER']),
                    getVal(['Customer PIC', 'customer_pic', 'NAME PIC']),
                    // getVal(['Customer Email', 'customer_email', 'Email']),
                    // getVal(['Customer Phone', 'customer_phone', 'Phone']),
                    getVal(['SI', 'si']),
                    getVal(['SI PIC', 'si_pic', 'NAME PIC (SI)']),
                    getVal(['SI Email', 'si_email', 'Email (SI)']),
                    getVal(['SI Phone', 'si_phone', 'Phone (SI)']),
                    getVal(['Distributor', 'distributor']),
                    // getVal(['Distributor Email', 'distributor_email', 'Email (Distributor)']),
                    // getVal(['Distributor Phone', 'distributor_phone', 'Phone (Distributor)'])
                ]);
            });
            wsCustomer.columns.forEach((col) => { col.width = 20; });

            // === Sheet 2: Devices ===
            const wsDevices = wb.addWorksheet('Devices');
            wsDevices.addRow([
                'Contract_ID', 'Deal_Name', 'SI', 'PRODUCT/MODEL', 'SERIAL NUMBER',
                'QUANTITY', 'Service Level Agreement (SLA)', 'Year', 'SLA',
                'START DATE (DD/MM/YYYY)', 'END DATE (DD/MM/YYYY)', 'Status', 'Note'
            ]);
            wsDevices.getRow(1).font = { bold: true };

            devices.forEach((d) => {
                const disp = (d.display || {}) as Record<string, unknown>;
                const getVal = makeGetVal(disp);
                wsDevices.addRow([
                    getVal(['Contract ID', 'contract_id']),
                    getVal(['Deal Name', 'deal_name']),
                    getVal(['SI', 'si']),
                    getVal(['Product Model', 'product_model']) || d.name || '',
                    getVal(['Serial Number', 'serial_number']),
                    getVal(['Quantity', 'quantity']),
                    getVal(['Service Level Agreement', 'service_level_agreement']),
                    getVal(['Maintenance Year', 'maintenance_year', 'Year']),
                    getVal(['SLA', 'sla']),
                    formatDateDMY(getVal(['Start Date', 'start_date'])),
                    formatDateDMY(getVal(['End Date', 'end_date'])),
                    (() => {
                        const endDate = getVal(['End Date', 'end_date']);
                        const days = getDaysRemaining(endDate);
                        if (days === null) return '-';
                        if (days < 0) return 'Hết hạn';
                        if (days <= 30) return 'Sắp hết hạn';
                        return 'Còn hạn';
                    })(),
                    (() => {
                        const note = getVal(['Note', 'note']);
                        const noteStr = (note !== null && note !== undefined) ? String(note) : '';
                        return noteStr.trim().startsWith('=') ? '' : note;
                    })(),
                ]);
            });
            wsDevices.columns.forEach((col) => { col.width = 20; });

            // === Sheet 3: Dropdowns ===
            const wsDropdowns = wb.addWorksheet('Dropdowns');
            wsDropdowns.addRow(['List Name', 'Values', '', 'Year']);
            wsDropdowns.getRow(1).font = { bold: true };
            wsDropdowns.addRow(['Stages', 'Request', '', '1Y']);
            wsDropdowns.addRow(['', 'Progress', '', '3Y']);
            wsDropdowns.addRow(['', 'Done', '', '5Y']);
            wsDropdowns.addRow(['', 'Close']);

            wsDropdowns.addRow([]); // Blank row
            wsDropdowns.addRow(['Stage_Map']);
            wsDropdowns.addRow(['Stage', 'Percent_Complete']);
            const mapHeaderRow = wsDropdowns.lastRow;
            if (mapHeaderRow) mapHeaderRow.font = { bold: true };
            wsDropdowns.addRow(['Request', '10%']);
            wsDropdowns.addRow(['Progress', '60%']);
            wsDropdowns.addRow(['Done', '100%']);
            wsDropdowns.addRow(['Close', '0%']);
            wsDropdowns.columns.forEach((col) => { col.width = 15; });

            const buf = await wb.xlsx.writeBuffer();
            saveAs(new Blob([buf]), 'srl_devices.xlsx');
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
            const res = await axiosClient.get('/cmp/devices', { params: { limit: 10000 } });
            const devices = ((res as any)?.data || []) as CmpDevice[];

            const ExcelJS = await import('exceljs');
            const wb = new ExcelJS.Workbook();

            // === Sheet 1: List ===
            const wsList = wb.addWorksheet('List');
            const listHeaders = ['Name', 'Brand', 'Category', 'Part Number', 'Description', 'Active', 'Visible', 'Created At'];
            wsList.addRow(listHeaders);
            wsList.getRow(1).font = { bold: true };
            devices.forEach((d) => {
                wsList.addRow([
                    d.name || '',
                    d.brand || '',
                    d.category || '',
                    d.part_number || '',
                    d.description || '',
                    d.is_active ? 'Yes' : 'No',
                    d.is_visible ? 'Yes' : 'No',
                    d.created_at ? new Date(d.created_at).toISOString().slice(0, 10) : '',
                ]);
            });
            wsList.columns.forEach((col) => { col.width = 20; });

            // === Sheet 2: Detail (dynamic display/spec fields) ===
            const wsDetail = wb.addWorksheet('Detail');
            const displayKeysSet = new Set<string>();
            devices.forEach((d) => {
                const order: string[] = (d.spec_order as string[] | undefined) || Object.keys(d.display || {});
                order.filter((k) => k !== 'Customer Email' && k !== 'customer_email' && k !== 'Customer Phone' && k !== 'customer_phone').forEach((k) => displayKeysSet.add(k));
            });
            const displayKeys = Array.from(displayKeysSet);

            wsDetail.addRow(['Name', 'Brand', 'Category', ...displayKeys]);
            wsDetail.getRow(1).font = { bold: true };
            devices.forEach((d) => {
                const disp = (d.display || {}) as Record<string, unknown>;
                const displayVals = displayKeys.map((k) => {
                    const v = disp[k];
                    if (v === undefined || v === null) return '';
                    if (Array.isArray(v)) return v.join(', ');
                    return String(v);
                });
                wsDetail.addRow([d.name || '', d.brand || '', d.category || '', ...displayVals]);
            });
            wsDetail.columns.forEach((col) => { col.width = 22; });
            const buf = await wb.xlsx.writeBuffer();
            saveAs(new Blob([buf]), 'cmp_devices.xlsx');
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
            const all = (res as unknown as ApiResponse<ClientDevice[]>).data || [];
            const devices = all.filter((d) => {
                const disp = (d.display || {}) as Record<string, unknown>;
                const endDate = (disp['End Date'] as string) || (disp['end_date'] as string) || '';
                const days = getDaysRemaining(endDate);
                return days !== null && days <= 30;
            });

            const ExcelJS = await import('exceljs');
            const wb = new ExcelJS.Workbook();

            const makeGetValExp = (disp: Record<string, unknown>) => (keys: string[]) => {
                for (const k of keys) {
                    const v = disp[k];
                    if (v !== undefined && v !== null) return String(v);
                }
                return '';
            };

            // === Sheet 1: List ===
            const wsList = wb.addWorksheet('List');
            wsList.addRow(['Name', 'Brand', 'Category', 'Contract ID', 'End User', 'End Date', 'Days Remaining', 'Status', 'Service Status']);
            wsList.getRow(1).font = { bold: true };
            devices.forEach((d) => {
                const disp = (d.display || {}) as Record<string, unknown>;
                const getVal = makeGetValExp(disp);
                const endDate = getVal(['End Date', 'end_date']);
                const days = getDaysRemaining(endDate);
                wsList.addRow([
                    d.name || '',
                    d.brand || getVal(['Brand', 'brand']),
                    d.category || getVal(['Category', 'category']),
                    getVal(['Contract ID', 'contract_id']),
                    getVal(['End User', 'end_user', 'ENDUSER']),
                    formatDate(endDate),
                    days !== null ? days : '',
                    days !== null && days < 0 ? 'Hết hạn' : 'Sắp hết hạn',
                    d.service_status || getVal(['Service Status', 'service_status']),
                ]);
            });
            wsList.columns.forEach((col) => { col.width = 20; });

            // === Sheet 2: Detail (all dynamic display fields) ===
            const wsDetail = wb.addWorksheet('Detail');
            const displayKeysSet = new Set<string>();
            devices.forEach((d) => {
                Object.keys(d.display || {}).filter((k) => k !== 'Customer Email' && k !== 'customer_email' && k !== 'Customer Phone' && k !== 'customer_phone').forEach((k) => displayKeysSet.add(k));
            });
            const displayKeys = Array.from(displayKeysSet);
            wsDetail.addRow(['Name', 'Brand', 'Category', ...displayKeys]);
            wsDetail.getRow(1).font = { bold: true };
            devices.forEach((d) => {
                const disp = (d.display || {}) as Record<string, unknown>;
                const displayVals = displayKeys.map((k) => {
                    const v = disp[k];
                    if (v === undefined || v === null) return '';
                    if (Array.isArray(v)) return v.join(', ');
                    return String(v);
                });
                wsDetail.addRow([d.name || '', d.brand || '', d.category || '', ...displayVals]);
            });
            wsDetail.columns.forEach((col) => { col.width = 22; });

            const buf = await wb.xlsx.writeBuffer();
            saveAs(new Blob([buf]), 'expiring_devices.xlsx');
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
            const res = await axiosClient.get('/brands');
            const brands = ((res as any)?.data || []) as Brand[];

            const ExcelJS = await import('exceljs');
            const wb = new ExcelJS.Workbook();
            const ws = wb.addWorksheet('Brands');

            ws.addRow(['Name', 'Slug', 'Active', 'Created At']);
            ws.getRow(1).font = { bold: true };

            brands.forEach((b) => {
                ws.addRow([
                    b.name || '',
                    b.slug || '',
                    b.is_active ? 'Yes' : 'No',
                    b.created_at ? new Date(b.created_at).toISOString().slice(0, 10) : '',
                ]);
            });

            ws.columns.forEach((col) => { col.width = 20; });
            const buf = await wb.xlsx.writeBuffer();
            saveAs(new Blob([buf]), 'brands.xlsx');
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
            const res = await axiosClient.get('/categories');
            const categories = ((res as any)?.data || []) as Category[];

            const flattenCategories = (list: Category[], parentName = ''): Array<Record<string, string>> => {
                const rows: Array<Record<string, string>> = [];
                list.forEach((c) => {
                    rows.push({
                        name: c.name || '',
                        slug: c.slug || '',
                        parent: parentName,
                        active: c.is_active ? 'Yes' : 'No',
                        created_at: c.created_at ? new Date(c.created_at).toISOString().slice(0, 10) : '',
                    });
                    if (c.children?.length) {
                        rows.push(...flattenCategories(c.children, c.name));
                    }
                });
                return rows;
            };

            const rows = flattenCategories(categories);

            const ExcelJS = await import('exceljs');
            const wb = new ExcelJS.Workbook();
            const ws = wb.addWorksheet('Categories');

            ws.addRow(['Name', 'Slug', 'Parent', 'Active', 'Created At']);
            ws.getRow(1).font = { bold: true };

            rows.forEach((r) => {
                ws.addRow([r.name, r.slug, r.parent, r.active, r.created_at]);
            });

            ws.columns.forEach((col) => { col.width = 20; });
            const buf = await wb.xlsx.writeBuffer();
            saveAs(new Blob([buf]), 'categories.xlsx');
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

            <Card className="client-profile-card" title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FileSpreadsheet size={18} />
                    <span>{t('admin.export.title')}</span>
                </div>
            }>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                    {canExport ? (
                        exportItems.map((item, idx) => (
                            <div
                                key={item.key}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '16px 0',
                                    borderBottom: idx < exportItems.length - 1 ? '1px solid var(--border-color, #e2e8f0)' : 'none',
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
