import React, { useEffect, useMemo, useState } from "react";
import {
  Card,
  Row,
  Col,
  Typography,
  Button,
  Space,
  Spin,
  Tag,
  Grid,
  Statistic,
  Progress,
  Badge,
} from "antd";
import {
  LaptopOutlined,
  AppstoreOutlined,
  ArrowRightOutlined,
  RocketOutlined,
  SafetyOutlined,
  TrophyOutlined,
  FireOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { useTranslation } from "react-i18next";
import "../../styles/client-dashboard.css";
import type { ApiResponse, ClientDevice, BrandOption, CategoryOption } from "../../types/client";

const { Title, Paragraph } = Typography;

const ClientDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [featuredDevices, setFeaturedDevices] = useState<ClientDevice[]>([]);
  const [stats, setStats] = useState({
    totalDevices: 0,
    categories: 0,
    brands: 0,
  });

  useEffect(() => {
    fetchFeaturedDevices();
    fetchStats();
  }, []);

  const fetchFeaturedDevices = async () => {
    try {
      const response = await axiosClient.get<ApiResponse<ClientDevice[]>>("/cmp/devices?limit=3");
      setFeaturedDevices((response as unknown as ApiResponse<ClientDevice[]>).data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const [devicesRes, categoriesRes, brandsRes] = await Promise.all([
        axiosClient.get<ApiResponse<ClientDevice[]>>("/cmp/devices"),
        axiosClient.get<ApiResponse<CategoryOption[]>>("/categories"),
        axiosClient.get<ApiResponse<BrandOption[]>>("/brands"),
      ]);
      setStats({
        totalDevices: (devicesRes as unknown as ApiResponse<ClientDevice[]>).data?.length || 0,
        categories: (categoriesRes as unknown as ApiResponse<CategoryOption[]>).data?.length || 0,
        brands: (brandsRes as unknown as ApiResponse<BrandOption[]>).data?.length || 0,
      });
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  };

  const screens = Grid.useBreakpoint();

  const features = useMemo(
    () => [
      {
        icon: <SafetyOutlined style={{ fontSize: 28, color: "#1890ff" }} />,
        title: t("client.dashboard.features.secure.title"),
        description: t("client.dashboard.features.secure.description"),
      },
      {
        icon: <RocketOutlined style={{ fontSize: 28, color: "#52c41a" }} />,
        title: t("client.dashboard.features.performance.title"),
        description: t("client.dashboard.features.performance.description"),
      },
      {
        icon: <TrophyOutlined style={{ fontSize: 28, color: "#faad14" }} />,
        title: t("client.dashboard.features.awards.title"),
        description: t("client.dashboard.features.awards.description"),
      },
    ],
    [t]
  );

  const statCards = useMemo(
    () => [
      {
        key: "devices",
        title: t("client.dashboard.stats.total_devices"),
        value: stats.totalDevices,
        icon: <LaptopOutlined style={{ color: "#2563eb" }} />,
        color: "#2563eb",
        accent: "#22c55e",
        max: 120,
        shadow: "rgba(37, 99, 235, 0.18)",
      },
      {
        key: "categories",
        title: t("client.dashboard.stats.categories"),
        value: stats.categories,
        icon: <AppstoreOutlined style={{ color: "#0ea5e9" }} />,
        color: "#0ea5e9",
        accent: "#a855f7",
        max: 40,
        shadow: "rgba(14, 165, 233, 0.18)",
      },
      {
        key: "brands",
        title: t("client.dashboard.stats.brands"),
        value: stats.brands,
        icon: <TeamOutlined style={{ color: "#a855f7" }} />,
        color: "#a855f7",
        accent: "#f97316",
        max: 80,
        shadow: "rgba(168, 85, 247, 0.18)",
      },
    ],
    [stats, t]
  );



  return (
    <div className="client-dashboard-root">
      {/* Hero Section */}
      <div className="client-dashboard-hero">
        {/* Background Pattern */}
        <div className="client-dashboard-hero-bgpattern" />

        <div className="client-dashboard-hero-inner">
          <Title
            level={1}
            className="client-dashboard-hero-title"
          >
            {t("client.dashboard.hero.title_prefix")}{" "}
            <span className="client-dashboard-hero-title-highlight">
              {t("client.dashboard.hero.title_highlight")}
            </span>
          </Title>

          <Paragraph className="client-dashboard-hero-description">
            {t("client.dashboard.hero.description_line1")}
            <br />
            {t("client.dashboard.hero.description_line2")}
          </Paragraph>

          <div className="client-dashboard-hero-actions">
            <Button
              type="primary"
              size="large"
              icon={<RocketOutlined />}
              onClick={() => navigate("/client/products")}
              className="client-dashboard-hero-primary-btn"
            >
              {t("client.dashboard.hero.primary_cta")}
            </Button>
          </div>
        </div>
      </div>

      <div className="client-dashboard-container">
        {/* Stats Section */}
        <Row gutter={[16, 24]} style={{ marginBottom: screens.md ? 64 : 48 }}>
          {statCards.map((card) => (
            <Col xs={24} sm={12} md={8} key={card.key}>
              <Card className="client-dashboard-stat-card">
                <div
                  className="client-dashboard-stat-bar"
                  style={{
                    background: `linear-gradient(90deg, ${card.color}, ${card.accent})`,
                  }}
                />
                <Statistic
                  title={
                    <span className="client-dashboard-stat-title">
                      {card.title}
                    </span>
                  }
                  value={card.value}
                  prefix={card.icon}
                  styles={{
                    content: {
                      color: card.color,
                      fontSize: screens.xs ? 26 : 34,
                      fontWeight: 700,
                    },
                  }}
                />
                <Progress
                  percent={Math.min((card.value / card.max) * 100, 100)}
                  strokeColor={card.color}
                  showInfo={false}
                  className="client-dashboard-stat-progress"
                />
              </Card>
            </Col>
          ))}
        </Row>

        {/* Features Section */}
        <div style={{ marginBottom: screens.md ? 64 : 48 }}>
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <Title level={2} className="client-dashboard-section-title">
              {t("client.dashboard.features.title")}
            </Title>
            <Paragraph className="client-dashboard-section-subtitle">
              {t("client.dashboard.features.subtitle")}
            </Paragraph>
          </div>

          <Row gutter={[16, 24]} justify="center" align="stretch">
            {features.map((feature, index) => (
              <Col xs={24} sm={12} md={8} key={index}>
                <Card hoverable className="client-dashboard-feature-card">
                  <div className="client-dashboard-feature-overlay" />
                  <div
                    className="client-dashboard-feature-icon"
                    style={{
                      background:
                        index === 0
                          ? "rgba(24, 144, 255, 0.1)"
                          : index === 1
                            ? "rgba(82, 196, 26, 0.1)"
                            : "rgba(250, 173, 20, 0.1)",
                    }}
                  >
                    {feature.icon}
                  </div>
                  <div className="client-dashboard-feature-content">
                    <Title level={4} className="client-dashboard-feature-title">
                      {feature.title}
                    </Title>
                    <Paragraph className="client-dashboard-feature-description">
                      {feature.description}
                    </Paragraph>
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        </div>

        {/* Featured Devices Section */}
        <div>
          <div
            className="client-dashboard-featured-header"
            style={{
              alignItems: screens.xs ? "flex-start" : "center",
              flexDirection: screens.xs ? "column" : "row",
              gap: screens.xs ? 16 : 0,
            }}
          >
            <div>
              <Title level={2} className="client-dashboard-featured-title">
                <FireOutlined style={{ color: "#ff4d4f", marginRight: 12 }} />
                {t("client.dashboard.featured.title")}
              </Title>
              <Paragraph className="client-dashboard-featured-subtitle">
                {t("client.dashboard.featured.subtitle")}
              </Paragraph>
            </div>
            <Button
              type="primary"
              ghost
              onClick={() => navigate("/client/products")}
              className="client-dashboard-featured-button"
              style={{
                alignSelf: screens.xs ? "flex-start" : "auto",
              }}
            >
              {t("client.dashboard.featured.view_all")} <ArrowRightOutlined />
            </Button>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "80px 0" }}>
              <Spin size="large" />
              <div style={{ marginTop: 16, color: "#666" }}>
                {t("client.shared.loading_devices")}
              </div>
            </div>
          ) : featuredDevices.length === 0 ? (
            <Card style={{ textAlign: "center", padding: "60px 20px" }}>
              <ClockCircleOutlined
                style={{ fontSize: 64, color: "#d9d9d9", marginBottom: 16 }}
              />
              <Title level={3} style={{ color: "#999" }}>
                {t("client.shared.coming_soon")}
              </Title>
              <Paragraph style={{ color: "#666" }}>
                {t("client.shared.coming_soon_description")}
              </Paragraph>
              <Button
                type="primary"
                onClick={() => navigate("/client/products")}
              >
                {t("client.shared.browse_all_products")}
              </Button>
            </Card>
          ) : (
            <Row gutter={[16, 24]} justify="center">
              {featuredDevices.map((device) => {
                const imgPath = device.raw_data?.image || device.image;
                const imgUrl = imgPath
                  ? imgPath.startsWith("http")
                    ? imgPath
                    : `${import.meta.env.VITE_FILE_BASE_URL}${imgPath}`
                  : '/images/customer-logo.png';

                return (
                  <Col xs={24} sm={12} lg={8} key={device._id}>
                    <Badge.Ribbon
                      text={t("client.dashboard.featured.ribbon")}
                      color="red"
                      style={{ display: "block" }}
                    >
                      <Card
                        hoverable
                        className="client-dashboard-device-card"
                        cover={
                          <div
                            className="client-dashboard-device-cover"
                            style={{
                              height: screens.xs ? 160 : 200,
                              padding: screens.xs ? 16 : 24,
                            }}
                          >
                            <div className="client-dashboard-device-cover-overlay" />
                            <img
                              src={imgUrl}
                              alt={device.name}
                              className="client-dashboard-device-image"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                if (
                                  target.src !==
                                  window.location.origin + "/images/customer-logo.png"
                                ) {
                                  target.src = "/images/customer-logo.png";
                                }
                              }}
                            />
                          </div>
                        }
                      >
                        <div className="client-dashboard-device-body">
                          <div className="client-dashboard-device-header">
                            <Title
                              level={4}
                              className="client-dashboard-device-title"
                            >
                              {device.name}
                            </Title>
                            {device.brand && (
                              <Tag
                                color="processing"
                                className="client-dashboard-device-brand"
                              >
                                {device.brand}
                              </Tag>
                            )}
                          </div>

                          {device.specs &&
                            Object.keys(device.specs).length > 0 && (
                              <div className="client-dashboard-device-specs">
                                {Object.entries(device.specs)
                                  .slice(0, 3)
                                  .map(([k, v]) => (
                                    <div
                                      key={k}
                                      className="client-dashboard-device-spec"
                                    >
                                      <span className="client-dashboard-device-spec-key">
                                        {k}:
                                      </span>
                                      <span className="client-dashboard-device-spec-value">
                                        {String(v)}
                                      </span>
                                    </div>
                                  ))}
                              </div>
                            )}

                          <Space
                            className="client-dashboard-device-actions"
                            orientation={screens.xs ? "vertical" : "horizontal"}
                            size={screens.xs ? 8 : "small"}
                          >
                            <Button
                              type="primary"
                              icon={<CheckCircleOutlined />}
                              onClick={() =>
                                navigate(`/client/products/${device._id}`)
                              }
                              className="client-dashboard-device-button"
                              size={screens.xs ? "small" : "middle"}
                            >
                              {t("client.shared.view_details")}
                            </Button>
                          </Space>
                        </div>
                      </Card>
                    </Badge.Ribbon>
                  </Col>
                );
              })}
            </Row>
          )}
        </div >
      </div >
    </div >
  );
};

export default ClientDashboard;
