import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ArrowRight,
  Send,
  Terminal,
  Check,
  X,
  LoaderCircle,
} from "lucide-react";
import type { Dashboard, Plan } from "../../../packages/shared/index";
import { request, num, shortTime } from "../lib/api";
import { Timeline } from "../components/Timeline";
import { Label, Notice } from "../components/primitives";
import { Button } from "../components/ui/button";
type Reply = {
  available: boolean;
  message: string;
  tools: string[];
  mode: "demo" | "live";
  plans: Plan[];
  toolEvents: {
    name: string;
    status: string;
    durationMs: number;
    error?: string;
  }[];
  evidence: { stationId: string; measuredAt: string; source: string }[];
};
export function PlanRequest({
  d,
  onGround,
  contextual = false,
  onClose,
}: {
  d: Dashboard;
  onGround: (id: string) => void;
  contextual?: boolean;
  onClose?: () => void;
}) {
  const [message, setMessage] = useState(""),
    [sent, setSent] = useState("");
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => request<{ status: string; assistant: boolean }>("health"),
    staleTime: 60000,
  });
  const response = useMutation({
    mutationFn: (message: string) => request<Reply>("assistant", { message }),
  });
  return (
    <section
      className={`plan-request-workflow ${contextual ? "contextual" : ""}`}
    >
      <div className="plan-request-heading">
        <span>
          <Terminal size={16} />
          PLAN REQUEST
        </span>
        {onClose && (
          <button onClick={onClose} aria-label="Close request">
            <X size={18} />
          </button>
        )}
      </div>
      {!contextual && (
        <div className="workspace-heading">
          <div>
            <Label>LESS FORM FILLING. SAME EVIDENCE.</Label>
            <h1>Tell us about your next session.</h1>
            <p>
              Describe your activity and schedule to find a suitable window.
            </p>
          </div>
        </div>
      )}
      <div className="plan-request-context">
        <span className={health.data?.assistant ? "good-dot" : "neutral-dot"} />
        {health.isPending
          ? "Checking connection…"
          : health.data?.assistant
            ? "Planning service configured · access checked on request"
            : "Built-in planner ready"}
        <span>
          {d.mode === "demo"
            ? "Synthetic demo workspace"
            : "Environmental evidence"}
        </span>
      </div>
      {!sent && (
        <div className="plan-request-start">
          <h2>
            {contextual
              ? "What’s the plan?"
              : "Find a window that fits your team."}
          </h2>
          <p>
            Include an activity, date, duration and availability. Results are
            checked by the planning engine before a recommendation appears.
          </p>
          <button
            className="plan-request-suggestion"
            onClick={() =>
              setMessage(
                "Find a two-hour cricket practice window near NSUT tomorrow between 9 AM and 5 PM, within 5 km.",
              )
            }
          >
            <span>
              Two-hour cricket practice tomorrow
              <br />
              <small>09:00–17:00 IST · within 5 km of NSUT</small>
            </span>
            <ArrowUpRight size={17} />
          </button>
        </div>
      )}
      {sent && (
        <div className="plan-request-request">
          <Label>YOUR REQUEST</Label>
          <p>{sent}</p>
        </div>
      )}
      {response.isPending && (
        <div className="plan-request-pending" role="status">
          <LoaderCircle size={16} />
          <div>
            <b>Request in progress</b>
            <p>
              Checking your request against the available observations and
              forecasts.
            </p>
          </div>
        </div>
      )}
      {response.data && (
        <div className="plan-request-response" role="status">
          <Label>
            {response.data.available ? "PLANNING RESPONSE" : "REQUEST DETAILS"}
          </Label>
          {!response.data.available && <h3>Check your request</h3>}
          <p>{response.data.message}</p>
          {response.data.toolEvents?.length > 0 && (
            <div className="tool-events">
              {response.data.toolEvents.map((e, i) => (
                <div key={i}>
                  {e.status === "completed" ? (
                    <Check size={13} />
                  ) : (
                    <X size={13} />
                  )}
                  <span>
                    {(
                      {
                        findGrounds: "Finding nearby grounds",
                        getAirQuality: "Checking station observations",
                        getReliability: "Evaluating observation freshness",
                        compareGrounds: "Comparing available grounds",
                        recommendWindow: "Calculating eligible windows",
                        getForecast: "Retrieving model forecasts",
                        compareExposure: "Comparing exposure proxies",
                      } as Record<string, string>
                    )[e.name] ?? e.name}
                  </span>
                  <small>
                    {e.status} · {e.durationMs} ms
                  </small>
                </div>
              ))}
            </div>
          )}
          {response.data.plans?.map((plan, i) => (
            <div className="plan-request-plan" key={i}>
              <Label>ACTIVITY PLAN</Label>
              {plan.windows.length ? (
                plan.windows.map((w, j) => (
                  <div key={j}>
                    <button onClick={() => onGround(w.groundId)}>
                      <span>
                        <b>{w.groundName}</b>
                        <small>
                          {shortTime(w.start)}–{shortTime(w.end)} IST ·{" "}
                          {num(w.mean)} µg/m³ · {w.quality}/100 evidence
                        </small>
                      </span>
                      <ArrowUpRight size={16} />
                    </button>
                    {j === 0 && !contextual && (
                      <Timeline
                        g={d.results.find((g) => g.groundId === w.groundId)!}
                        date={new Intl.DateTimeFormat("en-CA", {
                          timeZone: "Asia/Kolkata",
                        }).format(new Date(w.start))}
                        now={d.now}
                        window={w}
                        compact
                      />
                    )}
                  </div>
                ))
              ) : (
                <>
                  <p>{plan.message}</p>
                  {[...new Set(plan.excluded.map((e) => e.reason))].map(
                    (reason) => (
                      <p key={reason}>{reason}</p>
                    ),
                  )}
                </>
              )}
              <small>{plan.policy}</small>
            </div>
          ))}
          {!!response.data.evidence?.length && (
            <details className="plan-request-evidence">
              <summary>
                Evidence references · {response.data.evidence.length}
              </summary>
              {response.data.evidence.map((e) => (
                <p key={e.stationId + e.measuredAt}>
                  {e.stationId} · {e.source} · {shortTime(e.measuredAt)} IST
                </p>
              ))}
            </details>
          )}
        </div>
      )}
      {response.isError && (
        <div className="error-state" role="alert">
          {response.error.message}. Use the activity planner to continue.
        </div>
      )}
      <form
        className="plan-request-input"
        onSubmit={(e) => {
          e.preventDefault();
          setSent(message);
          response.mutate(message);
        }}
      >
        <label
          className="sr-only"
          htmlFor={contextual ? "context-prompt" : "plan-request-prompt"}
        >
          Describe your session
        </label>
        <textarea
          id={contextual ? "context-prompt" : "plan-request-prompt"}
          autoFocus={contextual}
          placeholder="Plan a session for your team…"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={2000}
          rows={contextual ? 3 : 2}
        />
        <Button
          disabled={!message.trim() || response.isPending}
          aria-label="Send message"
        >
          <Send size={16} />
        </Button>
      </form>
      <Notice>
        The built-in planner supports today, tomorrow or a YYYY-MM-DD date,
        whole-hour availability and durations in 30-minute steps. Travel
        defaults to 5 km from NSUT. Recommendations follow the same evidence
        checks as the planning form.
      </Notice>
      {!health.data?.assistant && (
        <Button
          variant="outline"
          onClick={() => onClose?.()}
          asChild={!onClose}
        >
          {onClose ? (
            "Back to the map"
          ) : (
            <a
              href="#planner"
              onClick={(e) => {
                e.preventDefault();
                window.dispatchEvent(
                  new CustomEvent("aerowindow:navigate", {
                    detail: "Activity planner",
                  }),
                );
              }}
            >
              Use the activity planner
              <ArrowRight size={14} />
            </a>
          )}
        </Button>
      )}
    </section>
  );
}
