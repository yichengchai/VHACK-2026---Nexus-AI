import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./RiskAlertPage.css";
import Header from "./Header"; 

export default function RiskAlertPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  
  if (!state) {
    return (
      <div className="risk-page-root">
        <Header />
        <div style={{ textAlign: "center", marginTop: "100px" }}>
          <p>Session expired. Please restart your transaction.</p>
          <button onClick={() => navigate("/")}>Back to Home</button>
        </div>
      </div>
    );
  }

  const { 
    amount, 
    orderId, 
    riskDetails, 
    riskScore 
  } = state;

  const getStatusConfig = (score) => {
    if (score > 0) {
      return { 
        className: "status-warning", 
        label: score >= 20 ? "High Risk" : "Anomaly",
        itemClass: "warning" 
      };
    }
    return { 
      className: "status-secure",  
      label: "Secure",
      itemClass: "secure" 
    };
  };

  return (
    <div className="risk-page-root">
      <Header />

      <div className="risk-alert-wrapper">
        <div className="horizontal-layout-container">
          
          <div className="analysis-section-left">
            <h3 className="analysis-section-title">Digital Trust AI Analysis Report</h3>
            
            <div className="analysis-container">
              <div className={`analysis-item ${getStatusConfig(riskDetails.location.pts).itemClass}`}>
                <div className="analysis-header">
                  <span className="analysis-label">1. Location</span>
                  <span className={`analysis-status ${getStatusConfig(riskDetails.location.pts).className}`}>
                    {getStatusConfig(riskDetails.location.pts).label}
                  </span>
                </div>
                <p className="analysis-desc">
                  Detected from: <strong>{riskDetails.location.name}</strong> (+{riskDetails.location.pts} pts)
                </p>
              </div>

              <div className={`analysis-item ${getStatusConfig(riskDetails.network.pts).itemClass}`}>
                <div className="analysis-header">
                  <span className="analysis-label">2. Network Security</span>
                  <span className={`analysis-status ${getStatusConfig(riskDetails.network.pts).className}`}>
                    {getStatusConfig(riskDetails.network.pts).label}
                  </span>
                </div>
                <p className="analysis-desc">
                  Connection: <strong>{riskDetails.network.name}</strong> (+{riskDetails.network.pts} pts)
                </p>
              </div>

              <div className={`analysis-item ${getStatusConfig(riskDetails.amount.pts).itemClass}`}>
                <div className="analysis-header">
                  <span className="analysis-label">3. Transaction Amount</span>
                  <span className={`analysis-status ${getStatusConfig(riskDetails.amount.pts).className}`}>
                    {getStatusConfig(riskDetails.amount.pts).label}
                  </span>
                </div>
                <p className="analysis-desc">
                  Value: <strong>RM {amount.toFixed(2)}</strong> (+{riskDetails.amount.pts} pts)
                </p>
              </div>

              <div className={`analysis-item ${getStatusConfig(riskDetails.device.pts).itemClass}`}>
                <div className="analysis-header">
                  <span className="analysis-label">4. Device Integrity</span>
                  <span className={`analysis-status ${getStatusConfig(riskDetails.device.pts).className}`}>
                    {getStatusConfig(riskDetails.device.pts).label}
                  </span>
                </div>
                <p className="analysis-desc">
                  Terminal: <strong>{riskDetails.device.name}</strong> (+{riskDetails.device.pts} pts)
                </p>
              </div>

              <div className={`analysis-item ${getStatusConfig(riskDetails.behavior.pts).itemClass}`}>
                <div className="analysis-header">
                  <span className="analysis-label">5. Behavioral Patterns</span>
                  <span className={`analysis-status ${getStatusConfig(riskDetails.behavior.pts).className}`}>
                    {getStatusConfig(riskDetails.behavior.pts).label}
                  </span>
                </div>
                <p className="analysis-desc">
                  Activity: <strong>{riskDetails.behavior.name}</strong> (+{riskDetails.behavior.pts} pts)
                </p>
              </div>
            </div>
          </div>

          <div className="summary-section-right">
            <div className="status-header">
              <div className="status-icon-wrap">🚫</div>
              <h1 className="status-title">Security Shield Active</h1>
              <p className="status-message">
                High risk detected (Score: {riskScore}/100). This transaction is frozen pending further verification.
              </p>
            </div>

            <div className="transaction-brief">
              <div className="brief-item">
                <span className="brief-label">Reference ID:</span>
                <span className="brief-value">{orderId}</span>
              </div>
              <div className="brief-item">
                <span className="brief-label">Total Amount:</span>
                <strong className="brief-amount">
                  RM {amount ? amount.toFixed(2) : "0.00"}
                </strong>
              </div>
            </div>

            <div className="action-group">
              <button className="btn-secondary" onClick={() => navigate("/")}>
                Cancel Transaction
              </button>
              <button className="btn-primary" onClick={() => navigate("/dashboard")}>
                View Trust Dashboard
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}