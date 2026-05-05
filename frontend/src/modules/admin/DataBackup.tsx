import React, { useState, useRef } from 'react';
import { Database, Download, Upload, AlertTriangle, FileJson, Loader2, CircleDot, Circle, ArrowLeft, Files, FileStack } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useTranslation } from 'react-i18next';
import { saveAs } from 'file-saver';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import { notificationService } from '../../services/notificationService';
import '../../styles/admin/data-backup/data-backup.css';

const DATA_SECTIONS = [
    { key: 'devices', label: 'SRL Devices', color: 'blue' },
    { key: 'cmp_devices', label: 'CMP Devices', color: 'green' },
    { key: 'brands', label: 'Brands', color: 'orange' },
    { key: 'categories', label: 'Categories', color: 'purple' },
] as const;

type DataSectionKey = typeof DATA_SECTIONS[number]['key'];
type ViewMode = 'selector' | 'export' | 'import';
type ExportType = 'combined' | 'separate';

interface BackupData {
    version: string;
    timestamp: string;
    data: Record<string, unknown[]>;
    section?: string;
}

const DataBackup: React.FC = () => {
    const { t } = useTranslation();
    const [viewMode, setViewMode] = useState<ViewMode>('selector');
    const [exportType, setExportType] = useState<ExportType>('combined');
    const [loading, setLoading] = useState(false);
    const [importing, setImporting] = useState(false);
    const [importLog, setImportLog] = useState<string[]>([]);
    const [selectedSection, setSelectedSection] = useState<DataSectionKey>('devices');
    
    const fileInputRef = useRef<HTMLInputElement>(null);

    const selectSection = (key: DataSectionKey) => {
        setSelectedSection(key);
    };

    const handleExport = async () => {
        const sectionsToExport = exportType === 'combined' 
            ? DATA_SECTIONS.map(s => s.key) 
            : [selectedSection];

        if (sectionsToExport.length === 0) {
            notificationService.alert(t('common.warning'), t('admin.backup.msg.select_required'), 'warning');
            return;
        }

        setLoading(true);
        try {
            const urlMap: Record<DataSectionKey, string> = {
                devices: '/srl/devices',
                cmp_devices: '/cmp/devices',
                brands: '/brands',
                categories: '/categories'
            };

            if (exportType === 'combined') {
                const requests = sectionsToExport.map(section => 
                    axiosClient.get(urlMap[section as DataSectionKey], { params: { limit: 10000 } })
                );
                const results = await Promise.all(requests);
                
                const backupData: BackupData = {
                    version: '1.2',
                    timestamp: new Date().toISOString(),
                    data: {}
                };

                sectionsToExport.forEach((section, index) => {
                    backupData.data[section] = ((results[index] as unknown) as { data: unknown[] }).data || [];
                });

                const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
                saveAs(blob, `backup_all_${new Date().toISOString().split('T')[0]}.json`);
            } else {
                for (const section of sectionsToExport) {
                    const res = await axiosClient.get(urlMap[section as DataSectionKey], { params: { limit: 10000 } });
                    const backupData: BackupData = {
                        version: '1.2',
                        section,
                        timestamp: new Date().toISOString(),
                        data: { [section]: ((res as unknown) as { data: unknown[] }).data || [] }
                    };
                    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
                    saveAs(blob, `backup_${section}_${new Date().toISOString().split('T')[0]}.json`);
                    await new Promise(r => setTimeout(r, 300));
                }
            }

            notificationService.alert(t('common.success'), t('admin.backup.msg.export_success'), 'success');
        } catch (error) {
            console.error('Backup failed', error);
            notificationService.alert(t('common.error'), t('admin.backup.msg.export_failed'), 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleImportClick = () => fileInputRef.current?.click();

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);
                if (!json.data) {
                    notificationService.alert(t('common.error'), t('admin.backup.msg.invalid_format'), 'error');
                    return;
                }

                const d = (json.data.devices || json.data.srl_devices)?.length || 0;
                const c = json.data.cmp_devices?.length || 0;
                const b = json.data.brands?.length || 0;
                const cat = json.data.categories?.length || 0;

                const confirm = await notificationService.confirm(
                    t('admin.backup.import_confirm_title'),
                    t('admin.backup.import_confirm_desc', { d, c, b, cat })
                );

                if (confirm.isConfirmed) {
                    processImport(json.data);
                }
            } catch (err) {
                console.error('Parse failed', err);
                notificationService.alert(t('common.error'), t('admin.backup.msg.parse_error'), 'error');
            } finally {
                if (fileInputRef.current) fileInputRef.current.value = '';
            }
        };
        reader.readAsText(file);
    };

    const processImport = async (data: BackupData['data']) => {
        setImporting(true);
        setImportLog([]);
        const logs: string[] = [];

        const logMsg = (msg: string) => {
            logs.push(`${new Date().toLocaleTimeString()}: ${msg}`);
            setImportLog([...logs]);
        };

        try {
            if (data.categories?.length) {
                logMsg(`Importing ${data.categories.length} categories...`);
                for (const item of data.categories as Record<string, unknown>[]) {
                    try {
                        const { _id, created_at, updated_at, children, ...cleanItem } = item;
                        await axiosClient.post('/categories', cleanItem);
                    } catch (e) {}
                }
                logMsg('Categories ok.');
            }

            if (data.brands?.length) {
                logMsg(`Importing ${data.brands.length} brands...`);
                for (const item of data.brands as Record<string, unknown>[]) {
                    try {
                        const { _id, created_at, updated_at, ...cleanItem } = item;
                        await axiosClient.post('/brands', cleanItem);
                    } catch (e) {} 
                }
                logMsg('Brands ok.');
            }

            if (data.cmp_devices?.length) {
                logMsg(`Importing ${data.cmp_devices.length} CMP devices...`);
                for (const item of data.cmp_devices as Record<string, unknown>[]) {
                    try {
                        const { _id, created_at, updated_at, ...cleanItem } = item;
                        await axiosClient.post('/cmp/devices', cleanItem);
                    } catch (e) {}
                }
                logMsg('CMP devices ok.');
            }

            const srlData = (data.devices || data.srl_devices) as Record<string, unknown>[] | undefined;
            if (srlData?.length) {
                logMsg(`Importing ${srlData.length} SRL devices...`);
                for (const item of srlData) {
                    try {
                        const { _id, created_at, updated_at, ...cleanItem } = item;
                        await axiosClient.post('/srl/devices', cleanItem);
                    } catch (e) {}
                }
                logMsg('SRL devices ok.');
            }

            notificationService.alert(t('common.success'), t('admin.backup.msg.import_success'), 'success');
        } catch (error) {
            console.error('Import failed', error);
            notificationService.alert(t('common.error'), t('admin.backup.msg.import_failed'), 'error');
        } finally {
            setImporting(false);
        }
    };

    return (
        <div className="role-permissions-container">
            
            <div className="backup-header">
                <div className="backup-header-content">
                    <Database size={32} className="backup-title-icon" />
                    <div className="backup-title-group">
                        <h2 className="backup-title">{t('admin.backup.title')}</h2>
                        <p className="backup-subtitle">{t('admin.backup.subtitle')}</p>
                    </div>
                </div>
            </div>

            {viewMode === 'selector' && (
                <div className="backup-selector-grid">
                    <Card 
                        className="selector-card animate-scale-in" 
                        onClick={() => setViewMode('export')}
                    >
                        <div className="selector-card-icon-wrapper export-icon-bg">
                            <Download size={48} className="export-icon-color" />
                        </div>
                        <h3 className="selector-card-title">{t('admin.backup.export_section')}</h3>
                        <p className="selector-card-desc">{t('admin.backup.export_desc')}</p>
                    </Card>

                    <Card 
                        className="selector-card animate-scale-in" 
                        onClick={() => setViewMode('import')}
                    >
                        <div className="selector-card-icon-wrapper import-icon-bg">
                            <Upload size={48} className="import-icon-color" />
                        </div>
                        <h3 className="selector-card-title">{t('admin.backup.import_section')}</h3>
                        <p className="selector-card-desc">{t('admin.backup.import_desc')}</p>
                    </Card>
                </div>
            )}

            {viewMode === 'export' && (
                <div className="backup-view-container animate-fade-up">
                    <Card className="backup-view-card">
                        <div className="backup-view-header">
                            <div className="backup-view-header-left">
                                <div className="backup-view-header-icon export-icon-bg export-icon-color">
                                    <Download size={24} />
                                </div>
                                <h3 className="backup-view-header-title">{t('admin.backup.export_section')}</h3>
                            </div>
                            <button className="back-btn-integrated" onClick={() => setViewMode('selector')}>
                                <ArrowLeft size={18} />
                                {t('admin.backup.back_to_selector')}
                            </button>
                        </div>

                        <div className="backup-option-group">
                            <div className="backup-option-label">
                                {t('admin.backup.export_type_label')}
                            </div>
                            <div className="export-type-grid">
                                <div 
                                    onClick={() => setExportType('combined')}
                                    className={`export-type-item ${exportType === 'combined' ? 'active' : ''}`}
                                >
                                    <FileStack size={32} className="export-type-icon" />
                                    <div className="export-type-label">{t('admin.backup.export_type_single')}</div>
                                </div>
                                <div 
                                    onClick={() => setExportType('separate')}
                                    className={`export-type-item ${exportType === 'separate' ? 'active' : ''}`}
                                >
                                    <Files size={32} className="export-type-icon" />
                                    <div className="export-type-label">{t('admin.backup.export_type_separate')}</div>
                                </div>
                            </div>
                        </div>

                        {exportType === 'separate' && (
                            <div className="animate-fade-up backup-section-selection">
                                <div className="backup-option-label">
                                    {t('admin.backup.select_sections')}
                                </div>
                                <div className="section-grid">
                                    {DATA_SECTIONS.map(section => (
                                        <div 
                                            key={section.key} 
                                            onClick={() => selectSection(section.key)}
                                            className={`section-item ${selectedSection === section.key ? 'active' : ''}`}
                                        >
                                            {selectedSection === section.key ? <CircleDot size={20} className="backup-title-icon" /> : <Circle size={20} className="export-type-icon" />}
                                            <div className="section-label">{section.label}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                        
                        <Button 
                            variant="primary" size="large"
                            icon={loading ? <Spinner size={20} /> : <Download size={20} />}
                            onClick={handleExport}
                            disabled={loading || importing || (exportType === 'separate' && !selectedSection)}
                            className="backup-action-btn"
                        >
                            {loading ? t('common.loading') : t('admin.backup.btn_export')}
                        </Button>
                    </Card>
                </div>
            )}

            {viewMode === 'import' && (
                <div className="backup-view-container animate-fade-up">
                    <Card className="backup-view-card">
                        <div className="backup-view-header">
                            <div className="backup-view-header-left">
                                <div className="backup-view-header-icon import-icon-bg import-icon-color">
                                    <Upload size={24} />
                                </div>
                                <h3 className="backup-view-header-title">{t('admin.backup.import_section')}</h3>
                            </div>
                            <button className="back-btn-integrated" onClick={() => setViewMode('selector')}>
                                <ArrowLeft size={18} />
                                {t('admin.backup.back_to_selector')}
                            </button>
                        </div>

                        <div className="import-dropzone">
                            <Upload size={64} className="import-dropzone-icon" />
                            <p className="import-dropzone-desc">
                                {t('admin.backup.import_desc')}
                            </p>
                            
                            <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".json" onChange={handleFileChange} />
                            <Button 
                                variant="secondary" onClick={handleImportClick} disabled={loading || importing}
                                icon={<FileJson size={20} />}
                                className="import-select-btn"
                            >
                                {t('admin.backup.btn_select_file')}
                            </Button>
                        </div>

                        {importing && (
                            <div className="import-progress-container">
                                <div className="import-progress-header">
                                    <Loader2 className="animate-spin" size={20} />
                                    <span className="import-progress-text">{t('admin.backup.importing_progress')}</span>
                                </div>
                                <div className="import-log">
                                    {importLog.length === 0 && <div>Initializing system state...</div>}
                                    {importLog.map((log, i) => <div key={i}>{log}</div>)}
                                </div>
                            </div>
                        )}

                        <div className="backup-warning-box">
                            <AlertTriangle size={32} className="backup-warning-icon" />
                            <div className="backup-warning-text">
                                <strong className="backup-warning-title">{t('common.warning')}:</strong> {t('admin.backup.import_warning')}
                            </div>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default DataBackup;
