import React from 'react';
import { Typography } from 'antd';
import { MailOutlined, PhoneOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import '../../styles/footer.css';

const { Text } = Typography;

const Footer: React.FC = () => {
    const { t } = useTranslation();

    return (
        <footer className="aitc-footer">
            <div className="aitc-footer-content">
                {/* Logo Section */}
                <div className="aitc-footer-section">
                    <div className="aitc-footer-logo">
                        <img src="/images/customer-logo.png" alt="AITC Logo" />
                    </div>
                    <Text className="aitc-footer-text">
                        {t('client.footer.tagline')}
                    </Text>
                </div>

                {/* Main Office Section */}
                <div className="aitc-footer-section">
                    <Text className="aitc-footer-title">{t('client.footer.main_office')}</Text>
                    <Text className="aitc-footer-text">
                        {t('client.footer.main_office_address')}
                    </Text>
                    <div style={{ marginTop: 8 }}>
                        <Text className="aitc-footer-text" strong>
                            {t('client.footer.working_hours')}
                        </Text>
                        <Text className="aitc-footer-text">
                            {t('client.footer.working_hours_time')}
                        </Text>
                    </div>
                </div>

                {/* Representative Office Section */}
                <div className="aitc-footer-section">
                    <Text className="aitc-footer-title">{t('client.footer.representative_office')}</Text>
                    <Text className="aitc-footer-text">
                        {t('client.footer.representative_office_address')}
                    </Text>
                </div>

                {/* Contact Section */}
                <div className="aitc-footer-section">
                    <Text className="aitc-footer-title">{t('client.footer.contact')}</Text>
                    <a href="mailto:Support@aitc-jsc.com" className="aitc-footer-link">
                        <MailOutlined className="aitc-footer-icon" />
                        <span>Support@aitc-jsc.com</span>
                    </a>
                    <a href="tel:02871221929" className="aitc-footer-link">
                        <PhoneOutlined className="aitc-footer-icon" />
                        <span>0287.122.1929</span>
                    </a>
                </div>
            </div>

            {/* Footer Bottom */}
            <div className="aitc-footer-bottom">
                <Text className="aitc-footer-copyright">
                    {t('client.footer.copyright', { year: new Date().getFullYear() })}
                </Text>
            </div>
        </footer>
    );
};

export default Footer;

