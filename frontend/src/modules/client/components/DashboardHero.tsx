import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import useBreakpoints from '../../../hooks/useBreakpoints';

const DashboardHero: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const screens = useBreakpoints();
    const [searchQuery, setSearchQuery] = useState('');

    const handleSearch = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (searchQuery.trim()) {
            navigate(`/client/search?q=${encodeURIComponent(searchQuery.trim())}`);
        } else {
            navigate('/client/search');
        }
    };

    return (
        <div className="client-dashboard-hero">
            <div className="client-dashboard-hero-bgpattern" />

            <div className="client-dashboard-hero-inner">
                <h1 className="client-dashboard-hero-title animate-enter">
                    {t('client.dashboard.hero.title_prefix')}{' '}
                    <span className="client-dashboard-hero-title-highlight">
                        {t('client.dashboard.hero.title_highlight')}
                    </span>
                </h1>

                <p className="client-dashboard-hero-description animate-enter delay-100">
                    {t('client.dashboard.hero.description_line1')}
                    <br />
                </p>

                <form
                    className="client-dashboard-search-wrap animate-enter delay-200"
                    onSubmit={handleSearch}
                >
                    <div className="client-dashboard-search-bar">
                        <Search className="client-dashboard-search-icon" size={24} />
                        <input
                            type="text"
                            className="client-dashboard-search-input"
                            placeholder={t('client.search.keyword_placeholder', 'What device are you looking for?')}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        <button type="submit" className="client-dashboard-search-submit">
                            {screens.sm ? t('client.search.title', 'Search') : <ArrowRight size={20} />}
                        </button>
                    </div>
                    <div className="client-dashboard-search-hints">
                        <span>{t('client.dashboard.hero.search_hints', 'Hints')}:</span>
                        <button type="button" onClick={() => navigate('/client/search?q=HPE Aruba')}>HPE Aruba</button>
                        <button type="button" onClick={() => navigate('/client/search?q=Switch')}>Switch</button>
                        <button type="button" onClick={() => navigate('/client/search?q=AP')}>AP</button>
                        <button type="button" onClick={() => navigate('/client/search?q=Mobility Conductor')}>Mobility Conductor</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default DashboardHero;
