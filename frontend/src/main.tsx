import React, { lazy, Suspense, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import {
  Compass,
  Map,
  GitCompareArrows,
  CalendarDays,
  Terminal,
  ShieldCheck,
  ArrowUpRight,
  ChevronDown,
  Command,
  RefreshCw,
  Menu,
  X,
  Search,
  ArrowRight,
  MapPin,
} from "lucide-react";
import type { Dashboard } from "../../packages/shared/index";
import { AuthBoundary } from "./auth";
import { request, time } from "./lib/api";
import { BrandMark, Label } from "./components/primitives";
import { Button } from "./components/ui/button";
import { Overview } from "./views/Overview";
import "./styles.css";
const Comparison = lazy(() =>
  import("./views/Comparison").then((m) => ({ default: m.Comparison })),
);
const Planner = lazy(() =>
  import("./views/Planner").then((m) => ({ default: m.Planner })),
);
const PlanRequest = lazy(() =>
  import("./views/PlanRequest").then((m) => ({ default: m.PlanRequest })),
);
const Transparency = lazy(() =>
  import("./views/Transparency").then((m) => ({ default: m.Transparency })),
);
const client = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30000 },
  },
});
const snapshot = import.meta.env.VITE_PUBLIC_SNAPSHOT === "1";
const navigation = [
  { name: "Overview", label: "Overview", icon: Compass },
  { name: "Air quality map", label: "Explore", icon: Map },
  { name: "Compare grounds", label: "Compare", icon: GitCompareArrows },
  { name: "Activity planner", label: "Planner", icon: CalendarDays },
  { name: "Plan request", label: "Request", icon: Terminal },
];
function App() {
  const [page, setPage] = useState("Overview"),
    [menu, setMenu] = useState(false),
    [selected, setSelected] = useState("nsut"),
    [compare, setCompare] = useState(["nsut", "dda", "park"]),
    [command, setCommand] = useState(false),
    [requestOpen, setRequestOpen] = useState(false),
    [onboarding, setOnboarding] = useState(
      () => sessionStorage.getItem("aerowindow-welcome") !== "dismissed",
    );
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => request<Dashboard>("dashboard"),
    refetchInterval: snapshot ? 60000 : false,
  });
  const d = query.data,
    g = d?.results.find((g) => g.groundId === selected) ?? d?.results[0];
  const navigate = (p: string) => {
    setPage(p);
    setMenu(false);
    setCommand(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const openGround = (id: string) => {
    setSelected(id);
    setRequestOpen(false);
    navigate("Overview");
  };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommand((v) => !v);
      }
      if (e.key === "Escape") {
        setMenu(false);
        setRequestOpen(false);
      }
    };
    const route = (e: Event) => {
      setPage((e as CustomEvent<string>).detail);
      setRequestOpen(false);
    };
    window.addEventListener("keydown", handler);
    window.addEventListener("aerowindow:navigate", route);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("aerowindow:navigate", route);
    };
  }, []);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside
        className={`navigation-rail ${menu ? "open" : ""}`}
        inert={requestOpen ? true : undefined}
      >
        <button
          className="rail-brand"
          onClick={() => navigate("Overview")}
          aria-label="AeroWindow overview"
        >
          <BrandMark />
        </button>
        <nav aria-label="Main navigation">
          {navigation.map((n) => (
            <button
              className={page === n.name ? "active" : ""}
              key={n.name}
              aria-label={n.name}
              aria-current={page === n.name ? "page" : undefined}
              onClick={() => navigate(n.name)}
            >
              <n.icon size={20} strokeWidth={1.6} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="rail-bottom">
          <button
            aria-label="System transparency"
            className={page === "System transparency" ? "active" : ""}
            onClick={() => navigate("System transparency")}
          >
            <ShieldCheck size={20} strokeWidth={1.6} />
            <span>Methods</span>
          </button>
          <div className="rail-profile" title="Aditya · campus workspace">
            A
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="navigation-scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="main-shell" inert={requestOpen ? true : undefined}>
        <header className="topbar">
          <div className="topbar-brand">
            <button
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMenu(!menu)}
            >
              <Menu size={20} />
            </button>
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                navigate("Overview");
              }}
            >
              <b>AeroWindow</b>
            </a>
            <span className="brand-separator" />
            <button className="campus-switch" onClick={() => setCommand(true)}>
              NSUT, New Delhi
              <ChevronDown size={12} />
            </button>
          </div>
          <div className="topbar-actions">
            <span className={`data-mode ${d?.mode === "live" ? "live" : ""}`}>
              <i />
              {snapshot
                ? "SNAPSHOT"
                : d?.mode === "live"
                  ? "LIVE DATA"
                  : "DEMO WORKSPACE"}
            </span>
            <button
              className="command-button"
              aria-label="Open command menu"
              onClick={() => setCommand(true)}
            >
              <Search size={14} />
              <span>Go to…</span>
              <kbd>
                <Command size={10} />K
              </kbd>
            </button>
            <button
              className={`refresh-button ${query.isFetching ? "loading" : ""}`}
              aria-label="Refresh environmental data"
              onClick={() => query.refetch()}
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </header>
        {snapshot && d && (
          <div
            role="status"
            style={{
              padding: "10px 5%",
              background: "#fff6d8",
              color: "#503e13",
              fontSize: "14px",
              lineHeight: 1.5,
            }}
          >
            <strong>
              Public preview ·{" "}
              {new Date(d.updatedAt).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              IST
            </strong>{" "}
            · OpenAQ and Open-Meteo snapshot. No automatic updates or account
            features. Venue locations are illustrative.{" "}
            {Date.now() - Date.parse(d.updatedAt) > 3600000 && (
              <strong>Data is stale.</strong>
            )}
          </div>
        )}
        <main
          id="main"
          className={`page-content ${page === "Overview" || page === "Air quality map" ? "map-page-content" : ""}`}
        >
          {query.isLoading ? (
            <Loading />
          ) : query.isError ? (
            <div className="error-state">
              <Label>DATA CONNECTION</Label>
              <h1>We couldn’t load the evidence.</h1>
              <p>{query.error.message}</p>
              <Button onClick={() => query.refetch()}>
                Try again
                <RefreshCw size={15} />
              </Button>
            </div>
          ) : d && g ? (
            <>
              <Suspense fallback={<Loading />}>
                {page === "Overview" ? (
                  <Overview
                    key="overview"
                    d={d}
                    g={g}
                    onSelect={setSelected}
                    onNavigate={navigate}
                  />
                ) : page === "Air quality map" ? (
                  <Overview
                    d={d}
                    g={g}
                    onSelect={setSelected}
                    onNavigate={navigate}
                    expanded
                  />
                ) : page === "Compare grounds" ? (
                  <Comparison
                    d={d}
                    selected={compare}
                    setSelected={setCompare}
                    onGround={openGround}
                  />
                ) : page === "Activity planner" ? (
                  <Planner d={d} selected={compare} onGround={openGround} />
                ) : page === "Plan request" ? (
                  <PlanRequest d={d} onGround={openGround} />
                ) : (
                  <Transparency d={d} />
                )}
              </Suspense>
              {onboarding && page === "Overview" && (
                <div className="first-visit">
                  <span className="first-visit-label">START HERE</span>
                  <button onClick={() => setPage("Air quality map")}>
                    <span>01</span>Select a ground
                  </button>
                  <ArrowRight size={12} />
                  <button onClick={() => setPage("Compare grounds")}>
                    <span>02</span>Compare the evidence
                  </button>
                  <ArrowRight size={12} />
                  <button onClick={() => setPage("Activity planner")}>
                    <span>03</span>Find your window
                  </button>
                  <button
                    aria-label="Dismiss getting started"
                    className="dismiss-onboarding"
                    onClick={() => {
                      setOnboarding(false);
                      sessionStorage.setItem("aerowindow-welcome", "dismissed");
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              )}
              <div className="workspace-provenance">
                <span>
                  {d.mode === "demo"
                    ? "Synthetic observations. Actual planning logic."
                    : "Live observations and regional model forecasts."}{" "}
                  <button onClick={() => navigate("System transparency")}>
                    Explore the methodology
                    <ArrowUpRight size={11} />
                  </button>
                </span>
                <span>Better air. Better timing.</span>
              </div>
              {d.mode === "live" && d.warnings.length > 0 && (
                <details className="source-notices">
                  <summary>
                    {d.warnings.length} data notices · latest ingestion{" "}
                    {time(d.updatedAt)}
                  </summary>
                  {d.warnings.map((w, i) => (
                    <p key={i}>{w}</p>
                  ))}
                </details>
              )}
            </>
          ) : null}
        </main>
        <div className="mobile-bottom-nav">
          {navigation.slice(0, 4).map((n) => (
            <button
              key={n.name}
              className={page === n.name ? "active" : ""}
              aria-label={`Mobile ${n.name}`}
              onClick={() => navigate(n.name)}
            >
              <n.icon size={19} />
              <span>{n.label}</span>
            </button>
          ))}
        </div>
        {d && page !== "Plan request" && (
          <button
            className="context-request-launcher"
            onClick={() => setRequestOpen(!requestOpen)}
            aria-label="Open plan request"
          >
            <Terminal size={16} />
            <span>Describe a session</span>
            <kbd>↗</kbd>
          </button>
        )}
      </div>
      {requestOpen && d && (
        <div
          className="plan-request-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Plan request"
        >
          <button
            className="plan-request-scrim"
            aria-label="Close request panel"
            onClick={() => setRequestOpen(false)}
          />
          <aside>
            <Suspense fallback={<Loading />}>
              <PlanRequest
                d={d}
                onGround={openGround}
                contextual
                onClose={() => setRequestOpen(false)}
              />
            </Suspense>
          </aside>
        </div>
      )}
      {command && (
        <CommandMenu
          d={d}
          onClose={() => setCommand(false)}
          navigate={navigate}
          onGround={openGround}
        />
      )}
    </div>
  );
}
function Loading() {
  return (
    <div
      className="loading-workspace"
      aria-label="Loading environmental evidence"
    >
      <div />
      <div className="loading-map">
        <span />
        <span />
      </div>
      <div />
    </div>
  );
}
function CommandMenu({
  d,
  onClose,
  navigate,
  onGround,
}: {
  d?: Dashboard;
  onClose: () => void;
  navigate: (p: string) => void;
  onGround: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [search, setSearch] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className="command-menu"
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="command-search">
        <Search size={18} />
        <input
          autoFocus
          aria-label="Search pages or grounds"
          placeholder="Find a ground or jump to a page…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button aria-label="Close command menu" onClick={onClose}>
          <X size={17} />
        </button>
      </div>
      <div className="command-results">
        <Label>WORKSPACE</Label>
        {navigation
          .filter((n) => n.name.toLowerCase().includes(search.toLowerCase()))
          .map((n) => (
            <button key={n.name} onClick={() => navigate(n.name)}>
              <n.icon size={16} />
              {n.name}
              <ArrowUpRight size={13} />
            </button>
          ))}
        <Label>GROUNDS</Label>
        {d?.grounds
          .filter((g) => g.name.toLowerCase().includes(search.toLowerCase()))
          .map((g) => (
            <button
              key={g.groundId}
              onClick={() => {
                onGround(g.groundId);
                onClose();
              }}
            >
              <MapPin size={16} />
              {g.name}
              <ArrowUpRight size={13} />
            </button>
          ))}
      </div>
    </dialog>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={client}>
        <AuthBoundary>
          <App />
        </AuthBoundary>
      </QueryClientProvider>
    </MotionConfig>
  </React.StrictMode>,
);
