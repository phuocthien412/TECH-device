import React, { useState, useEffect } from 'react';
import { Card, Input, Typography, Alert, Button } from 'antd';
import axiosClient from '../../api/axiosClient';
import { useNotify } from '../../hooks/useNotify';

const { Title, Paragraph } = Typography;
const { TextArea } = Input;


const PromptManager: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const { notify, contextHolder } = useNotify();

    useEffect(() => {
        fetchPrompt();
    }, []);

    const fetchPrompt = async () => {
        try {
            setLoading(true);
            const response = await axiosClient.get('/prompts/standard-import');
            // @ts-ignore
            setPrompt(response || '');
        } catch (error) {
            notify('error', 'Failed to fetch prompt');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            await axiosClient.put('/prompts/standard-import', { content: prompt });
            notify('success', 'Prompt saved successfully');
        } catch (error) {
            notify('error', 'Failed to save prompt');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div style={{ padding: 24 }}>
            {contextHolder}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                    <Title level={2} style={{ margin: 0 }}>AI Prompt Manager</Title>
                    <Paragraph style={{ margin: 0 }}>
                        Edit the system prompt used for AI-assisted data import.
                    </Paragraph>
                </div>
                <Button type="primary" onClick={handleSave} loading={saving}>
                    Save Changes
                </Button>
            </div>

            <Card
                title="Import Instruction Prompt (Standard)"
                loading={loading}
            >
                <Alert
                    message="Editable Prompt"
                    description="This prompt is now stored in the database. Changes will be applied immediately to the import process."
                    type="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                />

                <TextArea
                    rows={25}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    style={{ fontFamily: 'monospace', fontSize: '14px' }}
                />
            </Card>
        </div>
    );
};

export default PromptManager;
