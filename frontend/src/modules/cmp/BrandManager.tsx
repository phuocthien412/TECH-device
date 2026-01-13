import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, RefreshCw, UploadCloud, Tag } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import type { Brand, BrandFormData, ApiResponse, UploadResponse, ApiError } from '../../types/brand';
import RequiredLabel from '../../components/common/RequiredLabel';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import '../../styles/simple-table.css';
import '../../styles/brand-manager.css';
import ImagePreviewModal from '../../components/common/ImagePreviewModal';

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

const useBreakpoints = () => {
    const [state, setState] = useState({ sm: false, md: false });
    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');
        const update = () => setState({ sm: smQuery.matches, md: mdQuery.matches });
        update();
        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);
        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);
    return state;
};

const BrandManager: React.FC = () => {
    const [brands, setBrands] = useState<Brand[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
    const pagination = { pageSize: 10 };
    const [formValues, setFormValues] = useState<BrandFormData>({
        name: '',
        slug: '',
        logo: '',
        is_active: true,
    });
    const [slugTouched, setSlugTouched] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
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

    const screens = useBreakpoints();
    const isMobile = !screens.md;

    const columns = useMemo<ColumnType<Brand>[]>(() => {
        const baseColumns: ColumnType<Brand>[] = [
            {
                title: t('cmp.device_list.image'),
                key: 'logo',
                width: isMobile ? 60 : undefined,
                render: (_value, brand) => (
                    brand.logo ? (
                        <img
                            src={getImageUrl(brand.logo)}
                            alt={brand.name}
                            className="brand-manager-logo"
                            style={{
                                cursor: 'pointer',
                                width: isMobile ? 40 : 64,
                                height: isMobile ? 40 : 64
                            }}
                            onClick={() => setPreviewImage(getImageUrl(brand.logo))}
                        />
                    ) : (
                        <span className="ui-tag ui-tag-neutral" style={{ fontSize: isMobile ? 10 : undefined }}>
                            {t('cmp.device_list.no_image')}
                        </span>
                    )
                )
            },
            {
                title: t('common.name'),
                key: 'name',
                dataIndex: 'name',
                width: isMobile ? '40%' : undefined,
            }
        ];

        if (!isMobile) {
            baseColumns.push(
                {
                    title: 'ID',
                    key: '_id',
                    render: (_value, brand) => (
                        <span className="brand-manager-id" title={brand._id}>
                            {brand._id.substring(brand._id.length - 6)}
                        </span>
                    )
                },
                {
                    title: t('common.slug'),
                    key: 'slug',
                    dataIndex: 'slug'
                }
            );
        }

        baseColumns.push({
            title: t('common.status'),
            key: 'is_active',
            render: (_value, brand) => (
                <span className={`ui-tag ${brand.is_active ? 'ui-tag-green' : 'ui-tag-red'}`}>
                    {brand.is_active ? t('common.active') : t('common.inactive')}
                </span>
            )
        });

        if (!isMobile) {
            baseColumns.push(
                {
                    title: t('cmp.device_list.created_at'),
                    key: 'created_at',
                    render: (_value, brand) => (
                        brand.created_at ? new Date(brand.created_at).toLocaleDateString() : '-'
                    )
                },
                {
                    title: t('cmp.device_list.updated_at'),
                    key: 'updated_at',
                    render: (_value, brand) => (
                        brand.updated_at ? new Date(brand.updated_at).toLocaleDateString() : '-'
                    )
                }
            );
        }

        baseColumns.push({
            title: t('cmp.device_list.actions'),
            key: 'actions',
            render: (_value, brand) => (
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
            )
        });

        return baseColumns;
    }, [confirmDelete, handleDelete, openModal, t, isMobile]);

    return (
        <div className="brand-manager-page">
            {contextHolder}
            <div className="ui-card">
                <div className="ui-card-header">
                    <div className="brand-manager-title-wrapper">
                        <div className="brand-manager-title-icon">
                            <Tag size={18} />
                        </div>
                        <div>
                            <h2>{t('cmp.brand_manager.title')}</h2>
                            <p>{t('cmp.brand_manager.subtitle', 'Manage product brands')}</p>
                        </div>
                    </div>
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

                <SimpleTable
                    columns={columns}
                    dataSource={brands}
                    loading={loading}
                    rowKey="_id"
                    pagination={{ pageSize: pagination.pageSize }}
                    emptyText={t('common.no_data', 'No data')}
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

            <ImagePreviewModal
                visible={!!previewImage}
                src={previewImage}
                onClose={() => setPreviewImage(null)}
            />
        </div>
    );
};

export default BrandManager;
