import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, RefreshCw, UploadCloud } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import type { Brand, BrandFormData, ApiResponse, UploadResponse, ApiError } from '../../types/brand';
import RequiredLabel from '../../components/common/RequiredLabel';
import AppPagination from '../../components/common/AppPagination';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/simple-table.css';
import '../../styles/brand-manager.css';

const FILE_BASE_URL = import.meta.env.VITE_FILE_BASE_URL;

const getImageUrl = (path?: string) => {
    if (!path) return '';
    return path.startsWith('http') ? path : `${FILE_BASE_URL}${path}`;
};

const buildSlug = (value: string) =>
    value
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');

const BrandManager: React.FC = () => {
    const [brands, setBrands] = useState<Brand[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
    const [formValues, setFormValues] = useState<BrandFormData>({
        name: '',
        slug: '',
        logo: '',
        is_active: true,
    });
    const [slugTouched, setSlugTouched] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const { confirm, confirmDelete } = useConfirmPopup();

    const fetchBrands = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<Brand[]>>('/brands');
            const data = response as unknown as ApiResponse<Brand[]>;
            if (data.data) setBrands(data.data);
        } catch {
            notify('error', t('common.error'), t('cmp.brand_manager.fetch_error'));
        } finally {
            setLoading(false);
        }
    }, [notify, t]);

    useEffect(() => {
        fetchBrands();
    }, [fetchBrands]);

    const handleSave = async (values: BrandFormData) => {
        try {
            if (editingBrand) {
                await axiosClient.put(`/brands/${editingBrand._id}`, values);
                notify('success', t('common.success'), t('cmp.brand_manager.update_success'));
            } else {
                await axiosClient.post('/brands', values);
                notify('success', t('common.success'), t('cmp.brand_manager.create_success'));
            }
            setModalVisible(false);
            setEditingBrand(null);
            setFormValues({ name: '', slug: '', logo: '', is_active: true });
            setSlugTouched(false);
            fetchBrands();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.brand_manager.save_error'));
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await axiosClient.delete(`/brands/${id}`);
            notify('success', t('common.success'), t('cmp.brand_manager.delete_success'));
            fetchBrands();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.brand_manager.delete_error'));
        }
    };

    const openModal = (brand?: Brand) => {
        setEditingBrand(brand || null);
        if (brand) {
            setFormValues({
                name: brand.name,
                slug: brand.slug,
                logo: brand.logo ?? '',
                is_active: brand.is_active,
            });
            setSlugTouched(true);
        } else {
            setFormValues({ name: '', slug: '', logo: '', is_active: true });
            setSlugTouched(false);
        }
        setModalVisible(true);
    };

    const handleCloseModal = () => {
        confirm({
            title: t('common.cancel', 'Cancel'),
            content: t('cmp.brand_manager.cancel_confirm', 'Are you sure you want to cancel? All changes will be lost.'),
            okType: 'danger',
            onConfirm: () => {
                setModalVisible(false);
                setEditingBrand(null);
                setFormValues({ name: '', slug: '', logo: '', is_active: true });
                setSlugTouched(false);
            },
        });
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!formValues.name.trim() || !formValues.slug.trim()) {
            notify('error', t('common.error'), t('cmp.brand_manager.save_error'));
            return;
        }
        const title = editingBrand ? t('cmp.brand_manager.edit_brand') : t('cmp.brand_manager.new_brand');
        const content = editingBrand ? 'Confirm update this brand?' : 'Confirm create new brand?';
        confirm({
            title,
            content,
            onConfirm: () => handleSave(formValues),
        });
    };

    const handleLogoUpload = async (file: File) => {
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const response = await axiosClient.post<UploadResponse>('/uploads/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const data = response as unknown as UploadResponse;
            const url = data.data?.url;
            if (url) {
                setFormValues((prev) => ({ ...prev, logo: url }));
                notify('success', t('common.success'), t('cmp.device_detail.upload_success'));
            } else {
                notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
            }
        } catch {
            notify('error', t('common.error'), t('cmp.device_detail.upload_failed'));
        } finally {
            setUploading(false);
        }
    };

    const pagedBrands = useMemo(() => {
        const start = (pagination.current - 1) * pagination.pageSize;
        return brands.slice(start, start + pagination.pageSize);
    }, [brands, pagination.current, pagination.pageSize]);

    return (
        <div className="brand-manager-page">
            {contextHolder}
            <div className="ui-card">
                <div className="ui-card-header">
                    <div className="ui-card-title">{t('cmp.brand_manager.title')}</div>
                    <div className="ui-card-extra">
                        <button
                            type="button"
                            className="ui-button ui-button-outline"
                            onClick={fetchBrands}
                        >
                            <RefreshCw size={16} />
                            {t('admin.user_list.reload', 'Reload')}
                        </button>
                        <button
                            type="button"
                            className="ui-button ui-button-primary"
                            onClick={() => openModal()}
                        >
                            <Plus size={16} />
                            {t('cmp.brand_manager.add_brand')}
                        </button>
                    </div>
                </div>

                <div className="simple-table-container brand-manager-table">
                    <table className="simple-table">
                        <thead>
                            <tr>
                                <th>{t('cmp.device_list.image')}</th>
                                <th>ID</th>
                                <th>{t('common.name')}</th>
                                <th>{t('common.slug')}</th>
                                <th>{t('common.status')}</th>
                                <th>{t('cmp.device_list.created_at')}</th>
                                <th>{t('cmp.device_list.updated_at')}</th>
                                <th>{t('cmp.device_list.actions')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={8} className="simple-table-loading">
                                        Loading...
                                    </td>
                                </tr>
                            ) : pagedBrands.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="simple-table-empty">
                                        {t('common.no_data', 'No data')}
                                    </td>
                                </tr>
                            ) : (
                                pagedBrands.map((brand) => (
                                    <tr key={brand._id}>
                                        <td>
                                            {brand.logo ? (
                                                <img
                                                    src={getImageUrl(brand.logo)}
                                                    alt={brand.name}
                                                    className="brand-manager-logo"
                                                />
                                            ) : (
                                                <span className="ui-tag ui-tag-neutral">
                                                    {t('cmp.device_list.no_image')}
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <span className="brand-manager-id" title={brand._id}>
                                                {brand._id.substring(brand._id.length - 6)}
                                            </span>
                                        </td>
                                        <td>{brand.name}</td>
                                        <td>{brand.slug}</td>
                                        <td>
                                            <span className={`ui-tag ${brand.is_active ? 'ui-tag-green' : 'ui-tag-red'}`}>
                                                {brand.is_active ? t('common.active') : t('common.inactive')}
                                            </span>
                                        </td>
                                        <td>{brand.created_at ? new Date(brand.created_at).toLocaleDateString() : '-'}</td>
                                        <td>{brand.updated_at ? new Date(brand.updated_at).toLocaleDateString() : '-'}</td>
                                        <td>
                                            <div className="brand-manager-actions">
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-ghost"
                                                    onClick={() => openModal(brand)}
                                                    title={t('common.edit', 'Edit')}
                                                >
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-ghost ui-button-danger"
                                                    onClick={() => {
                                                        confirmDelete({
                                                            title: t('common.confirm_delete'),
                                                            content: `This will delete ${brand.name || 'this brand'}.`,
                                                            onConfirm: () => handleDelete(brand._id),
                                                        });
                                                    }}
                                                    title={t('common.delete', 'Delete')}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <AppPagination
                    current={pagination.current}
                    pageSize={pagination.pageSize}
                    total={brands.length}
                    onChange={(page, pageSize) => {
                        setPagination({
                            current: page,
                            pageSize: pageSize || pagination.pageSize,
                        });
                    }}
                    size="default"
                    align="right"
                />
            </div>

            {modalVisible && (
                <div className="ui-modal-backdrop" role="dialog" aria-modal="true">
                    <div className="ui-modal brand-manager-modal">
                        <div className="ui-modal-header">
                            <h3 className="ui-modal-title">
                                {editingBrand ? t('cmp.brand_manager.edit_brand') : t('cmp.brand_manager.new_brand')}
                            </h3>
                            <button type="button" className="ui-modal-close" onClick={handleCloseModal}>
                                ×
                            </button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="ui-modal-body">
                                <div className="brand-manager-form">
                                    <label className="brand-manager-field">
                                        <span className="brand-manager-label">
                                            <RequiredLabel label={t('common.name')} />
                                        </span>
                                        <input
                                            className="brand-manager-input"
                                            value={formValues.name}
                                            onChange={(event) => {
                                                const value = event.target.value;
                                                setFormValues((prev) => ({
                                                    ...prev,
                                                    name: value,
                                                    slug: !editingBrand && !slugTouched ? buildSlug(value) : prev.slug,
                                                }));
                                            }}
                                            required
                                        />
                                    </label>

                                    <label className="brand-manager-field">
                                        <span className="brand-manager-label">
                                            <RequiredLabel label={t('common.slug')} />
                                        </span>
                                        <input
                                            className="brand-manager-input"
                                            value={formValues.slug}
                                            onChange={(event) => {
                                                setSlugTouched(true);
                                                setFormValues((prev) => ({ ...prev, slug: event.target.value }));
                                            }}
                                            required
                                        />
                                    </label>

                                    <label className="brand-manager-field brand-manager-switch">
                                        <span className="brand-manager-label">{t('common.status')}</span>
                                        <span className="ui-switch">
                                            <input
                                                type="checkbox"
                                                checked={formValues.is_active}
                                                onChange={(event) =>
                                                    setFormValues((prev) => ({ ...prev, is_active: event.target.checked }))
                                                }
                                            />
                                            <span className="ui-switch-slider" />
                                        </span>
                                    </label>

                                    <div className="brand-manager-field">
                                        <span className="brand-manager-label">{t('cmp.device_list.image')}</span>
                                        <div className="brand-manager-upload">
                                            <input
                                                className="brand-manager-input"
                                                placeholder="/static/uploads/xxx.jpg"
                                                value={formValues.logo ?? ''}
                                                onChange={(event) =>
                                                    setFormValues((prev) => ({ ...prev, logo: event.target.value }))
                                                }
                                            />
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="image/*"
                                                className="brand-manager-file"
                                                onChange={(event) => {
                                                    const file = event.target.files?.[0];
                                                    if (file) handleLogoUpload(file);
                                                    event.currentTarget.value = '';
                                                }}
                                            />
                                            <button
                                                type="button"
                                                className="ui-button ui-button-outline"
                                                onClick={() => fileInputRef.current?.click()}
                                                disabled={uploading}
                                            >
                                                <UploadCloud size={16} />
                                                {uploading ? t('common.loading', 'Uploading') : t('cmp.device_detail.upload')}
                                            </button>
                                        </div>
                                        {formValues.logo ? (
                                            <div className="brand-manager-preview">
                                                <img
                                                    src={getImageUrl(formValues.logo)}
                                                    alt="Brand preview"
                                                />
                                            </div>
                                        ) : null}
                                    </div>
                                </div>
                            </div>
                            <div className="ui-modal-footer">
                                <button type="button" className="ui-button" onClick={handleCloseModal}>
                                    {t('common.cancel', 'Cancel')}
                                </button>
                                <button type="submit" className="ui-button ui-button-primary">
                                    {editingBrand ? t('common.save', 'Save') : t('common.create', 'Create')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BrandManager;
