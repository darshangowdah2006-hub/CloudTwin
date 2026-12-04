import React, { useEffect, useMemo, useState } from "react";

const API = "https://cloudtwin-6xkq.onrender.com";

export default function Administration({
  servers = [],
  logs = [],
  onRefresh,
  onStop,
  onRecover,
  busy = false
}) {
  const [health, setHealth] = useState("Checking...");
  const [database, setDatabase] = useState("Checking...");
  const [healthError, setHealthError] = useState("");
  const [cpuLimit, setCpuLimit] = useState(80);
  const [ramLimit, setRamLimit] = useState(85);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    let active = true;

    async function checkHealth() {
      try {
        const response = await fetch(`${API}/health`);

        if (!response.ok) {
          throw new Error("Health check failed");
        }

        const data = await response.json();

        if (active) {
          setHealth("Online");

          const dbStatus =
            data.database ??
            data.mysql ??
            data.db ??
            data.database_status;

          if (typeof dbStatus === "string") {
            setDatabase(
              /connected|online|healthy|ok/i.test(dbStatus)
                ? "Connected"
                : "Check status"
            );
          } else if (dbStatus === true) {
            setDatabase("Connected");
          } else if (dbStatus === false) {
            setDatabase("Disconnected");
          } else {
            setDatabase("API healthy");
          }

          setHealthError("");
        }
      } catch {
        if (active) {
          setHealth("Offline");
          setDatabase("Unavailable");
          setHealthError("Cannot reach the backend health endpoint.");
        }
      }
    }

    checkHealth();
    const interval = setInterval(checkHealth, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const online = servers.filter(
    server => server.status === "Online"
  ).length;

  const offline = servers.length - online;

  const filteredServers = useMemo(() => {
    if (filter === "Online") {
      return servers.filter(s => s.status === "Online");
    }

    if (filter === "Offline") {
      return servers.filter(s => s.status !== "Online");
    }

    return servers;
  }, [servers, filter]);

  const events = logs.map((log, index) => ({
    id: index,
    message:
      typeof log === "string"
        ? log
        : log.message || JSON.stringify(log),
    time:
      typeof log === "object"
        ? log.timestamp || log.created_at || ""
        : ""
  })).reverse();

  const overloaded = servers.filter(server =>
    server.status === "Online" &&
    (
      Number(server.cpu || 0) >= cpuLimit ||
      Number(server.ram || 0) >= ramLimit
    )
  );

  function exportInventory() {
    const rows = [
      ["Server ID", "Server Name", "CPU", "RAM", "Status"],
      ...servers.map(server => [
        server.id,
        server.name,
        server.cpu,
        server.ram,
        server.status
      ])
    ];

    const csv = rows.map(row =>
      row.map(value =>
        `"${String(value ?? "").replaceAll('"', '""')}"`
      ).join(",")
    ).join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "CloudTwin-Server-Inventory.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  return (
    <main className="ct-admin">
      <style>{`
        .ct-admin {
          min-height: 100vh;
          padding: 28px;
          background: #080e1d;
          color: #f5f8ff;
          font-family: Arial, sans-serif;
        }

        .ct-admin * { box-sizing: border-box; }

        .ct-admin-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 25px;
        }

        .ct-admin-header h1 {
          font-size: 29px;
          margin: 0 0 8px;
          color: #ffffff;
        }

        .ct-admin-header p {
          color: #c2d0e5;
          margin: 0;
        }

        .ct-admin-button {
          border: 1px solid #27c9e9;
          background: #123d58;
          color: #ffffff;
          padding: 11px 16px;
          border-radius: 9px;
          cursor: pointer;
          font-weight: bold;
        }

        .ct-admin-button:hover {
          background: #176080;
        }

        .ct-admin-button:disabled {
          opacity: .5;
          cursor: not-allowed;
        }

        .ct-admin-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(180px,1fr));
          gap: 16px;
          margin-bottom: 20px;
        }

        .ct-admin-card,
        .ct-admin-panel {
          background: linear-gradient(145deg,#172944,#101a30);
          border: 1px solid #304966;
          border-radius: 16px;
          padding: 21px;
          box-shadow: 0 8px 25px #0004;
          min-width: 0;
        }

        .ct-admin-card small {
          color: #c5d3e8;
          font-weight: bold;
          font-size: 12px;
        }

        .ct-admin-card h2 {
          font-size: 32px;
          margin: 12px 0 6px;
          color: #ffffff;
        }

        .ct-admin-card p {
          color: #c0cde0;
          font-size: 13px;
          margin: 0;
        }

        .ct-admin-layout {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(280px,1fr));
          gap: 18px;
          margin-bottom: 20px;
        }

        .ct-admin-panel h3 {
          margin: 0 0 8px;
          font-size: 19px;
          color: #ffffff;
        }

        .ct-admin-sub {
          color: #c0cde0;
          font-size: 13px;
          line-height: 1.5;
          margin-bottom: 18px;
        }

        .ct-admin-service {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 15px 0;
          border-bottom: 1px solid #344761;
          color: #edf4ff;
          font-weight: bold;
        }

        .ct-admin-service:last-child {
          border-bottom: 0;
        }

        .ct-admin-status {
          padding: 7px 11px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: bold;
          background: #173b31;
          color: #75f0bd;
          border: 1px solid #287b62;
          white-space: nowrap;
        }

        .ct-admin-status.offline {
          background: #451d29;
          color: #ff9cab;
          border-color: #9b4053;
        }

        .ct-admin-warning {
          padding: 14px;
          border-radius: 10px;
          margin-bottom: 15px;
          background: #442d16;
          border: 1px solid #a36b25;
          color: #ffdf9a;
          line-height: 1.5;
        }

        .ct-admin-good {
          padding: 14px;
          border-radius: 10px;
          background: #12382e;
          border: 1px solid #287b62;
          color: #a5f3d0;
          line-height: 1.5;
        }

        .ct-admin-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .ct-admin-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 580px;
        }

        .ct-admin-table th,
        .ct-admin-table td {
          text-align: left;
          padding: 14px 12px;
          border-bottom: 1px solid #344761;
          font-size: 14px;
          color: #e8f0fc;
        }

        .ct-admin-table th {
          color: #bfeaff;
          background: #14243b;
        }

        .ct-admin-table button {
          margin: 3px;
          padding: 8px 11px;
          border: 0;
          border-radius: 7px;
          cursor: pointer;
          color: white;
          font-weight: bold;
        }

        .ct-admin-stop { background: #bd3548; }
        .ct-admin-recover { background: #16865e; }

        .ct-admin-control {
          margin-top: 17px;
        }

        .ct-admin-control label {
          display: flex;
          justify-content: space-between;
          color: #edf4ff;
          font-weight: bold;
          margin-bottom: 10px;
        }

        .ct-admin-control input {
          width: 100%;
          accent-color: #25c8ed;
        }

        .ct-admin-events {
          max-height: 350px;
          overflow-y: auto;
        }

        .ct-admin-event {
          padding: 13px 0;
          border-bottom: 1px solid #344761;
          color: #e6eefb;
          font-size: 14px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .ct-admin-event:last-child {
          border-bottom: 0;
        }

        .ct-admin-muted {
          color: #c0cde0;
          font-size: 13px;
        }

        @media(max-width:600px) {
          .ct-admin { padding: 15px; }
          .ct-admin-header h1 { font-size: 24px; }
          .ct-admin-card,.ct-admin-panel { padding: 16px; }
        }
      `}</style>

      <header className="ct-admin-header">
        <div>
          <h1>CloudTwin Administration</h1>
          <p>Infrastructure control and system management centre</p>
        </div>

        <div>
          <button
            className="ct-admin-button"
            onClick={onRefresh}
            disabled={busy}
          >
            Refresh System
          </button>

          <button
            className="ct-admin-button"
            onClick={exportInventory}
          >
            Export Inventory ↓
          </button>
        </div>
      </header>

      {healthError && (
        <div className="ct-admin-warning">{healthError}</div>
      )}

      <section className="ct-admin-grid">
        <div className="ct-admin-card">
          <small>REGISTERED SERVERS</small>
          <h2>{servers.length}</h2>
          <p>Total virtual infrastructure nodes</p>
        </div>

        <div className="ct-admin-card">
          <small>ONLINE SERVERS</small>
          <h2 style={{ color: "#62e8b5" }}>{online}</h2>
          <p>Currently operational nodes</p>
        </div>

        <div className="ct-admin-card">
          <small>OFFLINE SERVERS</small>
          <h2 style={{ color: "#ff8b9b" }}>{offline}</h2>
          <p>Nodes requiring attention</p>
        </div>

        <div className="ct-admin-card">
          <small>OVERLOAD ALERTS</small>
          <h2 style={{ color: "#ffd078" }}>{overloaded.length}</h2>
          <p>Servers exceeding configured limits</p>
        </div>
      </section>

      <section className="ct-admin-layout">
        <div className="ct-admin-panel">
          <h3>System Service Health</h3>
          <p className="ct-admin-sub">
            Backend and database connectivity status
          </p>

          <div className="ct-admin-service">
            <span>Python FastAPI</span>
            <span className={`ct-admin-status ${health === "Online" ? "" : "offline"}`}>
              {health}
            </span>
          </div>

          <div className="ct-admin-service">
            <span>MySQL / Database</span>
            <span className={`ct-admin-status ${database === "Connected" || database === "API healthy" ? "" : "offline"}`}>
              {database}
            </span>
          </div>

          <p className="ct-admin-muted">
            Health is checked automatically every 10 seconds.
            Database status depends on the response provided by your backend.
          </p>
        </div>

        <div className="ct-admin-panel">
          <h3>Infrastructure Policies</h3>
          <p className="ct-admin-sub">
            Configure dashboard warning thresholds. These thresholds
            are applied in this browser session.
          </p>

          <div className="ct-admin-control">
            <label>
              <span>CPU warning threshold</span>
              <strong>{cpuLimit}%</strong>
            </label>
            <input
              type="range"
              min="50"
              max="100"
              value={cpuLimit}
              onChange={e => setCpuLimit(Number(e.target.value))}
            />
          </div>

          <div className="ct-admin-control">
            <label>
              <span>RAM warning threshold</span>
              <strong>{ramLimit}%</strong>
            </label>
            <input
              type="range"
              min="50"
              max="100"
              value={ramLimit}
              onChange={e => setRamLimit(Number(e.target.value))}
            />
          </div>

          <p className="ct-admin-muted">
            These policies generate dashboard warnings; they do not
            change actual cloud-provider settings.
          </p>
        </div>
      </section>

      <section className="ct-admin-panel" style={{ marginBottom: 20 }}>
        <h3>Server Inventory & Control</h3>
        <p className="ct-admin-sub">
          View virtual servers and manage their simulated status.
        </p>

        <div style={{ marginBottom: 15 }}>
          {["All", "Online", "Offline"].map(item => (
            <button
              key={item}
              className="ct-admin-button"
              onClick={() => setFilter(item)}
              style={{
                background: filter === item ? "#087eae" : "#243750"
              }}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="ct-admin-table-wrap">
          <table className="ct-admin-table">
            <thead>
              <tr>
                <th>Server</th>
                <th>CPU</th>
                <th>RAM</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredServers.map(server => (
                <tr key={server.id}>
                  <td>{server.name}</td>
                  <td>{server.cpu}%</td>
                  <td>{server.ram}%</td>
                  <td>
                    <span className={`ct-admin-status ${server.status === "Online" ? "" : "offline"}`}>
                      {server.status}
                    </span>
                  </td>
                  <td>
                    {server.status === "Online" ? (
                      <button
                        className="ct-admin-stop"
                        disabled={busy}
                        onClick={() => onStop?.(server.id)}
                      >
                        Stop
                      </button>
                    ) : (
                      <button
                        className="ct-admin-recover"
                        disabled={busy}
                        onClick={() => onRecover?.(server.id)}
                      >
                        Recover
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {filteredServers.length === 0 && (
                <tr>
                  <td colSpan="5">No servers found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ct-admin-layout">
        <div className="ct-admin-panel">
          <h3>Resource Policy Alerts</h3>
          <p className="ct-admin-sub">
            Current servers compared with your selected thresholds
          </p>

          {overloaded.length > 0 ? (
            overloaded.map(server => (
              <div className="ct-admin-warning" key={server.id}>
                <strong>{server.name}</strong>
                <br />
                CPU: {server.cpu}% · RAM: {server.ram}%
                <br />
                Resource threshold exceeded.
              </div>
            ))
          ) : (
            <div className="ct-admin-good">
              All online servers are within the configured warning limits.
            </div>
          )}
        </div>

        <div className="ct-admin-panel">
          <h3>System Event Timeline</h3>
          <p className="ct-admin-sub">
            Recent events returned by the CloudTwin backend
          </p>

          <div className="ct-admin-events">
            {events.length > 0 ? (
              events.map(event => (
                <div className="ct-admin-event" key={event.id}>
                  ● {event.message}
                  {event.time && (
                    <div className="ct-admin-muted">{event.time}</div>
                  )}
                </div>
              ))
            ) : (
              <div className="ct-admin-muted">
                No system events available.
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="ct-admin-muted" style={{ textAlign: "center", padding: 20 }}>
        CloudTwin Administration · Virtual Infrastructure Management
      </footer>
    </main>
  );
}