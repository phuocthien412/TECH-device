// src/components/common/Unauthorized.tsx
// Version: 1.0 - Unauthorized Access Page
import React from 'react';
import { Button, Result, Space, Card } from 'antd';
import { useNavigate } from 'react-router-dom';
import { LockOutlined, HomeOutlined, UserOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

const Unauthorized: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();

    const handleGoBack = () => {
        // Check if user is likely a client (has access token but not admin)
        // Redirect to client dashboard
        navigate('/client/dashboard');
    };

    return (
        <div style={{
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '24px'
        }}>
            <Card
                style={{
                    maxWidth: 600,
                    width: '100%',
                    background: 'rgba(255, 255, 255, 0.95)',
                    backdropFilter: 'blur(10px)',
                    borderRadius: '16px',
                    boxShadow: '0 25px 45px rgba(0, 0, 0, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    textAlign: 'center'
                }}
                bodyStyle={{ padding: '48px 32px' }}
            >
                <div style={{
                    fontSize: '72px',
                    marginBottom: '24px',
                    background: 'linear-gradient(135deg, #ff6b6b, #ffa726)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text'
                }}>
                    <LockOutlined />
                </div>
                
                <Result
                    status="403"
                    title={<span style={{ 
                        fontSize: '28px', 
                        fontWeight: 'bold',
                        background: 'linear-gradient(135deg, #667eea, #764ba2)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        backgroundClip: 'text'
                    }}>{t('common.unauthorized_title')}</span>}
                    subTitle={
                        <div style={{ 
                            fontSize: '16px', 
                            color: '#666',
                            marginTop: '16px',
                            lineHeight: '1.6'
                        }}>
                            <p>{t('common.unauthorized_subtitle')}</p>
                            <p>{t('common.unauthorized_description')}</p>
                            <div style={{
                                marginTop: '24px',
                                padding: '16px',
                                background: 'rgba(102, 126, 234, 0.1)',
                                borderRadius: '8px',
                                border: '1px solid rgba(102, 126, 234, 0.2)'
                            }}>
                                <UserOutlined style={{ marginRight: '8px', color: '#667eea' }} />
                                <span style={{ color: '#555' }}>{t('common.unauthorized_info')}</span>
                            </div>
                        </div>
                    }
                    extra={[
                        <Space key="actions" size="large" orientation="vertical" style={{ width: '100%' }}>
                            <Space size="middle">
                                <Button 
                                    type="primary" 
                                    size="large"
                                    icon={<HomeOutlined />} 
                                    onClick={handleGoBack}
                                    style={{
                                        background: 'linear-gradient(135deg, #667eea, #764ba2)',
                                        border: 'none',
                                        borderRadius: '8px',
                                        height: '48px',
                                        minWidth: '140px',
                                        fontSize: '16px',
                                        fontWeight: '600'
                                    }}
                                >
                                    {t('common.go_to_client_portal')}
                                </Button>
                            </Space>
                        </Space>
                    ]}
                />
            </Card>
        </div>
    );
};

export default Unauthorized;