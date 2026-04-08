import React from 'react';
import { Mail, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../styles/common/layout/footer.css';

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
                    <p className="aitc-footer-text">
                        {t('client.footer.tagline')}
                    </p>
                </div>

                {/* Main Office Section */}
                <div className="aitc-footer-section">
                    <h3 className="aitc-footer-title">{t('client.footer.main_office')}</h3>
                    <p className="aitc-footer-text">
                        {t('client.footer.main_office_address')}
                    </p>
                    <div style={{ marginTop: 8 }}>
                        <p className="aitc-footer-text" style={{ fontWeight: 600 }}>
                            {t('client.footer.working_hours')}
                        </p>
                        <p className="aitc-footer-text">
                            {t('client.footer.working_hours_time')}
                        </p>
                    </div>
                </div>

                {/* Representative Office Section */}
                <div className="aitc-footer-section">
                    <h3 className="aitc-footer-title">{t('client.footer.representative_office')}</h3>
                    <p className="aitc-footer-text">
                        {t('client.footer.representative_office_address')}
                    </p>
                </div>

                {/* Contact Section */}
                <div className="aitc-footer-section">
                    <h3 className="aitc-footer-title">{t('client.footer.contact')}</h3>
                    <a href="mailto:Support@aitc-jsc.com" className="aitc-footer-link">
                        <Mail size={16} />
                        <span>Support@aitc-jsc.com</span>
                    </a>
                    <a href="tel:02871221929" className="aitc-footer-link">
                        <Phone size={16} />
                        <span>0287.122.1929</span>
                    </a>
                </div>
            </div>

            {/* Footer Bottom */}
            <div className="aitc-footer-bottom">
                <p className="aitc-footer-copyright">
                    {t('client.footer.copyright', { year: new Date().getFullYear() })}
                </p>
            </div>
        </footer>
    );
};

export default Footer;
