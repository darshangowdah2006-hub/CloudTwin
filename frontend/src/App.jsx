
import { useState, useEffect } from "react";
import Analytics from "./pages/Analytics";
import Administration from "./pages/Administration";

const API_BASE_URL = "https://cloudtwin-6xkq.onrender.com";

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Backend request failed");
  }

  return data;
}

async function getDashboardData() {
  const [servers, logs] = await Promise.all([
    apiRequest("/servers"),
    apiRequest("/logs")
  ]);

  return { servers, logs };
}

export default function App() {
  const [servers, setServers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [backendStatus, setBackendStatus] = useState("Connecting...");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [activePage, setActivePage] = useState("dashboard");

  const activeServers = servers.filter(
    server => server.status === "Online"
  ).length;

  const onlineServers = servers.filter(
    server => server.status === "Online"
  );

  const avgCPU = onlineServers.length
    ? Math.round(
        onlineServers.reduce(
          (sum, server) => sum + Number(server.cpu || 0), 0
        ) / onlineServers.length
      )
    : 0;

  const avgRAM = onlineServers.length
    ? Math.round(
        onlineServers.reduce(
          (sum, server) => sum + Number(server.ram || 0), 0
        ) / onlineServers.length
      )
    : 0;

  const refreshDashboard = async () => {
    try {
      const data = await getDashboardData();
      setServers(data.servers);
      setLogs(data.logs);
      setBackendStatus("Connected");
      setError("");
      setLoading(false);
    } catch (err) {
      setBackendStatus("Disconnected");
      setError(err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    let updating = false;

    const updateDashboard = async (runSimulation = false) => {
      if (updating) return;

      updating = true;

      try {
        if (runSimulation) {
          await apiRequest("/simulate", {
            method: "POST"
          });
        }

        const data = await getDashboardData();

        if (active) {
          setServers(data.servers);
          setLogs(data.logs);
          setBackendStatus("Connected");
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setBackendStatus("Disconnected");
          setError(err.message);
          setLoading(false);
        }
      } finally {
        updating = false;
      }
    };

    // Load existing data when the dashboard opens.
    updateDashboard(false);

    // Automatically simulate new CPU and RAM values every 10 seconds.
    const interval = setInterval(() => {
      updateDashboard(true);
    }, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const simulate = async () => {
    try {
      setActionLoading(true);
      await apiRequest("/simulate", {
        method: "POST"
      });
      await refreshDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const stopServer = async (id) => {
    try {
      setActionLoading(true);
      await apiRequest(`/servers/${id}/stop`, {
        method: "POST"
      });
      await refreshDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const recoverServer = async (id) => {
    try {
      setActionLoading(true);
      await apiRequest(`/servers/${id}/recover`, {
        method: "POST"
      });
      await refreshDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="app">
      <style>{`
        * { box-sizing: border-box; }

        html, body, #root {
          margin: 0;
          min-height: 100%;
          background: #080e1d;
          font-family: Arial, sans-serif;
        }

        body { color: #f1f5f9; }

        .app {
          min-height: 100vh;
          padding: 25px;
          background: #080e1d;
          color: #f1f5f9;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 15px;
        }

        .brand {
          font-size: 30px;
          font-weight: bold;
          color: #38d9f5;
        }

        .subtitle {
          color: #c0cee2;
          margin-top: 7px;
        }

        .navigation {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 25px;
          padding: 12px;
          background: #111d32;
          border: 1px solid #29415e;
          border-radius: 13px;
        }

        button {
          background: #087eae;
          color: white;
          border: 0;
          padding: 11px 16px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: bold;
          margin: 4px;
        }

        button:hover { opacity: .85; }
        button:disabled { opacity: .5; cursor: not-allowed; }

        .nav-button {
          background: transparent;
          border: 1px solid #405675;
          color: #e4edf9;
        }

        .nav-button.active {
          background: #087eae;
          border-color: #36d7f2;
        }

        .danger { background: #dc2626; }
        .success { background: #15803d; }

        .backend-status {
          margin-top: 20px;
          font-weight: bold;
        }

        .connected, .online { color: #4ade80; }
        .disconnected, .offline { color: #fb7185; }

        .status {
          margin-top: 15px;
          font-weight: bold;
        }

        .error-message {
          margin-top: 15px;
          padding: 13px;
          background: #451a1a;
          border: 1px solid #dc2626;
          border-radius: 8px;
          color: #fecaca;
        }

        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(190px,1fr));
          gap: 18px;
          margin-top: 25px;
        }

        .card {
          background: #172944;
          border: 1px solid #304764;
          border-radius: 13px;
          padding: 20px;
          color: #f1f5f9;
        }

        .card h3 {
          color: #d4e2f4;
          font-size: 14px;
          font-weight: normal;
        }

        .value {
          font-size: 30px;
          font-weight: bold;
          margin-top: 12px;
          color: #ffffff;
        }

        .section { margin-top: 30px; }

        .section h2 {
          font-size: 20px;
          color: #f8fafc;
          margin-bottom: 16px;
        }

        .architecture {
          display: flex;
          justify-content: center;
          align-items: center;
          flex-wrap: wrap;
          gap: 15px;
          padding: 25px;
        }

        .node {
          background: #1e3a5f;
          border: 1px solid #38bdf8;
          padding: 18px;
          border-radius: 10px;
          text-align: center;
          min-width: 125px;
          color: #ffffff;
          font-weight: bold;
        }

        .arrow {
          color: #38bdf8;
          font-size: 24px;
        }

        .servers {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(230px,1fr));
          gap: 16px;
        }

        .bar {
          height: 8px;
          background: #334155;
          border-radius: 10px;
          margin-top: 10px;
          overflow: hidden;
        }

        .fill {
          height: 100%;
          background: #38bdf8;
          border-radius: 10px;
        }

        .log {
          padding: 12px;
          border-bottom: 1px solid #334155;
          color: #e2e8f0;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .footer {
          color: #a9bad2;
          text-align: center;
          padding: 30px 0 10px;
          font-size: 13px;
        }

        @media(max-width:600px) {
          .app { padding: 15px; }
          .brand { font-size: 25px; }
          .navigation { gap: 5px; }
        }
      `}</style>

      <header className="header">
        <div>
          <div className="brand">☁ CloudTwin</div>
          <div className="subtitle">
            Digital Twin Cloud Infrastructure Simulator
          </div>
        </div>

        {activePage === "dashboard" && (
          <button
            onClick={simulate}
            disabled={actionLoading || loading || backendStatus !== "Connected"}
          >
            {actionLoading ? "Processing..." : "Run Simulation"}
          </button>
        )}
      </header>

      <nav className="navigation">
        <button
          className={`nav-button ${activePage === "dashboard" ? "active" : ""}`}
          onClick={() => setActivePage("dashboard")}
        >
          Main Dashboard
        </button>

        <button
          className={`nav-button ${activePage === "analytics" ? "active" : ""}`}
          onClick={() => setActivePage("analytics")}
        >
          Analytics
        </button>

        <button
          className={`nav-button ${activePage === "administration" ? "active" : ""}`}
          onClick={() => setActivePage("administration")}
        >
          Administration
        </button>
      </nav>

      <div className="backend-status">
        {backendStatus === "Connected" ? (
          <span className="connected">● Python Backend Connected</span>
        ) : backendStatus === "Disconnected" ? (
          <span className="disconnected">● Python Backend Disconnected</span>
        ) : (
          <span style={{ color: "#facc15" }}>
            ● Connecting to Python Backend...
          </span>
        )}
      </div>

      {error && (
        <div className="error-message">
          Backend Error: {error}
        </div>
      )}

      {activePage === "dashboard" && (
        <>
          <div className="status">
            {loading ? (
              <span style={{ color: "#facc15" }}>
                Loading server data...
              </span>
            ) : activeServers === 3 ? (
              <span className="online">● System Operational</span>
            ) : activeServers === 0 ? (
              <span className="offline">● All Servers Offline</span>
            ) : (
              <span style={{ color: "#facc15" }}>
                ● System Degraded - Failure Detected
              </span>
            )}
          </div>

          <div className="grid">
            <div className="card">
              <h3>Total Virtual Servers</h3>
              <div className="value">{servers.length}</div>
            </div>

            <div className="card">
              <h3>Average CPU Utilization</h3>
              <div className="value">{avgCPU}%</div>
            </div>

            <div className="card">
              <h3>Average Memory Usage</h3>
              <div className="value">{avgRAM}%</div>
            </div>

            <div className="card">
              <h3>Active Servers</h3>
              <div className="value">
                {activeServers} / {servers.length}
              </div>
            </div>
          </div>

          <section className="section">
            <h2>Cloud Infrastructure Digital Twin</h2>
            <div className="card architecture">
              <div className="node">☁ Cloud User</div>
              <span className="arrow">→</span>
              <div className="node">⚙ Load Balancer</div>
              <span className="arrow">→</span>
              <div className="node">🖥 Virtual Servers</div>
              <span className="arrow">→</span>
              <div className="node">▤ Database</div>
            </div>
          </section>

          <section className="section">
            <h2>Virtual Server Monitoring</h2>

            {loading ? (
              <div className="card">
                Loading virtual server information...
              </div>
            ) : (
              <div className="servers">
                {servers.map(server => (
                  <div className="card" key={server.id}>
                    <h3>{server.name}</h3>

                    <p className={server.status === "Online" ? "online" : "offline"}>
                      ● {server.status}
                    </p>

                    <p>CPU Usage: {server.cpu}%</p>
                    <div className="bar">
                      <div
                        className="fill"
                        style={{ width: `${server.cpu}%` }}
                      />
                    </div>

                    <p>RAM Usage: {server.ram}%</p>
                    <div className="bar">
                      <div
                        className="fill"
                        style={{ width: `${server.ram}%` }}
                      />
                    </div>

                    {server.status === "Online" ? (
                      <button
                        className="danger"
                        disabled={actionLoading}
                        onClick={() => stopServer(server.id)}
                      >
                        Stop Server
                      </button>
                    ) : (
                      <button
                        className="success"
                        disabled={actionLoading}
                        onClick={() => recoverServer(server.id)}
                      >
                        Recover Server
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="section">
            <h2>System Events & Failure Logs</h2>
            <div className="card">
              {logs.length > 0 ? (
                logs.map((log, index) => (
                  <div className="log" key={index}>
                    ● {typeof log === "string"
                      ? log
                      : log.message || JSON.stringify(log)}
                  </div>
                ))
              ) : (
                <div className="log">
                  No system events available.
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {activePage === "analytics" && (
        <Analytics servers={servers} logs={logs} />
      )}

      {activePage === "administration" && (
        <Administration
          servers={servers}
          logs={logs}
          onRefresh={refreshDashboard}
          onStop={stopServer}
          onRecover={recoverServer}
          busy={actionLoading}
        />
      )}

      <footer className="footer">
        CloudTwin | Digital Twin Cloud Simulator
      </footer>
    </div>
  );
}
