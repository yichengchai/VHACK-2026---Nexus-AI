import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./ReceiptPage.css"; 

export default function ReceiptPage() {
  const { state } = useLocation();
  const navigate = useNavigate();

  if (!state) return null;

  const riskScore = Number(state.riskScore) || 0;
  const isFlagged = state.status === "FLAGGED" || state.riskLevel === "medium" || state.riskLevel === "high";

  const amountValue = Number(state.amount) || 0;
  const subtotal = amountValue / 1.06;
  const sst = amountValue - subtotal;

  return (
    <div className="receipt-root">
      <div className="receipt-container">
        <div className="receipt-card">
          
          <div className="receipt-header">
            <div className="status-badge">PAYMENT SUCCESSFUL</div>
            <h1 className="brand-logo">XX<span>Pay</span></h1>
            <p className="receipt-ts">{state.timestamp || "3/17/2026, 2:46:48 PM"}</p>
          </div>

          <div className="receipt-divider"></div>

          <div className="details-minimal">
            <div className="detail-row">
              <span className="d-label">Customer</span>
              <span className="d-value">{state.guestName || "Micaela Patel"}</span>
            </div>
            <div className="detail-row">
              <span className="d-label">Order ID</span>
              <span className="d-value">{state.orderId || "#TECH-882930"}</span>
            </div>
            <div className="detail-row">
              <span className="d-label">Merchant</span>
              <span className="d-value">{state.merchant || "Tech Haven Gadgets"}</span>
            </div>
            <div className="detail-row">
              <span className="d-label">Payment Method</span>
              <span className="d-value">{state.walletUsed || "ShopeePay"}</span>
            </div>

            {(riskScore > 20 || isFlagged) && (
              <div className="monitoring-notice">
                <div className="notice-icon">i</div>
                <div className="notice-content">
                  <strong>AI Security Note:</strong> This transaction is currently being monitored 
                  under our Digital Trust protocol to ensure your account security.
                </div>
              </div>
            )}
          </div>

          <div className="product-summary">
             <div className="p-item">
                <span className="p-name">{state.productName || "Pro Studio Display"}</span>
                <span className="p-price">RM {subtotal.toFixed(2)}</span>
             </div>
          </div>

          <div className="receipt-summary">
            <div className="sum-line">
              <span>SST (6%)</span>
              <span>RM {sst.toFixed(2)}</span>
            </div>
            <div className="sum-line total">
              <span>Total Paid</span>
              <span>RM {amountValue.toFixed(2)}</span>
            </div>
          </div>

          <div className="receipt-footer">
            <div className="security-tag">Verified by <strong>Nexus AI</strong></div>
          </div>
        </div>

        <div className="receipt-action-group">
          <button className="receipt-btn-sub" onClick={() => window.print()}>
            Print PDF
          </button>
          <button className="receipt-btn-main" onClick={() => navigate("/dashboard")}>
            Risk Analysis
          </button>
        </div>
      </div>
    </div>
  );
}