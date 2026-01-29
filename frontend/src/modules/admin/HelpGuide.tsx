import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    HelpCircle,
    LayoutDashboard,
    Lightbulb,
    Lock,
    Settings,
    Laptop,
    User,
    Users,
    Server,
    Building2
} from 'lucide-react';
import '../../styles/admin-help-guide.css';
import Tabs from '../../components/ui/Tabs';
import List from '../../components/ui/List';
import Collapse from '../../components/ui/Collapse';
import Alert from '../../components/ui/Alert';
import Divider from '../../components/ui/Divider';
import Space from '../../components/ui/Space';

const HelpGuide: React.FC = () => {
    const { t } = useTranslation();

    const helpTabs = [
        {
            key: 'overview',
            label: (
                <Space>
                    <HelpCircle size={16} />
                    {t('admin.layout.help.tabs.overview')}
                </Space>
            ),
            children: (
                <div className="admin-help-guide-fade-in">
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.overview.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.overview.description')}</p>

                    <div className="admin-help-guide-divider-glow" />

                    <h4 className="admin-help-guide-subsection-title">
                        <Space>
                            <Lightbulb size={20} className="text-yellow" />
                            {t('admin.layout.help.quick_start')}
                        </Space>
                    </h4>

                    <div className="admin-help-guide-grid">
                        {[
                            {
                                icon: <LayoutDashboard className="admin-help-guide-list-icon text-blue" />,
                                title: t('admin.layout.help.dashboard_title'),
                                desc: t('admin.layout.help.dashboard_desc'),
                                color: 'blue'
                            },
                            {
                                icon: <User className="admin-help-guide-list-icon text-green" />,
                                title: t('admin.layout.help.users_title'),
                                desc: t('admin.layout.help.users_desc'),
                                color: 'green'
                            },
                            {
                                icon: <Users className="admin-help-guide-list-icon text-yellow" />,
                                title: t('admin.layout.help.hrm_title'),
                                desc: t('admin.layout.help.hrm_desc'),
                                color: 'yellow'
                            },
                            {
                                icon: <Laptop className="admin-help-guide-list-icon text-purple" />,
                                title: t('admin.layout.help.devices_title'),
                                desc: t('admin.layout.help.devices_desc'),
                                color: 'purple'
                            }
                        ].map((item, index) => (
                            <div key={index} className={`admin-help-guide-card-modern border-${item.color}`}>
                                <div className={`admin-help-guide-icon-box bg-${item.color}-light`}>
                                    {item.icon}
                                </div>
                                <div className="admin-help-guide-card-content-modern">
                                    <div className="admin-help-guide-card-title">{item.title}</div>
                                    <div className="admin-help-guide-card-desc">{item.desc}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="admin-help-guide-divider-glow" />

                    <h4 className="admin-help-guide-subsection-title">{t('admin.layout.help.features')}</h4>
                    <div className="admin-help-guide-features-grid">
                        {[
                            t('admin.layout.help.feature_1'),
                            t('admin.layout.help.feature_2'),
                            t('admin.layout.help.feature_3'),
                            t('admin.layout.help.feature_4')
                        ].map((item, index) => (
                            <div key={index} className="admin-help-guide-feature-pill">
                                <div className="admin-help-guide-feature-dot" />
                                {item}
                            </div>
                        ))}
                    </div>
                </div>
            )
        },
        {
            key: 'dashboard',
            label: (
                <Space>
                    <LayoutDashboard size={16} />
                    {t('admin.layout.help.tabs.dashboard')}
                </Space>
            ),
            children: (
                <div className="admin-help-guide-fade-in">
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.dashboard_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.dashboard_guide.description')}</p>

                    <div className="admin-help-guide-collapse-modern">
                        <Collapse
                            items={[
                                {
                                    key: '1',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.dashboard_guide.stats_title')}</span>,
                                    children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.dashboard_guide.stats_desc')}</p>
                                },
                                {
                                    key: '2',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.dashboard_guide.taxonomy_title')}</span>,
                                    children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.dashboard_guide.taxonomy_desc')}</p>
                                },
                                {
                                    key: '3',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.dashboard_guide.charts_title')}</span>,
                                    children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.dashboard_guide.charts_desc')}</p>
                                }
                            ]}
                        />
                    </div>
                </div>
            )
        },
        {
            key: 'users',
            label: (
                <Space>
                    <User size={16} />
                    {t('admin.layout.help.tabs.users')}
                </Space>
            ),
            children: (
                <div className="admin-help-guide-fade-in">
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.users_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.users_guide.description')}</p>

                    <div className="admin-help-guide-steps-container">
                        {[
                            t('admin.layout.help.users_guide.step_1'),
                            t('admin.layout.help.users_guide.step_2'),
                            t('admin.layout.help.users_guide.step_3'),
                            t('admin.layout.help.users_guide.step_4')
                        ].map((item, index) => (
                            <div key={index} className="admin-help-guide-step-card">
                                <div className="admin-help-guide-step-number">{index + 1}</div>
                                <div className="admin-help-guide-step-text">{item}</div>
                            </div>
                        ))}
                    </div>

                    <div className="admin-help-guide-alert-wrapper" style={{ marginTop: '24px' }}>
                        <Alert
                            message={t('admin.layout.help.users_guide.note_title')}
                            description={t('admin.layout.help.users_guide.note_desc')}
                            tone="warning"
                            showIcon
                            className="admin-help-guide-alert"
                        />
                    </div>
                </div>
            )
        },
        {
            key: 'roles',
            label: (
                <Space>
                    <Lock size={16} />
                    {t('admin.layout.help.tabs.roles_permissions')}
                </Space>
            ),
            children: (
                <div className="admin-help-guide-fade-in">
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.roles_permissions_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.roles_permissions_guide.description')}</p>

                    <div className="admin-help-guide-collapse-modern">
                        <Collapse
                            items={[
                                {
                                    key: '1',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.roles_permissions_guide.create_role_title')}</span>,
                                    children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.roles_permissions_guide.create_role_desc')}</p>
                                },
                                {
                                    key: '2',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.roles_permissions_guide.permissions_title')}</span>,
                                    children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.roles_permissions_guide.permissions_desc')}</p>
                                },
                                {
                                    key: '3',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.roles_permissions_guide.mobile_title')}</span>,
                                    children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.roles_permissions_guide.mobile_desc')}</p>
                                }
                            ]}
                        />
                    </div>
                </div>
            )
        },
        {
            key: 'hrm',
            label: (
                <Space>
                    <Users size={16} />
                    {t('admin.layout.help.tabs.hrm')}
                </Space>
            ),
            children: (
                <div>
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.hrm_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.hrm_guide.description')}</p>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.hrm_guide.add_employee_title')}</span>,
                                children: (
                                    <List
                                        dataSource={[
                                            t('admin.layout.help.hrm_guide.add_step_1'),
                                            t('admin.layout.help.hrm_guide.add_step_2'),
                                            t('admin.layout.help.hrm_guide.add_step_3'),
                                            t('admin.layout.help.hrm_guide.add_step_4')
                                        ]}
                                        renderItem={(item, index) => (
                                            <span className="admin-help-guide-paragraph">{index + 1}. {item}</span>
                                        )}
                                    />
                                )
                            },
                            {
                                key: '2',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.hrm_guide.edit_employee_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.hrm_guide.edit_desc')}</p>
                            },
                            {
                                key: '3',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.hrm_guide.avatar_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.hrm_guide.avatar_desc')}</p>
                            },
                            {
                                key: '3',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.hrm_guide.avatar_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.hrm_guide.avatar_desc')}</p>
                            }
                        ]}
                    />
                </div>
            )
        },
        {
            key: 'departments',
            label: (
                <Space>
                    <Building2 size={16} />
                    {t('admin.layout.help.tabs.departments')}
                </Space>
            ),
            children: (
                <div>
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.departments_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.departments_guide.description')}</p>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.departments_guide.manage_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.departments_guide.manage_desc')}</p>
                            },
                            {
                                key: '2',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.departments_guide.roles_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.departments_guide.roles_desc')}</p>
                            }
                        ]}
                    />
                </div>
            )
        },
        {
            key: 'devices',
            label: (
                <Space>
                    <Laptop size={16} />
                    {t('admin.layout.help.tabs.devices')}
                </Space>
            ),
            children: (
                <div>
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.devices_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.devices_guide.description')}</p>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.devices_guide.manage_title')}</span>,
                                children: (
                                    <List
                                        dataSource={[
                                            t('admin.layout.help.devices_guide.manage_step_1'),
                                            t('admin.layout.help.devices_guide.manage_step_2'),
                                            t('admin.layout.help.devices_guide.manage_step_3')
                                        ]}
                                        renderItem={(item, index) => (
                                            <span className="admin-help-guide-paragraph">{index + 1}. {item}</span>
                                        )}
                                    />
                                )
                            },
                            {
                                key: '2',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.devices_guide.smart_import_title')}</span>,
                                children: (
                                    <div>
                                        <p className="admin-help-guide-paragraph">{t('admin.layout.help.devices_guide.smart_import_desc')}</p>
                                        <List
                                            dataSource={[
                                                t('admin.layout.help.devices_guide.import_step_1'),
                                                t('admin.layout.help.devices_guide.import_step_2'),
                                                t('admin.layout.help.devices_guide.import_step_3')
                                            ]}
                                            renderItem={(item, index) => (
                                                <span className="admin-help-guide-paragraph">{index + 1}. {item}</span>
                                            )}
                                        />
                                    </div>
                                )
                            },
                            {
                                key: '3',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.devices_guide.editors_title')}</span>,
                                children: (
                                    <div>
                                        <span className="admin-help-guide-strong admin-help-guide-block">{t('admin.layout.help.devices_guide.visual_editor')}</span>
                                        <p className="admin-help-guide-paragraph">{t('admin.layout.help.devices_guide.visual_editor_desc')}</p>
                                        <span className="admin-help-guide-strong admin-help-guide-block">{t('admin.layout.help.devices_guide.json_editor')}</span>
                                        <p className="admin-help-guide-paragraph">{t('admin.layout.help.devices_guide.json_editor_desc')}</p>
                                    </div>
                                )
                            },
                            {
                                key: '4',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.devices_guide.brands_categories_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.devices_guide.brands_categories_desc')}</p>
                            },
                            {
                                key: '5',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.devices_guide.expiring_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.devices_guide.expiring_desc')}</p>
                            }
                        ]}
                    />
                </div>
            )
        },
        {
            key: 'customers',
            label: (
                <Space>
                    <Users size={16} />
                    {t('admin.layout.help.tabs.customers') || 'Customers'}
                </Space>
            ),
            children: (
                <div>
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.customers_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.customers_guide.description')}</p>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.customers_guide.nav_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.customers_guide.nav_desc')}</p>
                            },
                            {
                                key: '2',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.customers_guide.view_charts_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.customers_guide.view_charts_desc')}</p>
                            },
                            {
                                key: '3',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.customers_guide.actions_title')}</span>,
                                children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.customers_guide.actions_desc')}</p>
                            }
                        ]}
                    />
                </div>
            )
        },
        {
            key: 'system',
            label: (
                <Space>
                    <Server size={16} />
                    {t('admin.layout.help.tabs.system')}
                </Space>
            ),
            children: (
                <div className="admin-help-guide-fade-in">
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.system_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.system_guide.description')}</p>

                    <div className="admin-help-guide-collapse-modern">
                        <Collapse
                            items={[
                                {
                                    key: '1',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.system_guide.deploy_title')}</span>,
                                    children: (
                                        <div>
                                            <p className="admin-help-guide-paragraph">{t('admin.layout.help.system_guide.deploy_desc')}</p>
                                            <div style={{ background: '#1e293b', padding: '12px', borderRadius: '8px', color: '#10b981', fontFamily: 'monospace', fontSize: '13px', marginTop: '8px' }}>
                                                docker-compose up -d --build
                                            </div>
                                        </div>
                                    )
                                },
                                {
                                    key: '2',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.system_guide.logs_title')}</span>,
                                    children: (
                                        <div>
                                            <p className="admin-help-guide-paragraph">{t('admin.layout.help.system_guide.logs_desc')}</p>
                                            <div style={{ background: '#1e293b', padding: '12px', borderRadius: '8px', color: '#e2e8f0', fontFamily: 'monospace', fontSize: '13px', marginTop: '8px' }}>
                                                <span style={{ color: '#94a3b8' }}># View all logs</span><br />
                                                <span style={{ color: '#10b981' }}>docker-compose logs -f</span><br /><br />
                                                <span style={{ color: '#94a3b8' }}># View backend logs</span><br />
                                                <span style={{ color: '#10b981' }}>docker-compose logs -f backend</span>
                                            </div>
                                        </div>
                                    )
                                },
                                {
                                    key: '3',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.system_guide.backup_title')}</span>,
                                    children: <p className="admin-help-guide-paragraph">{t('admin.layout.help.system_guide.backup_desc')}</p>
                                },
                                {
                                    key: '4',
                                    label: <span className="admin-help-guide-strong">{t('admin.layout.help.system_guide.localization_title', 'Localization (Languages)')}</span>,
                                    children: (
                                        <div>
                                            <p className="admin-help-guide-paragraph">{t('admin.layout.help.system_guide.localization_desc', "To modify text or add translations, edit files in 'frontend/src/i18n/locales/'. Use 'en.json' for English and 'vi.json' for Vietnamese.")}</p>
                                        </div>
                                    )
                                }
                            ]}
                        />
                    </div>
                </div>
            )
        },
        {
            key: 'settings',
            label: (
                <Space>
                    <Settings size={16} />
                    {t('admin.layout.help.tabs.settings')}
                </Space>
            ),
            children: (
                <div>
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.settings_guide.title')}</h3>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.settings_guide.description')}</p>

                    <List
                        dataSource={[
                            t('admin.layout.help.settings_guide.theme'),
                            t('admin.layout.help.settings_guide.language'),
                            t('admin.layout.help.settings_guide.prompts')
                        ]}
                        renderItem={(item) => (
                            <span className="admin-help-guide-feature-item">- {item}</span>
                        )}
                    />

                    <Divider />
                    <h4 className="admin-help-guide-subsection-title">{t('admin.layout.help.settings_guide.prompts_title')}</h4>
                    <p className="admin-help-guide-paragraph">{t('admin.layout.help.settings_guide.prompts_desc')}</p>
                    <Alert
                        message={t('admin.layout.help.settings_guide.prompts_warning')}
                        tone="warning"
                        showIcon
                        className="admin-help-guide-alert"
                    />
                </div>
            )
        },
        {
            key: 'tips',
            label: (
                <Space>
                    <Lightbulb size={16} />
                    {t('admin.layout.help.tabs.tips')}
                </Space>
            ),
            children: (
                <div>
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.tips.title')}</h3>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.tips.keyboard_title')}</span>,
                                children: (
                                    <List
                                        dataSource={[
                                            t('admin.layout.help.tips.keyboard_1'),
                                            t('admin.layout.help.tips.keyboard_2'),
                                            t('admin.layout.help.tips.keyboard_3')
                                        ]}
                                        renderItem={(item) => (
                                            <span className="admin-help-guide-tips-item">{item}</span>
                                        )}
                                    />
                                )
                            },
                            {
                                key: '2',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.tips.performance_title')}</span>,
                                children: (
                                    <List
                                        dataSource={[
                                            t('admin.layout.help.tips.performance_1'),
                                            t('admin.layout.help.tips.performance_2'),
                                            t('admin.layout.help.tips.performance_3')
                                        ]}
                                        renderItem={(item) => (
                                            <span className="admin-help-guide-tips-item">- {item}</span>
                                        )}
                                    />
                                )
                            },
                            {
                                key: '3',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.tips.best_practices_title')}</span>,
                                children: (
                                    <List
                                        dataSource={[
                                            t('admin.layout.help.tips.best_practice_1'),
                                            t('admin.layout.help.tips.best_practice_2'),
                                            t('admin.layout.help.tips.best_practice_3'),
                                            t('admin.layout.help.tips.best_practice_4')
                                        ]}
                                        renderItem={(item) => (
                                            <span className="admin-help-guide-tips-item">- {item}</span>
                                        )}
                                    />
                                )
                            }
                        ]}
                    />
                </div>
            )
        },
        {
            key: 'faq',
            label: (
                <Space>
                    <HelpCircle size={16} />
                    {t('admin.layout.help.tabs.faq')}
                </Space>
            ),
            children: (
                <div>
                    <h3 className="admin-help-guide-section-title">{t('admin.layout.help.faq.title')}</h3>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.faq.q1')}</span>,
                                children: <p className="admin-help-guide-faq-item">{t('admin.layout.help.faq.a1')}</p>
                            },
                            {
                                key: '2',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.faq.q2')}</span>,
                                children: <p className="admin-help-guide-faq-item">{t('admin.layout.help.faq.a2')}</p>
                            },
                            {
                                key: '3',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.faq.q3')}</span>,
                                children: <p className="admin-help-guide-faq-item">{t('admin.layout.help.faq.a3')}</p>
                            },
                            {
                                key: '4',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.faq.q4')}</span>,
                                children: <p className="admin-help-guide-faq-item">{t('admin.layout.help.faq.a4')}</p>
                            },
                            {
                                key: '5',
                                label: <span className="admin-help-guide-strong">{t('admin.layout.help.faq.q5')}</span>,
                                children: <p className="admin-help-guide-faq-item">{t('admin.layout.help.faq.a5')}</p>
                            }
                        ]}
                    />
                </div>
            )
        }
    ];

    return (
        <div className="admin-help-guide-container">
            <h2 className="admin-help-guide-title">{t('admin.layout.help.title')}</h2>
            <p className="admin-help-guide-description">
                {t('admin.layout.help.description')}
            </p>

            <Tabs
                defaultActiveKey="overview"
                items={helpTabs}
                className="admin-help-guide-tabs"
            />

            <Divider className="admin-help-guide-divider" />
            <Alert
                message={t('admin.layout.help.support_title')}
                description={t('admin.layout.help.support_desc')}
                tone="info"
                showIcon
                className="admin-help-guide-alert"
            />
        </div>
    );
};

export default HelpGuide;
