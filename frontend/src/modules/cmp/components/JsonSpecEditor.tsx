import React, { useState, useEffect } from 'react';
import { Input, Alert, Button, message } from 'antd';
import { FormatPainterOutlined } from '@ant-design/icons';

interface JsonSpecEditorProps {
    data: any;
    onChange: (data: any) => void;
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
            // Current text is invalid, but we received new data?
            // If the user is typing and it's invalid, we probably shouldn't overwrite 
            // unless the data prop REALLY changed from somewhere else (like Visual Editor).
            // But here data only changes if WE called onChange (valid JSON) or Visual Editor changed it.
            // If Visual Editor changed it, we definitely want to update.
            // If WE changed it, we want to skip.
        }
        setJsonText(JSON.stringify(data, null, 2));
    }, [data]);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const value = e.target.value;
        setJsonText(value);
        try {
            const parsed = JSON.parse(value);
            setError(null);
            onChange(parsed);
        } catch (err: any) {
            setError(err.message);
            // Do not call onChange if invalid
        }
    };

    const handleFormat = () => {
        try {
            const parsed = JSON.parse(jsonText);
            setJsonText(JSON.stringify(parsed, null, 2));
            setError(null);
        } catch (err) {
            message.error("Invalid JSON, cannot format");
        }
    };

    return (
        <div>
            <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Alert
                    message="Raw JSON Editor"
                    description="Edit the full device data structure directly. Useful for bulk updates or advanced properties."
                    type="warning"
                    showIcon
                    style={{ flex: 1, marginRight: 16 }}
                />
                <Button icon={<FormatPainterOutlined />} onClick={handleFormat}>
                    Format JSON
                </Button>
            </div>

            {error && (
                <Alert
                    message="JSON Error"
                    description={error}
                    type="error"
                    showIcon
                    style={{ marginBottom: 16 }}
                />
            )}

            <Input.TextArea
                value={jsonText}
                onChange={handleChange}
                rows={20}
                style={{ fontFamily: 'monospace', fontSize: 14 }}
            />
        </div>
    );
};

export default JsonSpecEditor;
