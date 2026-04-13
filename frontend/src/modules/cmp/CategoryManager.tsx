import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Plus, Pencil, Trash2, RefreshCw, Layers } from 'lucide-react';
import ImageUploader from '../../components/common/ImageUploader';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import type { Category, CategoryFormData, ApiResponse, ApiError } from '../../types/category';
import RequiredLabel from '../../components/common/RequiredLabel';
import { SimpleTable, type ColumnType } from '../../components/common/SimpleTable';
import { useConfirmPopup } from '../../components/common/ConfirmPopup';
import { usePermissions } from '../../hooks/usePermissions';
import { useAppStore } from '../../store/useAppStore';
import { formatDateOnly } from '../../utils/timeZoneUtils';
import '../../styles/common/table/simple-table.css';
import '../../styles/admin/category-manager/category-manager.css';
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

const buildTree = (items: Category[], parentId: string | null = null): Category[] => {
    return items
        .filter((item) => {
            if (parentId === null) {
                return !item.parent_id;
            }
            return item.parent_id === parentId;
        })
        .map((item) => ({
            ...item,
            children: buildTree(items, item._id),
        }));
};

type FlattenedCategory = Category & { level: number };

const flattenTree = (nodes: Category[], level = 0): FlattenedCategory[] => {
    return nodes.flatMap((node) => {
        const current: FlattenedCategory = { ...node, level };
        const children = node.children?.length ? flattenTree(node.children, level + 1) : [];
        return [current, ...children];
    });
};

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

const CategoryManager: React.FC = () => {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const pagination = { pageSize: 10 };
    const [formValues, setFormValues] = useState<CategoryFormData>({
        name: '',
        slug: '',
        parent_id: undefined,
        image: '',
        is_active: true,
    });
    const [slugTouched, setSlugTouched] = useState(false);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);


    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();
    const { confirm, confirmDelete } = useConfirmPopup();
    const { user } = useAppStore();
    const { hasPermission } = usePermissions(user?.role || null);
    const hasInitialized = useRef(false);

    const fetchCategories = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axiosClient.get<ApiResponse<Category[]>>('/categories');
            const data = response as unknown as ApiResponse<Category[]>;
            if (data.data) {
                const tree = buildTree(data.data);
                setCategories(tree);
            }
        } catch {
            notify('error', t('common.error'), t('cmp.category_manager.fetch_error'));
        } finally {
            setLoading(false);
        }
    }, [notify, t]);

    useEffect(() => {
        if (!hasInitialized.current) {
            hasInitialized.current = true;
            fetchCategories();
        }
    }, [fetchCategories]);

    const handleSave = async (values: CategoryFormData) => {
        try {
            let imageUrl = values.image;
            if (selectedImageFile) {
                const formData = new FormData();
                formData.append('file', selectedImageFile);
                formData.append('folder', 'cmp/category');
                const response = await axiosClient.post('/uploads/images', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
                const data = response as { data?: { url?: string } };
                if (data?.data?.url) {
                    imageUrl = data.data.url;
                }
            }
            const payload = { ...values, image: imageUrl };

            if (editingCategory) {
                await axiosClient.put(`/categories/${editingCategory._id}`, payload);
                notify('success', t('common.success'), t('cmp.category_manager.update_success'));
            } else {
                await axiosClient.post('/categories', payload);
                notify('success', t('common.success'), t('cmp.category_manager.create_success'));
            }
            setModalVisible(false);
            setEditingCategory(null);
            setFormValues({ name: '', slug: '', parent_id: undefined, image: '', is_active: true });
            setSelectedImageFile(null);
            setSlugTouched(false);
            fetchCategories();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.category_manager.save_error'));
        }
    };

    const handleDelete = useCallback(async (id: string) => {
        try {
            await axiosClient.delete(`/categories/${id}`);
            notify('success', t('common.success'), t('cmp.category_manager.delete_success'));
            fetchCategories();
        } catch (error: unknown) {
            const apiError = error as ApiError;
            notify('error', t('common.error'), apiError.response?.data?.detail || t('cmp.category_manager.delete_error'));
        }
    }, [notify, t, fetchCategories]);

    const openModal = useCallback((category?: Category) => {
        setEditingCategory(category || null);
        if (category) {
            setFormValues({
                name: category.name,
                slug: category.slug,
                parent_id: category.parent_id,
                image: category.image ?? '',
                is_active: category.is_active,
            });
            setSlugTouched(true);
        } else {
            setFormValues({ name: '', slug: '', parent_id: undefined, image: '', is_active: true });
            setSelectedImageFile(null);
            setSlugTouched(false);
        }
        setModalVisible(true);
    }, []);

    const handleCloseModal = () => {
        confirm({
            title: t('common.cancel', 'Cancel'),
            content: t('cmp.category_manager.cancel_confirm', 'Are you sure you want to cancel? All changes will be lost.'),
            okType: 'danger',
            onConfirm: () => {
                setModalVisible(false);
                setEditingCategory(null);
                setFormValues({ name: '', slug: '', parent_id: undefined, image: '', is_active: true });
                setSelectedImageFile(null);
                setSlugTouched(false);
            },
        });
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!formValues.name.trim() || !formValues.slug.trim()) {
            notify('error', t('common.error'), t('cmp.category_manager.save_error'));
            return;
        }
        const title = editingCategory ? t('cmp.category_manager.edit_category') : t('cmp.category_manager.new_category');
        const content = editingCategory 
            ? t('cmp.category_manager.update_confirm', 'Confirm update this category?') 
            : t('cmp.category_manager.create_confirm', 'Confirm create new category?');
        confirm({
            title,
            content,
            onConfirm: () => handleSave(formValues),
        });
    };



    const screens = useBreakpoints();
    const isMobile = !screens.md;

    const flattened = useMemo(() => flattenTree(categories), [categories]);
    const parentOptions = useMemo(() => {
        return flattened.filter((cat) => cat._id !== editingCategory?._id);
    }, [editingCategory?._id, flattened]);

    const columns = useMemo<ColumnType<FlattenedCategory>[]>(() => {
        const baseColumns: ColumnType<FlattenedCategory>[] = [
            {
                title: t('common.name'),
                key: 'name',
                width: isMobile ? '40%' : undefined,
                render: (_value, record) => (
                    <span
                        className="category-manager-name"
                        style={{ paddingLeft: `${record.level * 16}px` }}
                    >
                        {record.name}
                    </span>
                ),
            },
            {
                title: t('cmp.device_list.image'),
                key: 'image',
                width: isMobile ? '60px' : undefined,
                render: (_value, record) => (
                    record.image ? (
                        <img
                            src={getImageUrl(record.image)}
                            className="category-manager-image"
                            alt="Category"
                            onClick={() => setPreviewImage(getImageUrl(record.image))}
                        />
                    ) : (
                        <span className={`ui-tag ui-tag-neutral${isMobile ? ' category-manager-tag-sm' : ''}`}>
                            {t('cmp.device_list.no_image')}
                        </span>
                    )
                ),
            },
        ];

        if (!isMobile) {
            baseColumns.push({
                title: 'ID',
                key: '_id',
                render: (_value, record) => (
                    <span className="category-manager-id" title={record._id}>
                        {record._id.substring(record._id.length - 6)}
                    </span>
                ),
            });

            // Temporarily hide slug column
            // baseColumns.push({
            //     title: t('common.slug'),
            //     key: 'slug',
            //     dataIndex: 'slug',
            // });
        }

        baseColumns.push({
            title: t('common.status'),
            key: 'is_active',
            render: (_value, record) => (
                <span className={`ui-tag ${record.is_active ? 'ui-tag-green' : 'ui-tag-red'}`}>
                    {record.is_active ? t('common.active') : t('common.inactive')}
                </span>
            ),
        });

        if (!isMobile) {
            baseColumns.push(
                {
                    title: t('cmp.device_list.created_at'),
                    key: 'created_at',
                    render: (_value, record) =>
                        record.created_at ? formatDateOnly(record.created_at) : '-',
                },
                {
                    title: t('cmp.device_list.updated_at'),
                    key: 'updated_at',
                    render: (_value, record) =>
                        record.updated_at ? formatDateOnly(record.updated_at) : '-',
                }
            );
        }

        baseColumns.push({
            title: t('cmp.device_list.actions'),
            key: 'actions',
            render: (_value, record) => (
                <div className="category-manager-actions">
                    {hasPermission('categories.edit') && (
                        <button
                            type="button"
                            className="ui-button ui-button-ghost"
                            onClick={() => openModal(record)}
                            title={t('common.edit', 'Edit')}
                        >
                            <Pencil size={16} />
                        </button>
                    )}
                    {hasPermission('categories.delete') && (
                        <button
                            type="button"
                            className="ui-button ui-button-ghost ui-button-danger"
                            onClick={() => {
                                confirmDelete({
                                    title: t('common.confirm_delete'),
                                    content: t('common.confirm_delete_content', { name: record.name || t('common.category') }),
                                    onConfirm: () => handleDelete(record._id),
                                });
                            }}
                            title={t('common.delete', 'Delete')}
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            ),
        });

        return baseColumns;
    }, [confirmDelete, handleDelete, openModal, t, isMobile, hasPermission]);

    return (
        <div className="category-manager-page">
            {contextHolder}
            <div className="ui-card">
                <div className="ui-card-header">
                    <div className="category-manager-title-wrapper">
                        <div className="category-manager-title-icon">
                            <Layers size={18} />
                        </div>
                        <div>
                            <h2>{t('cmp.category_manager.title')}</h2>
                            <p>{t('cmp.category_manager.title', 'Manage product categories')}</p>
                        </div>
                    </div>
                    <div className="ui-card-extra">
                        <button type="button" className="ui-button ui-button-outline" onClick={fetchCategories}>
                            <RefreshCw size={16} />
                            {t('admin.user_list.reload', 'Reload')}
                        </button>
                        {hasPermission('categories.create') && (
                            <button type="button" className="ui-button ui-button-primary" onClick={() => openModal()}>
                                <Plus size={16} />
                                {t('cmp.category_manager.add_category')}
                            </button>
                        )}
                    </div>
                </div>

                <SimpleTable
                    columns={columns}
                    dataSource={flattened}
                    loading={loading}
                    rowKey="_id"
                    pagination={{ pageSize: pagination.pageSize }}
                    emptyText={t('common.no_data', 'No data')}
                />
            </div>

            {modalVisible && (
                <div className="ui-modal-backdrop" role="dialog" aria-modal="true">
                    <div className="ui-modal category-manager-modal">
                        <div className="ui-modal-header">
                            <h3 className="ui-modal-title">
                                {editingCategory ? t('cmp.category_manager.edit_category') : t('cmp.category_manager.new_category')}
                            </h3>
                            <button type="button" className="ui-modal-close" onClick={handleCloseModal}>
                                ×
                            </button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="ui-modal-body">
                                <div className="category-manager-form">
                                    <label className="category-manager-field">
                                        <span className="category-manager-label">{t('cmp.category_manager.parent_category')}</span>
                                        <select
                                            className="category-manager-input"
                                            value={formValues.parent_id ?? ''}
                                            onChange={(event) =>
                                                setFormValues((prev) => ({
                                                    ...prev,
                                                    parent_id: event.target.value || undefined,
                                                }))
                                            }
                                        >
                                            <option value="">{t('cmp.category_manager.root_category')}</option>
                                            {parentOptions.map((option) => (
                                                <option key={option._id} value={option._id}>
                                                    {'—'.repeat(option.level)} {option.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>

                                    <label className="category-manager-field">
                                        <span className="category-manager-label">
                                            <RequiredLabel label={t('common.name')} />
                                        </span>
                                        <input
                                            className="category-manager-input"
                                            value={formValues.name}
                                            onChange={(event) => {
                                                const value = event.target.value;
                                                setFormValues((prev) => ({
                                                    ...prev,
                                                    name: value,
                                                    slug: !editingCategory && !slugTouched ? buildSlug(value) : prev.slug,
                                                }));
                                            }}
                                            required
                                        />
                                    </label>

                                    <label className="category-manager-field">
                                        <span className="category-manager-label">
                                            <RequiredLabel label={t('common.slug')} />
                                        </span>
                                        <input
                                            className="category-manager-input"
                                            value={formValues.slug}
                                            onChange={(event) => {
                                                setSlugTouched(true);
                                                setFormValues((prev) => ({ ...prev, slug: event.target.value }));
                                            }}
                                            required
                                        />
                                    </label>

                                    <div className="category-manager-field">
                                        <ImageUploader
                                            title={t('cmp.device_list.image')}
                                            value={selectedImageFile ? [selectedImageFile] : (formValues.image ? [formValues.image] : [])}
                                            onChange={(imgs) => {
                                                const img = imgs[0];
                                                if (img instanceof File) {
                                                    setSelectedImageFile(img);
                                                } else {
                                                    setSelectedImageFile(null);
                                                    setFormValues((prev) => ({ ...prev, image: (img as string) || '' }));
                                                }
                                            }}
                                            maxCount={1}
                                            variant="avatar"
                                        />
                                    </div>

                                    <label className="category-manager-field category-manager-switch">
                                        <span className="category-manager-label">{t('common.status')}</span>
                                        <span className="ui-switch">
                                            <input
                                                type="checkbox"
                                                checked={formValues.is_active}
                                                onChange={(event) =>
                                                    setFormValues((prev) => ({
                                                        ...prev,
                                                        is_active: event.target.checked,
                                                    }))
                                                }
                                            />
                                            <span className="ui-switch-slider" />
                                        </span>
                                    </label>
                                </div>
                            </div>
                            <div className="ui-modal-footer">
                                <button type="button" className="ui-button" onClick={handleCloseModal}>
                                    {t('common.cancel', 'Cancel')}
                                </button>
                                <button type="submit" className="ui-button ui-button-primary">
                                    {editingCategory ? t('common.save', 'Save') : t('common.create', 'Create')}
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

export default CategoryManager;
