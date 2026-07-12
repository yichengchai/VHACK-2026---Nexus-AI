import React, { useEffect, useState } from "react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
  Filler
} from "chart.js";
import { useNavigate } from "react-router-dom";
import "./RiskDashboard.css";

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler);

export default function RiskDashboard() {
  const navigate = useNavigate();
  
  const [transactions, setTransactions] = useState([]);
  const [riskLogs, setRiskLogs] = useState([]);
  const [stats, setStats] = useState({ blocked: 0, total: 0, uptime: "100%", avgScore: 0 });

  useEffect(() => {
    const loadData = () => {
      const savedData = JSON.parse(localStorage.getItem("riskLogs") || "[]");
      setTransactions(savedData);

      const blockedCount = savedData.filter(t => t.status === "BLOCK_TRANSACTION").length;
      const totalCount = savedData.length;
      
      const totalScoreSum = savedData.reduce((acc, t) => acc + (t.riskScore || 0), 0);
      const avg = totalCount > 0 ? (totalScoreSum / totalCount).toFixed(1) : 0;

      setStats({
        blocked: blockedCount,
        total: totalCount,
        uptime: "100%",
        avgScore: avg
      });

      const logs = savedData.map(t => {
        let type = "low";
        let icon = "✅";
        let prefix = "[Pattern Match] Secure";

        if (t.riskLevel === "High") {
          type = "high";
          icon = "🚫";
          prefix = "[Isolation Forest] Blocked";
        } else if (t.riskLevel === "Medium") {
          type = "medium"; 
          icon = "⚠️";
          prefix = "[Anomaly Detected] Flagged";
        }

        return {
          time: t.timestamp,
          type: type,
          msg: `${icon} ${prefix}: ${t.productName} (Score: ${t.riskScore})`
        };
      });
      setRiskLogs(logs);
    };

    loadData();
  }, []);

  const clearHistory = () => {
    if (window.confirm("Are you sure you want to wipe all security logs?")) {
      localStorage.removeItem("riskLogs"); 
      setTransactions([]);
      setRiskLogs([]);
      setStats({ blocked: 0, total: 0, uptime: "100%", avgScore: 0 });
    }
  };

  const chartData = {
    labels: transactions.length > 0 ? transactions.map((t) => t.timestamp).reverse() : ["No Data"],
    datasets: [
      {
        label: "Risk Score",
        data: transactions.length > 0 
          ? transactions.map((t) => t.riskScore).reverse() 
          : [0],
        borderColor: "#e63946", 
        backgroundColor: "rgba(230, 57, 70, 0.05)",
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: (context) => {
            const score = context.raw;
            if (score > 50) return "#e63946"; 
            if (score >= 21) return "#f59e0b"; 
            return "#10b981"; 
        },
        pointBorderWidth: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { min: 0, max: 100, grid: { color: "#f1f5f9" }, ticks: { color: "#94a3b8" } },
      x: { grid: { display: false }, ticks: { display: false } } 
    },
  };

  return (
    <div className="dashboard-root"> 
      <div className="dashboard-wrapper">
        <div className="dashboard-header-row">
          <div className="header-info">
            <h1>Digital Trust Monitoring Center</h1>
            <p>Real-time AI behavioral analysis active</p>
          </div>
          <div className="header-actions">
            <button className="btn-outline-red" onClick={clearHistory}>Clear Logs</button>
            <button className="btn-outline" onClick={() => navigate("/")}>Exit</button>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">Total Validated</span>
            <span className="stat-value">{stats.total}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Threats Blocked</span>
            <span className="stat-value text-red">{stats.blocked}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">AI System Health</span>
            <span className="stat-value text-green">{stats.uptime}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Avg Risk Score</span>
            <span className="stat-value">{stats.avgScore}</span>
          </div>
        </div>

        <div className="main-content-grid">
          <div className="card chart-card">
            <h3>Risk Anomaly Trend</h3>
            <div className="chart-wrapper">
              <Line data={chartData} options={chartOptions} />
            </div>
          </div>

          <div className="card log-card">
            <h3>Risk-Control Terminal</h3>
            <div className="log-list">
              {riskLogs.length === 0 ? (
                <div className="log-placeholder">Waiting for system events...</div>
              ) : (
                riskLogs.map((log, i) => (
                  <div key={i} className={`log-entry ${log.type}`}>
                    <span className="log-time">{log.time}</span>
                    <span className="log-msg">{log.msg}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="card table-card">
          <h3>Audit Trail - Latest Transactions</h3>
          <table className="audit-table">
            <thead>
              <tr>
                <th>Reference ID</th>
                <th>Product</th>
                <th>Amount</th>
                <th>Time</th>
                <th>Risk Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan="5" className="empty-row">No records found.</td>
                </tr>
              ) : (
                transactions.map((t, idx) => (
                  <tr key={idx}>
                    <td className="font-mono">{t.orderId}</td>
                    <td>{t.productName}</td>
                    <td className="font-bold">RM {t.amount?.toFixed(2)}</td>
                    <td className="text-muted">{t.timestamp}</td>
                    <td>
                      <span className={`status-pill ${t.riskLevel?.toLowerCase()}`}>
                        {t.riskLevel === "High" ? "BLOCKED" : (t.riskLevel === "Medium" ? "FLAGGED" : "SECURE")}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}