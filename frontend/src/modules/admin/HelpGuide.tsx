import React from 'react';
import { Typography, Tabs, List, Collapse, Alert, Divider, Card, Space } from 'antd';
import { useTranslation } from 'react-i18next';
import {
    DashboardOutlined,
    UserOutlined,
    TeamOutlined,
    LaptopOutlined,
    SettingOutlined,
    QuestionCircleOutlined,
    BulbOutlined,
    LockOutlined
} from '@ant-design/icons';
import '../../styles/admin-help-guide.css';

const { Title, Paragraph, Text } = Typography;

const HelpGuide: React.FC = () => {
    const { t } = useTranslation();

    const helpTabs = [
        {
            key: 'overview',
            label: (
                <Space>
                    <QuestionCircleOutlined />
                    {t('admin.layout.help.tabs.overview')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.overview.title')}</Title>
                    <Paragraph>{t('admin.layout.help.overview.description')}</Paragraph>

                    <Divider titlePlacement="left">{t('admin.layout.help.quick_start')}</Divider>
                    <List
                        size="large"
                        dataSource={[
                            {
                                icon: <DashboardOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
                                title: t('admin.layout.help.dashboard_title'),
                                desc: t('admin.layout.help.dashboard_desc')
                            },
                            {
                                icon: <UserOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
                                title: t('admin.layout.help.users_title'),
                                desc: t('admin.layout.help.users_desc')
                            },
                            {
                                icon: <TeamOutlined style={{ fontSize: 24, color: '#faad14' }} />,
                                title: t('admin.layout.help.hrm_title'),
                                desc: t('admin.layout.help.hrm_desc')
                            },
                            {
                                icon: <LaptopOutlined style={{ fontSize: 24, color: '#722ed1' }} />,
                                title: t('admin.layout.help.devices_title'),
                                desc: t('admin.layout.help.devices_desc')
                            },
                        ]}
                        renderItem={(item) => (
                            <List.Item>
                                <List.Item.Meta
                                    avatar={item.icon}
                                    title={<Text strong style={{ fontSize: 16 }}>{item.title}</Text>}
                                    description={<Text>{item.desc}</Text>}
                                />
                            </List.Item>
                        )}
                    />

                    <Divider titlePlacement="left">{t('admin.layout.help.features')}</Divider>
                    <List
                        size="large"
                        dataSource={[
                            t('admin.layout.help.feature_1'),
                            t('admin.layout.help.feature_2'),
                            t('admin.layout.help.feature_3'),
                            t('admin.layout.help.feature_4'),
                        ]}
                        renderItem={(item) => (
                            <List.Item>
                                <Text style={{ fontSize: 15 }}>• {item}</Text>
                            </List.Item>
                        )}
                    />
                </div>
            ),
        },
        {
            key: 'dashboard',
            label: (
                <Space>
                    <DashboardOutlined />
                    {t('admin.layout.help.tabs.dashboard')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.dashboard_guide.title')}</Title>
                    <Paragraph>{t('admin.layout.help.dashboard_guide.description')}</Paragraph>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <Text strong>{t('admin.layout.help.dashboard_guide.stats_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.dashboard_guide.stats_desc')}</Paragraph>,
                            },
                            {
                                key: '2',
                                label: <Text strong>{t('admin.layout.help.dashboard_guide.taxonomy_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.dashboard_guide.taxonomy_desc')}</Paragraph>,
                            },
                            {
                                key: '3',
                                label: <Text strong>{t('admin.layout.help.dashboard_guide.charts_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.dashboard_guide.charts_desc')}</Paragraph>,
                            },
                        ]}
                    />
                </div>
            ),
        },
        {
            key: 'users',
            label: (
                <Space>
                    <UserOutlined />
                    {t('admin.layout.help.tabs.users')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.users_guide.title')}</Title>
                    <Paragraph>{t('admin.layout.help.users_guide.description')}</Paragraph>

                    <List
                        size="large"
                        dataSource={[
                            t('admin.layout.help.users_guide.step_1'),
                            t('admin.layout.help.users_guide.step_2'),
                            t('admin.layout.help.users_guide.step_3'),
                            t('admin.layout.help.users_guide.step_4'),
                        ]}
                        renderItem={(item, index) => (
                            <List.Item>
                                <Card style={{ width: '100%' }}>
                                    <Space>
                                        <Text strong style={{ fontSize: 18, color: '#1890ff' }}>{index + 1}.</Text>
                                        <Text style={{ fontSize: 15 }}>{item}</Text>
                                    </Space>
                                </Card>
                            </List.Item>
                        )}
                    />

                    <Alert
                        message={t('admin.layout.help.users_guide.note_title')}
                        description={t('admin.layout.help.users_guide.note_desc')}
                        type="warning"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                </div>
            ),
        },
        {
            key: 'roles',
            label: (
                <Space>
                    <LockOutlined />
                    {t('admin.layout.help.tabs.roles_permissions')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.roles_permissions_guide.title')}</Title>
                    <Paragraph>{t('admin.layout.help.roles_permissions_guide.description')}</Paragraph>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <Text strong>{t('admin.layout.help.roles_permissions_guide.create_role_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.roles_permissions_guide.create_role_desc')}</Paragraph>,
                            },
                            {
                                key: '2',
                                label: <Text strong>{t('admin.layout.help.roles_permissions_guide.permissions_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.roles_permissions_guide.permissions_desc')}</Paragraph>,
                            },
                            {
                                key: '3',
                                label: <Text strong>{t('admin.layout.help.roles_permissions_guide.mobile_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.roles_permissions_guide.mobile_desc')}</Paragraph>,
                            },
                        ]}
                    />
                </div>
            ),
        },
        {
            key: 'hrm',
            label: (
                <Space>
                    <TeamOutlined />
                    {t('admin.layout.help.tabs.hrm')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.hrm_guide.title')}</Title>
                    <Paragraph>{t('admin.layout.help.hrm_guide.description')}</Paragraph>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <Text strong>{t('admin.layout.help.hrm_guide.add_employee_title')}</Text>,
                                children: (
                                    <List
                                        size="large"
                                        dataSource={[
                                            t('admin.layout.help.hrm_guide.add_step_1'),
                                            t('admin.layout.help.hrm_guide.add_step_2'),
                                            t('admin.layout.help.hrm_guide.add_step_3'),
                                            t('admin.layout.help.hrm_guide.add_step_4'),
                                        ]}
                                        renderItem={(item, index) => (
                                            <List.Item>
                                                <Text>{index + 1}. {item}</Text>
                                            </List.Item>
                                        )}
                                    />
                                ),
                            },
                            {
                                key: '2',
                                label: <Text strong>{t('admin.layout.help.hrm_guide.edit_employee_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.hrm_guide.edit_desc')}</Paragraph>,
                            },
                            {
                                key: '3',
                                label: <Text strong>{t('admin.layout.help.hrm_guide.avatar_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.hrm_guide.avatar_desc')}</Paragraph>,
                            },
                        ]}
                    />
                </div>
            ),
        },
        {
            key: 'devices',
            label: (
                <Space>
                    <LaptopOutlined />
                    {t('admin.layout.help.tabs.devices')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.devices_guide.title')}</Title>
                    <Paragraph>{t('admin.layout.help.devices_guide.description')}</Paragraph>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <Text strong>{t('admin.layout.help.devices_guide.manage_title')}</Text>,
                                children: (
                                    <List
                                        size="large"
                                        dataSource={[
                                            t('admin.layout.help.devices_guide.manage_step_1'),
                                            t('admin.layout.help.devices_guide.manage_step_2'),
                                            t('admin.layout.help.devices_guide.manage_step_3'),
                                        ]}
                                        renderItem={(item, index) => (
                                            <List.Item>
                                                <Text>{index + 1}. {item}</Text>
                                            </List.Item>
                                        )}
                                    />
                                ),
                            },
                            {
                                key: '2',
                                label: <Text strong>{t('admin.layout.help.devices_guide.smart_import_title')}</Text>,
                                children: (
                                    <div>
                                        <Paragraph>{t('admin.layout.help.devices_guide.smart_import_desc')}</Paragraph>
                                        <List
                                            size="large"
                                            dataSource={[
                                                t('admin.layout.help.devices_guide.import_step_1'),
                                                t('admin.layout.help.devices_guide.import_step_2'),
                                                t('admin.layout.help.devices_guide.import_step_3'),
                                            ]}
                                            renderItem={(item, index) => (
                                                <List.Item>
                                                    <Text>{index + 1}. {item}</Text>
                                                </List.Item>
                                            )}
                                        />
                                    </div>
                                ),
                            },
                            {
                                key: '3',
                                label: <Text strong>{t('admin.layout.help.devices_guide.editors_title')}</Text>,
                                children: (
                                    <div>
                                        <Text strong style={{ fontSize: 16 }}>{t('admin.layout.help.devices_guide.visual_editor')}</Text>
                                        <Paragraph>{t('admin.layout.help.devices_guide.visual_editor_desc')}</Paragraph>
                                        <Text strong style={{ fontSize: 16, marginTop: 12, display: 'block' }}>{t('admin.layout.help.devices_guide.json_editor')}</Text>
                                        <Paragraph>{t('admin.layout.help.devices_guide.json_editor_desc')}</Paragraph>
                                    </div>
                                ),
                            },
                            {
                                key: '4',
                                label: <Text strong>{t('admin.layout.help.devices_guide.brands_categories_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.devices_guide.brands_categories_desc')}</Paragraph>,
                            },
                            {
                                key: '5',
                                label: <Text strong>{t('admin.layout.help.devices_guide.expiring_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.devices_guide.expiring_desc')}</Paragraph>,
                            },
                        ]}
                    />
                </div>
            ),
        },
        {
            key: 'customers',
            label: (
                <Space>
                    <TeamOutlined />
                    {t('admin.layout.help.tabs.customers') || 'Customers'}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.customers_guide.title')}</Title>
                    <Paragraph>{t('admin.layout.help.customers_guide.description')}</Paragraph>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <Text strong>{t('admin.layout.help.customers_guide.nav_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.customers_guide.nav_desc')}</Paragraph>,
                            },
                            {
                                key: '2',
                                label: <Text strong>{t('admin.layout.help.customers_guide.view_charts_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.customers_guide.view_charts_desc')}</Paragraph>,
                            },
                            {
                                key: '3',
                                label: <Text strong>{t('admin.layout.help.customers_guide.actions_title')}</Text>,
                                children: <Paragraph>{t('admin.layout.help.customers_guide.actions_desc')}</Paragraph>,
                            },
                        ]}
                    />
                </div>
            ),
        },
        {
            key: 'settings',
            label: (
                <Space>
                    <SettingOutlined />
                    {t('admin.layout.help.tabs.settings')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.settings_guide.title')}</Title>
                    <Paragraph>{t('admin.layout.help.settings_guide.description')}</Paragraph>

                    <List
                        size="large"
                        dataSource={[
                            t('admin.layout.help.settings_guide.theme'),
                            t('admin.layout.help.settings_guide.language'),
                            t('admin.layout.help.settings_guide.prompts'),
                        ]}
                        renderItem={(item) => (
                            <List.Item>
                                <Text style={{ fontSize: 15 }}>• {item}</Text>
                            </List.Item>
                        )}
                    />

                    <Divider />
                    <Title level={5}>{t('admin.layout.help.settings_guide.prompts_title')}</Title>
                    <Paragraph>{t('admin.layout.help.settings_guide.prompts_desc')}</Paragraph>
                    <Alert
                        message={t('admin.layout.help.settings_guide.prompts_warning')}
                        type="warning"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                </div>
            ),
        },
        {
            key: 'tips',
            label: (
                <Space>
                    <BulbOutlined />
                    {t('admin.layout.help.tabs.tips')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.tips.title')}</Title>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <Text strong>{t('admin.layout.help.tips.keyboard_title')}</Text>,
                                children: (
                                    <List
                                        size="large"
                                        dataSource={[
                                            t('admin.layout.help.tips.keyboard_1'),
                                            t('admin.layout.help.tips.keyboard_2'),
                                            t('admin.layout.help.tips.keyboard_3'),
                                        ]}
                                        renderItem={(item) => (
                                            <List.Item>
                                                <Text style={{ fontSize: 15 }}>{item}</Text>
                                            </List.Item>
                                        )}
                                    />
                                ),
                            },
                            {
                                key: '2',
                                label: <Text strong>{t('admin.layout.help.tips.performance_title')}</Text>,
                                children: (
                                    <List
                                        size="large"
                                        dataSource={[
                                            t('admin.layout.help.tips.performance_1'),
                                            t('admin.layout.help.tips.performance_2'),
                                            t('admin.layout.help.tips.performance_3'),
                                        ]}
                                        renderItem={(item) => (
                                            <List.Item>
                                                <Text style={{ fontSize: 15 }}>• {item}</Text>
                                            </List.Item>
                                        )}
                                    />
                                ),
                            },
                            {
                                key: '3',
                                label: <Text strong>{t('admin.layout.help.tips.best_practices_title')}</Text>,
                                children: (
                                    <List
                                        size="large"
                                        dataSource={[
                                            t('admin.layout.help.tips.best_practice_1'),
                                            t('admin.layout.help.tips.best_practice_2'),
                                            t('admin.layout.help.tips.best_practice_3'),
                                            t('admin.layout.help.tips.best_practice_4'),
                                        ]}
                                        renderItem={(item) => (
                                            <List.Item>
                                                <Text style={{ fontSize: 15 }}>• {item}</Text>
                                            </List.Item>
                                        )}
                                    />
                                ),
                            },
                        ]}
                    />
                </div>
            ),
        },
        {
            key: 'faq',
            label: (
                <Space>
                    <QuestionCircleOutlined />
                    {t('admin.layout.help.tabs.faq')}
                </Space>
            ),
            children: (
                <div>
                    <Title level={4}>{t('admin.layout.help.faq.title')}</Title>

                    <Collapse
                        items={[
                            {
                                key: '1',
                                label: <Text strong>{t('admin.layout.help.faq.q1')}</Text>,
                                children: <Paragraph style={{ fontSize: 15 }}>{t('admin.layout.help.faq.a1')}</Paragraph>,
                            },
                            {
                                key: '2',
                                label: <Text strong>{t('admin.layout.help.faq.q2')}</Text>,
                                children: <Paragraph style={{ fontSize: 15 }}>{t('admin.layout.help.faq.a2')}</Paragraph>,
                            },
                            {
                                key: '3',
                                label: <Text strong>{t('admin.layout.help.faq.q3')}</Text>,
                                children: <Paragraph style={{ fontSize: 15 }}>{t('admin.layout.help.faq.a3')}</Paragraph>,
                            },
                            {
                                key: '4',
                                label: <Text strong>{t('admin.layout.help.faq.q4')}</Text>,
                                children: <Paragraph style={{ fontSize: 15 }}>{t('admin.layout.help.faq.a4')}</Paragraph>,
                            },
                            {
                                key: '5',
                                label: <Text strong>{t('admin.layout.help.faq.q5')}</Text>,
                                children: <Paragraph style={{ fontSize: 15 }}>{t('admin.layout.help.faq.a5')}</Paragraph>,
                            },
                        ]}
                    />
                </div>
            ),
        },
    ];

    return (
        <div className="admin-help-guide-container">
            <Title level={2} className="admin-help-guide-title">{t('admin.layout.help.title')}</Title>
            <Paragraph className="admin-help-guide-description">
                {t('admin.layout.help.description')}
            </Paragraph>

            <Tabs
                defaultActiveKey="overview"
                items={helpTabs}
                size="large"
                type="card"
                className="admin-help-guide-tabs"
            />

            <Divider className="admin-help-guide-divider" />
            <Alert
                message={t('admin.layout.help.support_title')}
                description={t('admin.layout.help.support_desc')}
                type="info"
                showIcon
                className="admin-help-guide-alert"
            />
        </div>
    );
};

export default HelpGuide;

