import React, { useEffect, useMemo, useState } from "react";

const API = "https://cloudtwin-6xkq.onrender.com";

const COLORS = ["#20d9f4", "#a78bfa", "#35dfa7"];

export default function Analytics() {
  const [servers, setServers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");

  async function loadData() {
    try {
      const [serverResponse, logResponse] = await Promise.all([
        fetch(`${API}/servers`),
        fetch(`${API}/logs`)
      ]);

      if (!serverResponse.ok || !logResponse.ok) {
        throw new Error("Backend request failed");
      }

      const serverData = await serverResponse.json();
      const logData = await logResponse.json();

      setServers(serverData);
      setLogs(logData);
      setError("");

      const onlineServers = serverData.filter(
        s => s.status === "Online"
      );

      const cpu = onlineServers.length
        ? onlineServers.reduce(
            (sum, s) => sum + Number(s.cpu || 0), 0
          ) / onlineServers.length
        : 0;

      const ram = onlineServers.length
        ? onlineServers.reduce(
            (sum, s) => sum + Number(s.ram || 0), 0
          ) / onlineServers.length
        : 0;

      setHistory(previous => [
        ...previous.slice(-19),
        {
          time: new Date().toLocaleTimeString(),
          cpu: Math.round(cpu),
          ram: Math.round(ram)
        }
      ]);

    } catch (err) {
      setError(
        "Cannot connect to CloudTwin backend. Check that it is running."
      );
    }
  }

  useEffect(() => {
    loadData();

    const interval = setInterval(loadData, 5000);

    return () => clearInterval(interval);
  }, []);

  const online = servers.filter(
    s => s.status === "Online"
  ).length;

  const total = servers.length;

  const avgCPU = online
    ? Math.round(
        servers
          .filter(s => s.status === "Online")
          .reduce(
            (sum, s) => sum + Number(s.cpu || 0), 0
          ) / online
      )
    : 0;

  const avgRAM = online
    ? Math.round(
        servers
          .filter(s => s.status === "Online")
          .reduce(
            (sum, s) => sum + Number(s.ram || 0), 0
          ) / online
      )
    : 0;

  // Convert backend log records into readable messages.
  const getMessage = log =>
    typeof log === "string"
      ? log
      : log?.message || JSON.stringify(log);

  // Count actual server failure operations.
  const failures = logs.filter(log =>
    /^ALERT:\s*.+failed\.?$/i.test(
      getMessage(log).trim()
    )
  ).length;

  // Count actual recovery operations.
  // Confirmation messages are excluded to avoid double-counting.
  const recoveries = logs.filter(log =>
    /^RECOVERY:\s*.+is back online\.?$/i.test(
      getMessage(log).trim()
    )
  ).length;

  const overloaded = servers.filter(s =>
    s.status === "Online" &&
    (
      Number(s.cpu) >= 80 ||
      Number(s.ram) >= 85
    )
  );

  const costEstimate = servers.reduce((sum, s) => {
    if (s.status !== "Online") return sum;

    return sum +
      0.05 +
      Number(s.cpu || 0) * 0.001 +
      Number(s.ram || 0) * 0.0005;
  }, 0);

  const health = total
    ? Math.round((online / total) * 100)
    : 0;

  const trend = history.length > 1
    ? history[history.length - 1].cpu -
      history[history.length - 2].cpu
    : 0;

  const unusual = servers.filter(s =>
    Number(s.cpu) >= 90 ||
    Number(s.ram) >= 95
  );

  function exportCSV() {
    const rows = [
      ["Server", "CPU", "RAM", "Status"],
      ...servers.map(s => [
        s.name,
        s.cpu,
        s.ram,
        s.status
      ])
    ];

    const csv = rows.map(row =>
      row.map(value =>
        `"${String(value ?? "").replaceAll('"', '""')}"`
      ).join(",")
    ).join("\n");

    const file = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(file);
    const link = document.createElement("a");

    link.href = url;
    link.download = "CloudTwin-Analytics-Report.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  const chartPoints = useMemo(() => {
    if (!history.length) return [];

    return history.map((item, index) => ({
      ...item,
      x: history.length === 1
        ? 250
        : 30 + index * (440 / (history.length - 1)),
      cpuY: 175 - item.cpu * 1.4,
      ramY: 175 - item.ram * 1.4
    }));
  }, [history]);

  const cpuLine = chartPoints
    .map(p => `${p.x},${p.cpuY}`)
    .join(" ");

  const ramLine = chartPoints
    .map(p => `${p.x},${p.ramY}`)
    .join(" ");

  return (
    <main className="ct-analytics">
      <style>{`
        .ct-analytics {
          min-height: 100vh;
          padding: 30px;
          background: #080e1d;
          color: #f5f8ff !important;
          font-family: Arial, sans-serif;
          isolation: isolate;
        }

        .ct-analytics,
        .ct-analytics * {
          box-sizing: border-box;
        }

        .ct-analytics h1,
        .ct-analytics h2,
        .ct-analytics h3,
        .ct-analytics strong,
        .ct-analytics span,
        .ct-analytics label,
        .ct-analytics div {
          color: #f5f8ff;
        }

        .ct-analytics p,
        .ct-analytics small {
          color: #d5e2f3;
        }

        .ct-analytics .ct-card h2 {
          color: #ffffff !important;
          font-size: 34px;
          font-weight: 800;
          text-shadow: 0 2px 8px #0009;
        }

        .ct-analytics .ct-panel h2 {
          color: #52e7bb !important;
        }

        .ct-analytics .ct-top h1 {
          color: #ffffff !important;
        }

        .ct-analytics .ct-top p {
          color: #d5e2f3 !important;
        }

        .ct-analytics .ct-card small {
          color: #d5e2f3 !important;
          font-weight: 800;
        }

        .ct-analytics .ct-card p,
        .ct-analytics .ct-sub {
          color: #c8d7ec !important;
        }

        .ct-analytics .ct-live {
          color: #8fffd6 !important;
          background: #10392f;
          border: 1px solid #247b65;
          border-radius: 30px;
          padding: 11px 16px;
          font-weight: bold;
        }

        .ct-analytics .ct-button {
          color: #ffffff !important;
          border: 1px solid #27c9e9;
          background: #123d58;
          border-radius: 9px;
          padding: 11px 16px;
          cursor: pointer;
          font-weight: bold;
        }

        .ct-analytics .ct-button:hover {
          background: #176080;
        }

        .ct-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 25px;
        }

        .ct-top h1 {
          font-size: 30px;
          margin: 0 0 9px;
        }

        .ct-top p {
          margin: 0;
        }

        .ct-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(190px,1fr));
          gap: 17px;
          margin-bottom: 19px;
        }

        .ct-card,
        .ct-panel {
          background: linear-gradient(145deg,#172944,#101a30);
          border: 1px solid #2b4262;
          border-radius: 17px;
          padding: 22px;
          box-shadow: 0 8px 25px #0004;
          min-width: 0;
        }

        .ct-card small {
          font-weight: bold;
        }

        .ct-card h2 {
          margin: 12px 0 5px;
        }

        .ct-card p {
          font-size: 13px;
        }

        .ct-layout {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(300px,1fr));
          gap: 18px;
          margin-bottom: 19px;
        }

        .ct-panel h3 {
          margin: 0 0 8px;
          font-size: 19px;
          color: #ffffff !important;
        }

        .ct-sub {
          margin-bottom: 20px;
          font-size: 13px;
        }

        .ct-server {
          margin: 19px 0;
        }

        .ct-server-head {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 8px;
          font-size: 14px;
        }

        .ct-server-head strong {
          color: #ffffff !important;
          font-weight: 800;
        }

        .ct-server-head span {
          color: #e0ecff !important;
        }

        .ct-track {
          height: 11px;
          border-radius: 20px;
          background: #2b3d59;
          overflow: hidden;
        }

        .ct-fill {
          height: 100%;
          border-radius: 20px;
        }

        .ct-legend {
          display: flex;
          gap: 18px;
          flex-wrap: wrap;
          font-size: 13px;
          color: #e7f0ff !important;
          margin-top: 14px;
        }

        .ct-legend span {
          color: #e7f0ff !important;
          font-weight: bold;
        }

        .ct-dot {
          display: inline-block;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          margin-right: 7px;
        }

        .ct-alert {
          padding: 14px;
          border-radius: 11px;
          margin: 10px 0;
          background: #462b22;
          border: 1px solid #a95c38;
          color: #ffe1d0 !important;
          font-size: 14px;
        }

        .ct-good {
          padding: 14px;
          border-radius: 11px;
          margin: 10px 0;
          background: #123a31;
          border: 1px solid #26765e;
          color: #baffdf !important;
          font-size: 14px;
        }

        .ct-event {
          padding: 13px 0;
          border-bottom: 1px solid #2b3e5b;
          color: #f0f6ff !important;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .ct-event:last-child {
          border: 0;
        }

        .ct-chart {
          width: 100%;
          height: auto;
          display: block;
        }

        .ct-footer {
          text-align: center;
          color: #c1d0e5 !important;
          padding: 22px 5px;
          font-size: 13px;
        }

        @media(max-width:600px) {
          .ct-analytics {
            padding: 15px;
          }

          .ct-top h1 {
            font-size: 24px;
          }

          .ct-card,
          .ct-panel {
            padding: 16px;
          }
        }
      `}</style>

      <header className="ct-top">
        <div>
          <h1>CloudTwin Intelligence</h1>
          <p>Infrastructure analytics and performance centre</p>
        </div>

        <div className="ct-live">● SIMULATION LIVE</div>

        <button className="ct-button" onClick={exportCSV}>
          Export CSV Report ↓
        </button>
      </header>

      {error && <div className="ct-alert">{error}</div>}

      <section className="ct-grid">
        <div className="ct-card">
          <small>TOTAL VIRTUAL SERVERS</small>
          <h2>{total}</h2>
          <p>Infrastructure nodes</p>
        </div>

        <div className="ct-card">
          <small>AVERAGE CPU</small>
          <h2>{avgCPU}%</h2>
          <p>Simulated processor usage</p>
        </div>

        <div className="ct-card">
          <small>AVERAGE RAM</small>
          <h2>{avgRAM}%</h2>
          <p>Simulated memory usage</p>
        </div>

        <div className="ct-card">
          <small>SERVER AVAILABILITY</small>
          <h2>{health}%</h2>
          <p>{online} of {total} servers online</p>
        </div>
      </section>

      <section className="ct-layout">
        <div className="ct-panel">
          <h3>Resource Distribution</h3>
          <p className="ct-sub">
            Current CPU and RAM by virtual server
          </p>

          {servers.map((s, i) => (
            <div className="ct-server" key={s.id}>
              <div className="ct-server-head">
                <strong>{s.name}</strong>
                <span>{s.status}</span>
              </div>

              <div className="ct-server-head">
                <span>CPU usage</span>
                <strong>{s.cpu}%</strong>
              </div>

              <div className="ct-track">
                <div
                  className="ct-fill"
                  style={{
                    width: `${Math.min(Number(s.cpu) || 0, 100)}%`,
                    background: COLORS[i % 3]
                  }}
                />
              </div>

              <div className="ct-server-head" style={{marginTop:10}}>
                <span>RAM usage</span>
                <strong>{s.ram}%</strong>
              </div>

              <div className="ct-track">
                <div
                  className="ct-fill"
                  style={{
                    width: `${Math.min(Number(s.ram) || 0, 100)}%`,
                    background: "#a78bfa"
                  }}
                />
              </div>
            </div>
          ))}

          <div className="ct-legend">
            <span>
              <i className="ct-dot" style={{background:"#20d9f4"}}/>
              CPU
            </span>
            <span>
              <i className="ct-dot" style={{background:"#a78bfa"}}/>
              RAM
            </span>
          </div>
        </div>

        <div className="ct-panel">
          <h3>Infrastructure Health</h3>
          <p className="ct-sub">
            Availability of simulated servers
          </p>

          <h2 style={{fontSize:48,color:"#52e7bb"}}>
            {health}%
          </h2>

          <div className="ct-track" style={{height:16}}>
            <div
              className="ct-fill"
              style={{
                width:`${health}%`,
                background:"linear-gradient(90deg,#20d9f4,#35dfa7)"
              }}
            />
          </div>

          <p className="ct-sub" style={{marginTop:15}}>
            {online} online · {total-online} offline
          </p>

          <p className="ct-sub">
            This is a simulated availability score, not a real cloud-provider SLA.
          </p>
        </div>
      </section>

      <section className="ct-layout">
        <div className="ct-panel">
          <h3>Performance Trend</h3>
          <p className="ct-sub">
            CPU and RAM averages captured during this browser session
          </p>

          {history.length > 0 ? (
            <>
              <svg
                className="ct-chart"
                viewBox="0 0 500 205"
                role="img"
                aria-label="Session CPU and RAM trend chart"
              >
                {[35,75,115,155,175].map(y => (
                  <line
                    key={y}
                    x1="25"
                    y1={y}
                    x2="480"
                    y2={y}
                    stroke="#344761"
                    strokeDasharray="4 5"
                  />
                ))}

                <polyline
                  points={cpuLine}
                  fill="none"
                  stroke="#20d9f4"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                <polyline
                  points={ramLine}
                  fill="none"
                  stroke="#a78bfa"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {chartPoints.map((p,i) => (
                  <g key={i}>
                    <circle
                      cx={p.x}
                      cy={p.cpuY}
                      r="4"
                      fill="#20d9f4"
                    />
                    <circle
                      cx={p.x}
                      cy={p.ramY}
                      r="4"
                      fill="#a78bfa"
                    />
                  </g>
                ))}
              </svg>

              <div className="ct-legend">
                <span>
                  <i className="ct-dot" style={{background:"#20d9f4"}}/>
                  CPU
                </span>
                <span>
                  <i className="ct-dot" style={{background:"#a78bfa"}}/>
                  RAM
                </span>
              </div>
            </>
          ) : (
            <p className="ct-sub">Waiting for performance samples...</p>
          )}

          <p className="ct-sub">
            Latest CPU change: {trend > 0 ? "+" : ""}{trend} percentage points
          </p>
        </div>

        <div className="ct-panel">
          <h3>Smart Infrastructure Insights</h3>
          <p className="ct-sub">
            Rule-based indicators from current simulation values
          </p>

          {overloaded.length > 0 ? (
            overloaded.map(s => (
              <div className="ct-alert" key={s.id}>
                High resource usage on {s.name}. Review workload distribution.
              </div>
            ))
          ) : (
            <div className="ct-good">
              No CPU or RAM overload threshold detected.
            </div>
          )}

          {unusual.length > 0 && (
            <div className="ct-alert">
              Critical usage indicator on: {unusual.map(s => s.name).join(", ")}
            </div>
          )}

          {trend > 15 && (
            <div className="ct-alert">
              Average CPU increased sharply since the previous sample.
            </div>
          )}

          <p className="ct-sub">
            These are threshold-based insights, not machine-learning predictions.
          </p>
        </div>
      </section>

      <section className="ct-grid">
        <div className="ct-card">
          <small>FAILURE EVENTS</small>
          <h2 style={{color:"#ff9a9a"}}>{failures}</h2>
          <p>In the returned event logs</p>
        </div>

        <div className="ct-card">
          <small>RECOVERY EVENTS</small>
          <h2 style={{color:"#69e8ba"}}>{recoveries}</h2>
          <p>In the returned event logs</p>
        </div>

        <div className="ct-card">
          <small>ESTIMATED SIMULATION COST</small>
          <h2>₹{costEstimate.toFixed(2)}</h2>
          <p>Illustrative model value, not a cloud-provider bill</p>
        </div>

        <div className="ct-card">
          <small>OVERLOAD WARNINGS</small>
          <h2>{overloaded.length}</h2>
          <p>Servers crossing configured thresholds</p>
        </div>
      </section>

      <section className="ct-panel">
        <h3>Recent Infrastructure Events</h3>
        <p className="ct-sub">
          Latest event records from the backend
        </p>

        {logs.slice(0,8).map((log,i) => (
          <div className="ct-event" key={i}>
            ● {getMessage(log)}
          </div>
        ))}

        {logs.length === 0 && (
          <p className="ct-sub">No event records available.</p>
        )}
      </section>

      <footer className="ct-footer">
        CLOUDTWIN · DIGITAL INFRASTRUCTURE INTELLIGENCE
      </footer>
    </main>
  );
}