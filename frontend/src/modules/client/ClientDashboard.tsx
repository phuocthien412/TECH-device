import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Flame,
  Laptop,
  LayoutGrid,
  Rocket,
  Users,
  CheckCircle,
  Clock,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { useTranslation } from "react-i18next";
import "../../styles/client-dashboard.css";
import "../../styles/client-dashboard-animations.css";
import type { ApiResponse, ClientDevice, BrandOption, CategoryOption } from "../../types/client";
import Card from "../../components/ui/Card";
import Tag from "../../components/ui/Tag";
import Button from "../../components/ui/Button";
import Spinner from "../../components/ui/Spinner";
import { useConfirmPopup } from "../../components/common/ConfirmPopup";

type Breakpoints = {
  sm: boolean;
  md: boolean;
};

const useBreakpoints = (): Breakpoints => {
  const [state, setState] = useState<Breakpoints>({
    sm: false,
    md: false,
  });

  useEffect(() => {
    const smQuery = window.matchMedia("(min-width: 576px)");
    const mdQuery = window.matchMedia("(min-width: 768px)");

    const update = () => {
      setState({
        sm: smQuery.matches,
        md: mdQuery.matches,
      });
    };

    update();

    smQuery.addEventListener?.("change", update);
    mdQuery.addEventListener?.("change", update);

    return () => {
      smQuery.removeEventListener?.("change", update);
      mdQuery.removeEventListener?.("change", update);
    };
  }, []);

  return state;
};



const useCountUp = (end: number, duration: number = 2000) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTime: number | null = null;
    let animationFrame: number;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = timestamp - startTime;
      const percentage = Math.min(progress / duration, 1);

      // Easing function (easeOutExpo)
      const ease = (t: number) => t === 1 ? 1 : 1 - Math.pow(2, -10 * t);

      setCount(Math.floor(end * ease(percentage)));

      if (progress < duration) {
        animationFrame = requestAnimationFrame(animate);
      } else {
        setCount(end);
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrame);
  }, [end, duration]);

  return count;
};

const AnimatedNumber: React.FC<{ value: number }> = ({ value }) => {
  const count = useCountUp(value);
  return <>{count}</>;
};

const ClientDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { confirm } = useConfirmPopup();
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
      const response = await axiosClient.get<ApiResponse<ClientDevice[]>>("/srl/devices?limit=3");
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
        axiosClient.get<ApiResponse<ClientDevice[]>>("/srl/devices"),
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

  const screens = useBreakpoints();



  const statCards = useMemo(
    () => [
      {
        key: "devices",
        title: t("client.dashboard.stats.total_devices"),
        value: stats.totalDevices,
        icon: <Laptop size={22} />,
        color: "#2563eb",
        accent: "#22c55e",
        max: 120,
        shadow: "rgba(37, 99, 235, 0.18)",
      },
      {
        key: "categories",
        title: t("client.dashboard.stats.categories"),
        value: stats.categories,
        icon: <LayoutGrid size={22} />,
        color: "#0ea5e9",
        accent: "#a855f7",
        max: 40,
        shadow: "rgba(14, 165, 233, 0.18)",
      },
      {
        key: "brands",
        title: t("client.dashboard.stats.brands"),
        value: stats.brands,
        icon: <Users size={22} />,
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
      <div className="client-dashboard-hero">
        <div className="client-dashboard-hero-bgpattern" />

        <div className="client-dashboard-hero-inner">
          <h1 className="client-dashboard-hero-title animate-enter">
            {t("client.dashboard.hero.title_prefix")}{" "}
            <span className="client-dashboard-hero-title-highlight">
              {t("client.dashboard.hero.title_highlight")}
            </span>
          </h1>

          <p className="client-dashboard-hero-description animate-enter delay-100">
            {t("client.dashboard.hero.description_line1")}
            <br />
            {t("client.dashboard.hero.description_line2")}
          </p>

          <div className="client-dashboard-hero-actions animate-enter delay-200">
            <Button
              variant="secondary"
              size="large"
              icon={<Rocket size={18} />}
              className="client-dashboard-hero-primary-btn"
              onClick={() =>
                confirm({
                  title: t("common.confirm", "Confirm"),
                  content: t("client.dashboard.hero.confirm_view", "View products now?"),
                  onConfirm: () => navigate("/client/products"),
                })
              }
            >
              {t("client.dashboard.hero.primary_cta")}
            </Button>
          </div>
        </div>
      </div>

      <div className="client-dashboard-container">
        <div className="client-dashboard-stats-grid">
          {statCards.map((card, index) => (
            <Card
              key={card.key}
              className={`client-dashboard-stat-card animate-enter`}
              style={{ animationDelay: `${300 + (index * 100)}ms` }}
            >
              <div
                className="client-dashboard-stat-bar"
                style={{
                  background: `linear-gradient(90deg, ${card.color}, ${card.accent})`,
                }}
              />
              <div className="client-dashboard-stat-icon" style={{ color: card.color }}>
                {card.icon}
              </div>
              <div className="client-dashboard-stat-title">{card.title}</div>
              <div className="client-dashboard-stat-value" style={{ color: card.color }}>
                <AnimatedNumber value={card.value} />
              </div>
              <div className="client-dashboard-progress">
                <span
                  style={{
                    width: `${Math.min((card.value / card.max) * 100, 100)}%`,
                    background: card.color,
                    boxShadow: `0 8px 18px ${card.shadow}`,
                    transition: 'width 1.5s ease-out'
                  }}
                />
              </div>
            </Card>
          ))}
        </div>



        <div className="client-dashboard-section animate-enter delay-500">
          <div className="client-dashboard-featured-header">
            <div>
              <h2 className="client-dashboard-featured-title">
                <Flame size={22} className="animate-pulse text-orange-500" />
                {t("client.dashboard.featured.title")}
              </h2>
              <p className="client-dashboard-featured-subtitle">
                {t("client.dashboard.featured.subtitle")}
              </p>
            </div>
            <Button
              variant="secondary"
              size={screens.sm ? "medium" : "small"}
              icon={<ArrowRight size={16} />}
              className="client-dashboard-featured-button"
              onClick={() =>
                confirm({
                  title: t("common.confirm", "Confirm"),
                  content: t("client.dashboard.featured.confirm_view", "Go to all products?"),
                  onConfirm: () => navigate("/client/products"),
                })
              }
            >
              {t("client.dashboard.featured.view_all")}
            </Button>
          </div>

          {loading ? (
            <div className="client-dashboard-loading">
              <Spinner size={36} label={t("client.shared.loading_devices")} />
            </div>
          ) : featuredDevices.length === 0 ? (
            <Card className="client-dashboard-empty-card">
              <div className="client-dashboard-empty-icon">
                <Clock size={48} />
              </div>
              <h3 className="client-dashboard-empty-title">{t("client.shared.coming_soon")}</h3>
              <p className="client-dashboard-empty-text">
                {t("client.shared.coming_soon_description")}
              </p>
              <Button
                variant="primary"
                icon={<ArrowRight size={16} />}
                onClick={() => navigate("/client/products")}
              >
                {t("client.shared.browse_all_products")}
              </Button>
            </Card>
          ) : (
            <div className="client-dashboard-device-grid">
              {featuredDevices.map((device, index) => {
                const imgPath = device.raw_data?.image || device.image;
                const imgUrl = imgPath
                  ? imgPath.startsWith("http")
                    ? imgPath
                    : `${import.meta.env.VITE_FILE_BASE_URL}${imgPath}`
                  : "/images/customer-logo.png";

                return (
                  <div
                    key={device._id}
                    className="client-dashboard-device-wrap animate-enter"
                    style={{ animationDelay: `${600 + (index * 100)}ms` }}
                  >
                    <div className="client-dashboard-ribbon">
                      {t("client.dashboard.featured.ribbon")}
                    </div>
                    <Card className="client-dashboard-device-card">
                      <div
                        className="client-dashboard-device-cover"
                        style={{
                          height: screens.sm ? 200 : 160,
                          padding: screens.sm ? 24 : 16,
                        }}
                      >
                        <div className="client-dashboard-device-cover-overlay" />
                        <img
                          src={imgUrl}
                          alt={device.name}
                          className="client-dashboard-device-image"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (target.src !== window.location.origin + "/images/customer-logo.png") {
                              target.src = "/images/customer-logo.png";
                            }
                          }}
                        />
                      </div>
                      <div className="client-dashboard-device-body">
                        <div className="client-dashboard-device-header">
                          <h3 className="client-dashboard-device-title">
                            {device.name}
                          </h3>
                          {device.brand && (
                            <Tag tone="blue" className="client-dashboard-device-brand">
                              {device.brand}
                            </Tag>
                          )}
                        </div>

                        {device.specs && Object.keys(device.specs).length > 0 && (
                          <div className="client-dashboard-device-specs">
                            {Object.entries(device.specs)
                              .slice(0, 3)
                              .map(([k, v]) => (
                                <div key={k} className="client-dashboard-device-spec">
                                  <span className="client-dashboard-device-spec-key">{k}:</span>
                                  <span className="client-dashboard-device-spec-value">
                                    {String(v)}
                                  </span>
                                </div>
                              ))}
                          </div>
                        )}

                        <div className="client-dashboard-device-actions">
                          <Button
                            variant="primary"
                            icon={<CheckCircle size={16} />}
                            onClick={() => navigate(`/client/products/${device._id}`)}
                            className="client-dashboard-device-button"
                            size={screens.sm ? "medium" : "small"}
                          >
                            {t("client.shared.view_details")}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientDashboard;
