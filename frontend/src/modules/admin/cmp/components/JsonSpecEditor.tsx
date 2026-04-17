import React, { useState, useEffect } from 'react';
import Input from '../../../../components/ui/Input';
import Alert from '../../../../components/ui/Alert';
import Button from '../../../../components/ui/Button';
import { FileCode } from 'lucide-react';
import { notificationService } from '../../../../services/notificationService';

interface JsonSpecEditorProps {
    data: Record<string, unknown>;
    onChange: (data: Record<string, unknown>) => void;
}

const JsonSpecEditor: React.FC<JsonSpecEditorProps> = ({ data, onChange }) => {
    const [jsonText, setJsonText] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        try {
            // If jsonText is empty, just set it
            if (!jsonText) {
                setJsonText(JSON.stringify(data, null, 2));
                return;
            }

            // Check if current text semantically matches new data
            const currentParsed = JSON.parse(jsonText);
            // Deep comparison (simple stringify check)
            if (JSON.stringify(currentParsed) === JSON.stringify(data)) {
                return; // No change needed, preserve user's cursor/formatting
            }
        } catch (e) {
            console.warn('Failed to parse existing JSON text, updating with new data', e);  
        }
        setJsonText(JSON.stringify(data, null, 2));
    }, [data, jsonText]);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const value = e.target.value;
        setJsonText(value);
        try {
            const parsed = JSON.parse(value);
            setError(null);
            onChange(parsed);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : String(err));
            // Do not call onChange if invalid
        }
    };

    const handleFormat = () => {
        try {
            const parsed = JSON.parse(jsonText);
            setJsonText(JSON.stringify(parsed, null, 2));
            setError(null);
        } catch {
            notificationService.alert('Error', 'Invalid JSON, cannot format', 'error');
        }
    };

    return (
        <div>
            <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <Alert
                    message="Raw JSON Editor"
                    description="Edit the full device data structure directly. Useful for bulk updates or advanced properties."
                    tone="warning"
                    showIcon
                    style={{ flex: 1, minWidth: 300 }}
                />
                <Button 
                    icon={<FileCode size={16} />} 
                    onClick={handleFormat}
                    variant="secondary"
                >
                    Format JSON
                </Button>
            </div>

            {error && (
                <Alert
                    message="JSON Error"
                    description={error}
                    tone="error"
                    showIcon
                    style={{ marginBottom: 16 }}
                />
            )}

            <Input
                multiline
                value={jsonText}
                onChange={handleChange}
                rows={20}
                style={{ fontFamily: 'monospace', fontSize: 14, width: '100%' }}
            />
        </div>
    );
};

export default JsonSpecEditor;
