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

const { Title, Paragraph } = Typography;

interface Device {
  _id: string;
  name: string;
  brand?: string;
  image?: string;
  specs?: Record<string, unknown>;
  raw_data?: {
    image?: string;
  };
}

const ClientDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [featuredDevices, setFeaturedDevices] = useState<Device[]>([]);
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
      const response = await axiosClient.get("/cmp/devices?limit=3");
      setFeaturedDevices(response.data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const [devicesRes, categoriesRes, brandsRes] = await Promise.all([
        axiosClient.get("/cmp/devices"),
        axiosClient.get("/categories"),
        axiosClient.get("/brands"),
      ]);
      setStats({
        totalDevices: devicesRes.data?.length || 0,
        categories: categoriesRes.data?.length || 0,
        brands: brandsRes.data?.length || 0,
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

  const [hoveredStat, setHoveredStat] = useState<string | null>(null);
  const [hoveredFeature, setHoveredFeature] = useState<number | null>(null);
  const [hoveredDevice, setHoveredDevice] = useState<string | null>(null);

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
            style={{ fontSize: screens.md ? 48 : 32, color: "#fff" }}
          >
            {t("client.dashboard.hero.title_prefix")}{" "}
            <span style={{ color: "#ffd700" }}>
              {t("client.dashboard.hero.title_highlight")}
            </span>
          </Title>

          <Paragraph className="client-dashboard-hero-description">
            {t("client.dashboard.hero.description_line1")}
            <br />
            {t("client.dashboard.hero.description_line2")}
          </Paragraph>

          <Space size="large" wrap>
            <Button
              type="primary"
              size="large"
              icon={<LaptopOutlined />}
              onClick={() => navigate("/client/products")}
              className="client-dashboard-hero-primary-btn"
            >
              {t("client.dashboard.hero.primary_cta")}
            </Button>
            <Button
              ghost
              size="large"
              icon={<AppstoreOutlined />}
                onClick={() => navigate("/client/products")}
              className="client-dashboard-hero-secondary-btn"
            >
              {t("client.dashboard.hero.secondary_cta")}
            </Button>
          </Space>
        </div>
      </div>

      <div className="client-dashboard-container">
        {/* Stats Section */}
        <Row gutter={[16, 24]} style={{ marginBottom: screens.md ? 64 : 48 }}>
          {statCards.map((card) => (
            <Col xs={24} sm={12} md={8} key={card.key}>
              <Card
                className={`client-dashboard-stat-card ${
                  hoveredStat === card.key ? "is-hovered" : ""
                }`}
                onMouseEnter={() => setHoveredStat(card.key)}
                onMouseLeave={() => setHoveredStat(null)}
                style={{
                  background:
                    hoveredStat === card.key
                      ? "linear-gradient(135deg, #ffffff 0%, #f5f7ff 100%)"
                      : "#fff",
                  boxShadow:
                    hoveredStat === card.key
                      ? `0 16px 44px ${card.shadow}`
                      : "0 8px 30px rgba(0,0,0,0.1)",
                  transform:
                    hoveredStat === card.key ? "translateY(-6px)" : "none",
                }}
              >
                <div
                  className="client-dashboard-stat-bar"
                  style={{
                    background: `linear-gradient(90deg, ${card.color}, ${card.accent})`,
                    opacity: hoveredStat === card.key ? 0.9 : 0.6,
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
                <Card
                  onMouseEnter={() => setHoveredFeature(index)}
                  onMouseLeave={() => setHoveredFeature(null)}
                  hoverable
                  className={`client-dashboard-feature-card ${
                    hoveredFeature === index ? "is-hovered" : ""
                  }`}
                >
                  <div className="client-dashboard-feature-overlay" />
                  <div className="client-dashboard-feature-icon">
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
                  : null;

                return (
                  <Col xs={24} sm={12} lg={8} key={device._id}>
                    <Badge.Ribbon
                      text={t("client.dashboard.featured.ribbon")}
                      color="red"
                      style={{ display: "block" }}
                    >
                      <Card
                        hoverable
                        onMouseEnter={() => setHoveredDevice(device._id)}
                        onMouseLeave={() => setHoveredDevice(null)}
                        className={`client-dashboard-device-card ${
                          hoveredDevice === device._id ? "is-hovered" : ""
                        }`}
                        cover={
                          <div
                            className="client-dashboard-device-cover"
                            style={{
                              height: screens.xs ? 160 : 200,
                              padding: screens.xs ? 16 : 24,
                            }}
                          >
                            <div className="client-dashboard-device-cover-overlay" />
                            {imgUrl ? (
                              <img
                                src={imgUrl}
                                alt={device.name}
                                className="client-dashboard-device-image"
                                style={{
                                  transform:
                                    hoveredDevice === device._id
                                      ? "translateY(-6px) scale(1.03)"
                                      : "none",
                                  filter:
                                    hoveredDevice === device._id
                                      ? "drop-shadow(0 15px 25px rgba(0,0,0,0.18))"
                                      : "none",
                                }}
                              />
                            ) : (
                              <LaptopOutlined
                                className="client-dashboard-device-icon"
                                style={{
                                  fontSize: screens.xs ? 48 : 72,
                                }}
                              />
                            )}
                            {/* Star badge removed */}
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
        </div>
      </div>
    </div>
  );
};

export default ClientDashboard;
