import React, { useState, useEffect, useCallback, useRef } from "react";
import { Search, X, Monitor, Calendar, Hash } from "lucide-react";
import axios, { type AxiosResponse } from "axios";
import "../../styles/client/public/public-lookup.css";
import HighlightText from "../../components/common/HighlightText";

const API_BASE = import.meta.env.VITE_FILE_BASE_URL + "/api/v1";

interface LookupResult {
  serial_number: string;
  name: string;
  start_date: string;
  end_date?: string;
}

type LookupStatus = {
  label: string;
  tone: "green" | "red";
};

const parseDateSafe = (value?: string): Date | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const iso = new Date(trimmed);
  if (!Number.isNaN(iso.getTime())) {
    return new Date(iso.getFullYear(), iso.getMonth(), iso.getDate());
  }

  const parts = trimmed.split(/[/-]/).map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;

  const [a, b, c] = parts;
  const day = a > 12 ? a : b;
  const month = a > 12 ? b : a;
  const year = c;

  const parsed = new Date(year, month - 1, day);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const getLookupStatus = (
  startDate?: string,
  endDate?: string,
): LookupStatus => {
  const start = parseDateSafe(startDate);
  const end = parseDateSafe(endDate);
  const today = new Date();
  const todayDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  // Keep status simple like SRL: only valid/expired.
  if (start && todayDate < start) {
    return { label: "Còn hạn", tone: "green" };
  }

  if (end && end.getTime() < todayDate.getTime()) {
    return { label: "Hết hạn", tone: "red" };
  }

  return { label: "Còn hạn", tone: "green" };
};

const PublicLookupPage: React.FC = () => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LookupResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [tableKey, setTableKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [retryAfter, setRetryAfter] = useState(0); // countdown seconds
  const [sessionReady, setSessionReady] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const ensureLookupSession = useCallback(async () => {
    await axios.get(`${API_BASE}/srl/public/lookup/session`, {
      withCredentials: true,
    });
    setSessionReady(true);
  }, []);

  useEffect(() => {
    void ensureLookupSession().catch((err) => {
      console.error('Failed to create lookup session', err);
      setError('Không thể khởi tạo phiên tra cứu. Vui lòng tải lại trang.');
    });
  }, [ensureLookupSession]);

  // Countdown timer khi bị rate-limit hoặc banned
  const startCountdown = (seconds: number) => {
    setRetryAfter(seconds);
    if (countdownRef.current) clearInterval(countdownRef.current);
    countdownRef.current = setInterval(() => {
      setRetryAfter((prev) => {
        if (prev <= 1) {
          clearInterval(countdownRef.current!);
          setError(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(
    () => () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    },
    [],
  );

  const fetchResults = useCallback(async (q: string, retrying = false) => {
    if (!q.trim() || q.trim().length < 2) return; // min 2 chars
    if (!sessionReady) return;
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get<AxiosResponse<{ data: LookupResult[] }>>(
        `${API_BASE}/srl/public/lookup`,
        {
          params: { q: q.trim() },
          withCredentials: true,
        },
      );
      setResults(res.data?.data ?? []);
      setHasSearched(true);
      setTableKey((k) => k + 1);
    } catch (err: unknown) {
      setResults([]);
      setHasSearched(true);
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        if (status === 429) {
          const ra = parseInt(
            err.response?.headers?.["retry-after"] ?? "30",
            10,
          );
          setError(`⚠️ Quá nhiều yêu cầu. Vui lòng chờ`);
          startCountdown(ra);
        } else if (status === 403) {
          const detail = err.response?.data?.detail || "";
          if (detail.includes("Banned")) {
            setError(`🚫 ${detail}`);
            const ra = parseInt(
              err.response?.headers?.["retry-after"] ?? "1800",
              10,
            );
            startCountdown(ra);
          } else if (!retrying && detail.toLowerCase().includes("session")) {
            await ensureLookupSession();
            return fetchResults(q, true);
          } else {
            setError("❌ Truy cập bị từ chối.");
          }
        } else if (status === 400) {
          setError(err.response?.data?.detail ?? "Từ khóa không hợp lệ.");
        } else {
          setError("Lỗi kết nối. Vui lòng thử lại.");
        }
      }
    } finally {
      setLoading(false);
    }
  }, [ensureLookupSession, sessionReady]);

  // Debounce search khi gõ
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim() || query.trim().length < 2) {
      setResults([]);
      setHasSearched(false);
      setLoading(false);
      setError(null);
      return;
    }
    if (!sessionReady) return;
    debounceRef.current = setTimeout(() => {
      fetchResults(query);
    }, 400); // 400ms debounce
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, fetchResults, sessionReady]);

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setHasSearched(false);
    setError(null);
    if (countdownRef.current) clearInterval(countdownRef.current);
    setRetryAfter(0);
    inputRef.current?.focus();
  };

  // Nội dung vùng kết quả
  const renderBody = () => {
    if (!query.trim() && !hasSearched) {
      return (
        <div className="lookup-empty">
          <div className="lookup-empty-icon">
            <Search size={24} />
          </div>
          <div className="lookup-empty-title">
            Nhập từ khóa để bắt đầu tìm kiếm
          </div>
          <div className="lookup-empty-desc">
            Tìm theo serial number hoặc tên thiết bị
          </div>
        </div>
      );
    }
    if (loading) {
      return (
        <div className="lookup-loading">
          <div className="lookup-spinner" />
          <span>Đang tìm kiếm...</span>
        </div>
      );
    }
    if (hasSearched && results.length === 0) {
      return (
        <div className="lookup-empty">
          <div className="lookup-empty-icon">
            <Monitor size={24} />
          </div>
          <div className="lookup-empty-title">Không tìm thấy kết quả</div>
          <div className="lookup-empty-desc">
            Thử từ khóa khác hoặc kiểm tra lại serial number.
          </div>
        </div>
      );
    }
    return (
      <table className="lookup-table" aria-label="Danh sách thiết bị tra cứu">
        <thead>
          <tr>
            <th>
              <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <Hash size={11} /> Serial Number
              </span>
            </th>
            <th>
              <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <Monitor size={11} /> Tên thiết bị
              </span>
            </th>
            <th>
              <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <Calendar size={11} /> Ngày bàn giao
              </span>
            </th>
            <th>
              <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <Calendar size={11} /> Ngày hết hạn
              </span>
            </th>
            <th>
              <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <Monitor size={11} /> Trạng thái
              </span>
            </th>
          </tr>
        </thead>
        <tbody key={tableKey}>
          {results.map((item, idx) => (
            <tr key={`${item.serial_number}-${idx}`}>
              <td>
                {item.serial_number ? (
                  <span
                    className="lookup-serial-chip"
                    title={item.serial_number}
                  >
                    <HighlightText text={item.serial_number} query={query} />
                  </span>
                ) : (
                  <span className="lookup-serial-empty">—</span>
                )}
              </td>
              <td>
                <span className="lookup-device-name" title={item.name}>
                  {item.name ? (
                    <HighlightText text={item.name} query={query} />
                  ) : (
                    <span style={{ color: "#cbd5e1", fontStyle: "italic" }}>
                      —
                    </span>
                  )}
                </span>
              </td>
              <td>
                {item.start_date ? (
                  <span className="lookup-date-chip">
                    <Calendar size={11} />
                    {item.start_date}
                  </span>
                ) : (
                  <span className="lookup-date-empty">—</span>
                )}
              </td>
              <td>
                {item.end_date ? (
                  <span className="lookup-date-chip">
                    <Calendar size={11} />
                    {item.end_date}
                  </span>
                ) : (
                  <span className="lookup-date-empty">—</span>
                )}
              </td>
              <td>
                {(() => {
                  const status = getLookupStatus(
                    item.start_date,
                    item.end_date,
                  );
                  return (
                    <span
                      className={`lookup-status-chip lookup-status-chip--${status.tone}`}
                    >
                      {status.label}
                    </span>
                  );
                })()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <div className="lookup-root">
      {/* ── Header ── */}
      <header className="lookup-header">
        <div className="lookup-badge">
          <span className="lookup-badge-dot" />
          Hệ thống tra cứu nội bộ
        </div>
        <h1 className="lookup-title">Tra cứu thiết bị</h1>
        <p className="lookup-subtitle">
          Tìm kiếm nhanh theo serial number hoặc tên thiết bị.
          <br />
          Không cần đăng nhập — chỉ xem, không thao tác.
        </p>
      </header>

      {/* ── Search ── */}
      <div className="lookup-search-wrap">
        <div
          className={`lookup-search-box${retryAfter > 0 ? " lookup-search-box--blocked" : ""}`}
        >
          <Search size={18} className="lookup-search-icon" />

          {/* Honeypot field for bots - hidden from real users */}
          <input
            type="text"
            name="email"
            style={{ display: "none" }}
            tabIndex={-1}
            autoComplete="off"
          />

          <input
            ref={inputRef}
            id="lookup-search-input"
            className="lookup-search-input"
            type="text"
            autoComplete="off"
            autoFocus
            placeholder="Nhập serial number hoặc tên thiết bị (tối thiểu 2 ký tự)..."
            value={query}
            disabled={retryAfter > 0}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") handleClear();
            }}
          />
          {query && retryAfter === 0 && (
            <button
              type="button"
              className="lookup-search-clear"
              onClick={handleClear}
              title="Xóa"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Error / rate-limit banner */}
        {error && (
          <div className="lookup-error-banner">
            {error}
            {retryAfter > 0 && (
              <>
                {" "}
                — <strong>{retryAfter}s</strong>
              </>
            )}
          </div>
        )}
      </div>

      {/* ── Stats bar — chỉ khi đang search ── */}
      {hasSearched && !loading && query.trim() && (
        <div className="lookup-stats">
          <span className="lookup-stats-count">
            <Hash size={13} />
            <strong>{results.length}</strong>&nbsp;kết quả cho &ldquo;
            <em>{query.trim()}</em>&rdquo;
          </span>
          <button
            type="button"
            className="lookup-stats-clear-btn"
            onClick={handleClear}
          >
            Xóa
          </button>
        </div>
      )}

      {/* ── Table / Empty / Loading ── */}
      <div className="lookup-table-wrap">{renderBody()}</div>

      {/* ── Footer ── */}
      <footer className="lookup-footer">
        <span>TECH Device System</span>
        <span className="lookup-footer-sep" />
        <span>Chỉ xem · Không thao tác · Nội bộ</span>
      </footer>
    </div>
  );
};

export default PublicLookupPage;
