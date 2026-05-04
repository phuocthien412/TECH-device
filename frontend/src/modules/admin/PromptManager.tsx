import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient';
import { notificationService } from '../../services/notificationService';
import { useTranslation } from 'react-i18next';
import '../../styles/admin/prompt-manager/admin-prompt-manager.css';
import Card from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Spinner from '../../components/ui/Spinner';
import type { ApiResponse } from '../../types/device';

const PromptManager: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const { t } = useTranslation();
    const fetchingRef = React.useRef(false);

    useEffect(() => {
        fetchPrompt();
    }, []);

    const fetchPrompt = async () => {
        if (fetchingRef.current) return;
        fetchingRef.current = true;
        try {
            setLoading(true);
            const response = await axiosClient.get<ApiResponse<{ content: string }>>('/srl/import/standard-prompt');
            setPrompt(response.data?.content || '');
        } catch (error) {
            console.error(error);
            notificationService.alert(
                t('admin.prompt_manager.notifications.title'),
                t('admin.prompt_manager.fetch_error'),
                'error'
            );
        } finally {
            setLoading(false);
            fetchingRef.current = false;
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            await axiosClient.put<ApiResponse<null>>('/srl/import/standard-prompt', { content: prompt });
            notificationService.alert(
                t('admin.prompt_manager.notifications.title'),
                t('admin.prompt_manager.save_success'),
                'success'
            );
        } catch (error) {
            console.error(error);
            notificationService.alert(
                t('admin.prompt_manager.notifications.title'),
                t('admin.prompt_manager.save_error'),
                'error'
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="admin-prompt-manager-container">
            <div className="admin-prompt-manager-header">
                <div className="admin-prompt-manager-header-content">
                    <h2 className="admin-prompt-manager-title">{t('admin.prompt_manager.title')}</h2>
                    <p className="admin-prompt-manager-subtitle">
                        {t('admin.prompt_manager.subtitle')}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleSave}
                    className="admin-prompt-manager-save-button"
                    disabled={saving}
                >
                    {saving && <Spinner size={16} className="admin-prompt-manager-save-spinner" />}
                    {t('admin.prompt_manager.save_button')}
                </button>
            </div>

            <Card
                title={t('admin.prompt_manager.card_title')}
                className="admin-prompt-manager-card"
            >
                {loading ? (
                    <div className="admin-prompt-manager-loading">
                        <Spinner size={32} />
                    </div>
                ) : (
                    <>
                        <Alert
                            message={t('admin.prompt_manager.alert_title')}
                            description={t('admin.prompt_manager.alert_description')}
                            tone="info"
                            showIcon
                            className="admin-prompt-manager-alert"
                        />

                        <textarea
                            rows={25}
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            className="admin-prompt-manager-textarea"
                        />
                    </>
                )}
            </Card>
        </div>
    );
};

export default PromptManager;
