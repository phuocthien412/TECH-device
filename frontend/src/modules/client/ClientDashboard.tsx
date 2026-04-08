import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  ArrowRight,
  Laptop,
  LayoutGrid,
  Users,
  Layers,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../store/useAppStore";
import { usePermissions } from "../../hooks/usePermissions";
import "../../styles/client/dashboard/client-dashboard.css";
import "../../styles/client/dashboard/client-dashboard-animations.css";
import type { ApiResponse, BrandOption, CategoryOption } from "../../types/client";
import Card from "../../components/ui/Card";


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
  const [searchQuery, setSearchQuery] = useState("");
  const user = useAppStore(state => state.user);
  const { hasPermission } = usePermissions(user?.role || null);

  const clientStats = useAppStore(state => state.clientStats);
  const setClientStats = useAppStore(state => state.setClientStats);

  useEffect(() => {
    if (!clientStats.isLoaded) {
      fetchStats();
    }
  }, [clientStats.isLoaded]);

  const fetchStats = async () => {
    if (clientStats.isLoaded) return;
    try {
      const [srlCountRes, cmpCountRes, categoriesRes, brandsRes] = await Promise.allSettled([
        axiosClient.get<ApiResponse<{ count: number }>>("/srl/devices/count"),
        axiosClient.get<ApiResponse<{ count: number }>>("/cmp/devices/count"),
        axiosClient.get<ApiResponse<CategoryOption[]>>("/categories?limit=10000"),
        axiosClient.get<ApiResponse<BrandOption[]>>("/brands?limit=10000"),
      ]);

      const srlData = srlCountRes.status === "fulfilled" 
        ? (srlCountRes.value as unknown as ApiResponse<{ count: number }>).data 
        : null;

      const cmpData = cmpCountRes.status === "fulfilled" 
        ? (cmpCountRes.value as unknown as ApiResponse<{ count: number }>).data 
        : null;

      const categoriesData = categoriesRes.status === "fulfilled" 
        ? (categoriesRes.value as unknown as ApiResponse<CategoryOption[]>).data 
        : [];

      const brandsData = brandsRes.status === "fulfilled" 
        ? (brandsRes.value as unknown as ApiResponse<BrandOption[]>).data 
        : [];

      if (srlCountRes.status === 'rejected') console.error("Failed to fetch SRL stats:", srlCountRes.reason);
      if (cmpCountRes.status === 'rejected') console.error("Failed to fetch CMP stats:", cmpCountRes.reason);

      setClientStats({
        srlCount: srlData?.count || 0,
        cmpCount: cmpData?.count || 0,
        categories: categoriesData?.length || 0,
        brands: brandsData?.length || 0,
        isLoaded: true
      });
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  };

  const screens = useBreakpoints();

  const handleSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/client/search?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate("/client/search");
    }
  };



  const statCards = useMemo(
    () => {
      const cards = [
        {
          key: "srl_devices",
          title: t("client.dashboard.stats.srl_devices"),
          value: clientStats.srlCount,
          icon: <Laptop size={22} />,
          color: "#2563eb",
          accent: "#22c55e",
          max: 120,
          shadow: "rgba(37, 99, 235, 0.18)",
          permission: "client.products.view",
          path: "/client/products"
        },
        {
          key: "cmp_devices",
          title: t("client.dashboard.stats.cmp_devices"),
          value: clientStats.cmpCount,
          icon: <Layers size={22} />,
          color: "#6366f1",
          accent: "#a855f7",
          max: 120,
          shadow: "rgba(99, 102, 241, 0.18)",
          permission: "client.comparison.view",
          path: "/client/comparison"
        },
        {
          key: "categories",
          title: t("client.dashboard.stats.categories"),
          value: clientStats.categories,
          icon: <LayoutGrid size={22} />,
          color: "#0ea5e9",
          accent: "#14b8a6",
          max: 40,
          shadow: "rgba(14, 165, 233, 0.18)",
          path: "/client/search"
        },
        {
          key: "brands",
          title: t("client.dashboard.stats.brands"),
          value: clientStats.brands,
          icon: <Users size={22} />,
          color: "#f59e0b",
          accent: "#f97316",
          max: 80,
          shadow: "rgba(245, 158, 11, 0.18)",
          path: "/client/search"
        },
      ];

      return cards.filter(card => !card.permission || hasPermission(card.permission as any));
    },
    [clientStats, t, hasPermission]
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

          <form
            className="client-dashboard-search-wrap animate-enter delay-200"
            onSubmit={handleSearch}
          >
            <div className="client-dashboard-search-bar">
              <Search className="client-dashboard-search-icon" size={24} />
              <input
                type="text"
                className="client-dashboard-search-input"
                placeholder={t("client.search.keyword_placeholder", "What device are you looking for?")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="client-dashboard-search-submit">
                {screens.sm ? t("client.search.title", "Search") : <ArrowRight size={20} />}
              </button>
            </div>
            <div className="client-dashboard-search-hints">
              <span>{t("client.dashboard.hero.search_hints", "Hints")}:</span>
              <button type="button" onClick={() => navigate("/client/search?q=HPE Aruba")}>HPE Aruba</button>
              <button type="button" onClick={() => navigate("/client/search?q=Switch")}>Switch</button>
              <button type="button" onClick={() => navigate("/client/search?q=AP")}>AP</button>
              <button type="button" onClick={() => navigate("/client/search?q=Mobility Conductor")}>Mobility Conductor</button>
            </div>
          </form>
        </div>
      </div>

      <div className="client-dashboard-container">
        <div className="client-dashboard-stats-grid">
          {statCards.map((card, index) => (
            <Card
              key={card.key}
              className={`client-dashboard-stat-card animate-enter ${card.path ? 'is-clickable' : ''}`}
              style={{ animationDelay: `${300 + (index * 100)}ms` }}
              onClick={card.path ? () => navigate(card.path) : undefined}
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




      </div>
    </div>
  );
};

export default ClientDashboard;
