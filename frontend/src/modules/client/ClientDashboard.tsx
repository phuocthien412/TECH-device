import React from 'react';
import DashboardHero from './components/DashboardHero';
import DashboardStatsGrid from './components/DashboardStatsGrid';

import '../../styles/client/dashboard/client-dashboard.css';
import '../../styles/client/dashboard/client-dashboard-animations.css';

const ClientDashboard: React.FC = () => {
    return (
        <div className="client-dashboard-root">
            <DashboardHero />
            <DashboardStatsGrid />
        </div>
    );
};

export default ClientDashboard;
