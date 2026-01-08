import React, { useState, useEffect } from 'react';
import { Card, Input, Typography, Alert, Button } from 'antd';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';
import { useTranslation } from 'react-i18next';
import '../../styles/admin-prompt-manager.css';

const { Title, Paragraph } = Typography;
const { TextArea } = Input;


const PromptManager: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const { notify, contextHolder } = useNotify();
    const { t } = useTranslation();

    useEffect(() => {
        fetchPrompt();
    }, []);

    const fetchPrompt = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get('/cmp/import/standard-prompt');
            setPrompt(response.data.content || '');
        } catch (error) {
            console.error(error);
            notify('error', t('admin.prompt_manager.notifications.title'), t('admin.prompt_manager.fetch_error'));
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            await axiosClient.put('/cmp/import/standard-prompt', { content: prompt });
            notify('success', t('admin.prompt_manager.notifications.title'), t('admin.prompt_manager.save_success'));
        } catch (error) {
            console.error(error);
            notify('error', t('admin.prompt_manager.notifications.title'), t('admin.prompt_manager.save_error'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="admin-prompt-manager-container">
            {contextHolder}
            <div className="admin-prompt-manager-header">
                <div className="admin-prompt-manager-header-content">
                    <Title level={2} className="admin-prompt-manager-title">{t('admin.prompt_manager.title')}</Title>
                    <Paragraph className="admin-prompt-manager-subtitle">
                        {t('admin.prompt_manager.subtitle')}
                    </Paragraph>
                </div>
                <Button type="primary" onClick={handleSave} loading={saving} className="admin-prompt-manager-save-button">
                    {t('admin.prompt_manager.save_button')}
                </Button>
            </div>

            <Card
                title={t('admin.prompt_manager.card_title')}
                loading={loading}
                className="admin-prompt-manager-card"
            >
                <Alert
                    title={t('admin.prompt_manager.alert_title')}
                    description={t('admin.prompt_manager.alert_description')}
                    type="info"
                    showIcon
                    className="admin-prompt-manager-alert"
                />

                <TextArea
                    rows={25}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="admin-prompt-manager-textarea"
                />
            </Card>
        </div>
    );
};

export default PromptManager;
