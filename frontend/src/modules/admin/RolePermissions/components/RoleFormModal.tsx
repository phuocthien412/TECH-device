import React from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../../components/ui/Modal';

export type RoleFormState = {
    key: string;
    name: string;
    description: string;
    department_id?: string;
};

export type RoleFormErrors = Partial<Record<keyof RoleFormState, string>>;

interface RoleFormModalProps {
    mode: 'create' | 'edit';
    open: boolean;
    form: RoleFormState;
    errors: RoleFormErrors;
    departments: { _id: string; name: string }[];
    saving: boolean;
    onChange: (field: keyof RoleFormState, value: string) => void;
    onConfirm: () => void;
    onClose: () => void;
}

const RoleFormModal: React.FC<RoleFormModalProps> = ({
    mode, open, form, errors, departments, saving, onChange, onConfirm, onClose
}) => {
    const { t } = useTranslation();
    const isCreate = mode === 'create';

    return (
        <Modal
            title={isCreate ? t('admin.role_permissions.create_modal_title') : t('admin.role_permissions.edit_role')}
            open={open}
            onClose={onClose}
            onConfirm={onConfirm}
            confirmText={t('common.save')}
            cancelText={t('common.cancel')}
            loading={saving}
        >
            <div className="role-form">
                <label className="role-form-label">
                    {isCreate ? t('admin.role_permissions.key_label') : t('admin.role_permissions.role_key')}
                </label>
                {isCreate ? (
                    <>
                        <input
                            className={`role-form-input ${errors.key ? 'is-error' : ''}`}
                            value={form.key}
                            onChange={(e) => onChange('key', e.target.value)}
                            placeholder={t('admin.role_permissions.key_placeholder')}
                        />
                        {errors.key && <span className="role-form-error">{errors.key}</span>}
                    </>
                ) : (
                    <input className="role-form-input" value={form.key} disabled />
                )}

                <label className="role-form-label">
                    {isCreate ? t('admin.role_permissions.name_label') : t('admin.role_permissions.role_name')}
                </label>
                <input
                    className={`role-form-input ${errors.name ? 'is-error' : ''}`}
                    value={form.name}
                    onChange={(e) => onChange('name', e.target.value)}
                    placeholder={isCreate ? t('admin.role_permissions.name_placeholder') : undefined}
                />
                {errors.name && <span className="role-form-error">{errors.name}</span>}

                <label className="role-form-label">
                    {isCreate ? t('admin.role_permissions.desc_label') : t('admin.role_permissions.role_description')}
                </label>
                <textarea
                    className="role-form-textarea"
                    rows={3}
                    value={form.description}
                    onChange={(e) => onChange('description', e.target.value)}
                    placeholder={isCreate ? t('admin.role_permissions.desc_placeholder') : undefined}
                />

                <label className="role-form-label">{t('hrm.department', 'Department')}</label>
                <select
                    className="role-form-input"
                    value={form.department_id || ''}
                    onChange={(e) => onChange('department_id', e.target.value)}
                >
                    <option value="">{t('common.none', 'None')}</option>
                    {departments.map((d) => (
                        <option key={d._id} value={d._id}>{d.name}</option>
                    ))}
                </select>
            </div>
        </Modal>
    );
};

export default RoleFormModal;
