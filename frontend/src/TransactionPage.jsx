import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./TransactionPage.css";

import tngImg from "./assets/tng.png";
import grabImg from "./assets/grabpay.png";
import shopeeImg from "./assets/shopeepay.png";

export default function TransactionPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [analysisPhase, setAnalysisPhase] = useState("");
  const [selectedWallet, setSelectedWallet] = useState("ShopeePay");

  const products = [
    { id: "TECH-882930", name: "Pro Studio Display", merchant: "Tech Haven Gadgets", subtotal: 3185.0, tax: 191.1, total: 3376.10, category: "Electronics", icon: "🖥️" },
    { id: "FB-99", name: "Artisan Coffee", merchant: "Star Coffee", subtotal: 23.50, tax: 1.40, total: 24.90, category: "Food & Beverage", icon: "☕" },
    { id: "LUX-7721", name: "Luxury Watch", merchant: "Rolex Boutique", subtotal: 12500.0, tax: 750.0, total: 13250.00, category: "Luxury Goods", icon: "⌚" }
  ];

  const [activeOrder, setActiveOrder] = useState(products[0]);
  
  const saveToLocalStorage = (data) => {
    const existingLogs = JSON.parse(localStorage.getItem("riskLogs") || "[]");
    const updatedLogs = [data, ...existingLogs].slice(0, 20);
    localStorage.setItem("riskLogs", JSON.stringify(updatedLogs));
  };

  const handlePayment = () => {
    setLoading(true);

    const phases = [
      "Initializing Nexus AI...",
      "Scanning Location & Device...",
      "Layer 3: Computing Isolation Forest outlier score...",
      "Finalizing Security Score..."
    ];

    phases.forEach((text, index) => {
      setTimeout(() => setAnalysisPhase(text), index * 600);
    });

    setTimeout(async () => {
      try {
        const response = await fetch('http://localhost:8000/api/v1/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender_id: "user123",
            receiver_id: "user456",
            amount: activeOrder.total,
            input_password: "password",
            current_lat: 3.1390,
            current_lon: 101.6869,
            ip_risk: 0.5,
            device_risk: 0.5,
            location_risk: 0.5,
            ip_usage_freq: 1
          })
        });

        const data = await response.json();
        
        setLoading(false);
        
        const riskDetails = {
          location: { pts: 0, name: "Home City" },
          network: { pts: 0, name: "Secure Home WiFi" },
          amount: { pts: 0, name: "Low Value" },
          device: { pts: 0, name: "Frequent Device" },
          behavior: { pts: 0, name: "Normal Frequency" }
        };

        if (data.reasons && Array.isArray(data.reasons)) {
          data.reasons.forEach(reason => {
            if (reason.includes("location") || reason.includes("Location")) {
              riskDetails.location.pts += 20;
              riskDetails.location.name = "New City";
            }
            if (reason.includes("network") || reason.includes("Network")) {
              riskDetails.network.pts += 20;
              riskDetails.network.name = "Public WiFi";
            }
            if (reason.includes("amount") || reason.includes("Amount")) {
              riskDetails.amount.pts += 30;
              riskDetails.amount.name = "High Value";
            }
            if (reason.includes("device") || reason.includes("Device")) {
              riskDetails.device.pts += 15;
              riskDetails.device.name = "New Device";
            }
            if (reason.includes("behavior") || reason.includes("Behavior")) {
              riskDetails.behavior.pts += 20;
              riskDetails.behavior.name = "Multiple attempts detected";
            }
          });
        }
        
        const payload = {
          riskScore: data.risk_score,
          riskLevel: data.risk_score > 50 ? "High" : "Medium",
          status: data.action,
          riskDetails: riskDetails,
          amount: activeOrder.total,
          orderId: activeOrder.id,
          merchant: activeOrder.merchant,
          productName: activeOrder.name,
          walletUsed: selectedWallet,
          timestamp: new Date().toLocaleString()
        };

        saveToLocalStorage(payload);

        if (data.risk_score >= 40) {
          navigate("/risk", { state: payload });
        } else if (data.risk_score >= 35) {
          const anomalies = data.reasons.join("\n");
          alert(`⚠️ AI Security Notice\n\nTransaction flagged (Score: ${data.risk_score}/100).\n\nAnomalies:\n${anomalies}`);
          navigate("/receipt", { state: payload });
        } else {
          alert(`✅ Transaction Approved!\nAI Trust Score: ${data.risk_score}/100`);
          navigate("/receipt", { state: payload });
        }

      } catch (error) {
        console.error("API call failed:", error);
        setLoading(false);
        alert("Transaction processing failed. Please try again.");
      }
    }, 2800);
  };

  return (
    <div className="transaction-page-wrapper">
      <header className="brand-header">
        <div className="header-inner">
          <div className="brand-group">
            <h1 className="main-logo">XX<span>Pay</span></h1>
            <p className="nexus-tag">POWERED BY NEXUS AI</p>
          </div>
          <div className="header-right">
            <div className="merchant-info">
              <span className="p-label">PAYING TO</span>
              <span className="p-name">{activeOrder.merchant}</span>
            </div>
            <div className="user-avatar">MP</div>
          </div>
        </div>
      </header>

      <main className="checkout-container">
        <div className="card-panel left-panel">
          <section className="product-select-section">
            <h3 className="panel-title">CHOOSE ORDER AMOUNT</h3>
            <div className="product-quick-grid">
              {products.map((p) => (
                <div 
                  key={p.id} 
                  className={`product-option-card ${activeOrder.id === p.id ? "active" : ""}`}
                  onClick={() => setActiveOrder(p)}
                >
                  <div className="prod-icon">{p.icon}</div>
                  <div className="prod-price">RM {p.total.toFixed(2)}</div>
                  <div className="prod-desc">{p.category}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="wallet-section">
            <h3 className="panel-title">SELECT E-WALLET</h3>
            <div className="wallet-grid">
              {[
                { id: "ShopeePay", img: shopeeImg, name: "ShopeePay" },
                { id: "TnG", img: tngImg, name: "Touch n Go" },
                { id: "GrabPay", img: grabImg, name: "GrabPay" },
              ].map((w) => (
                <div key={w.id} className={`wallet-item ${selectedWallet === w.id ? "active" : ""}`} onClick={() => setSelectedWallet(w.id)}>
                  <div className="img-holder"><img src={w.img} alt={w.name} /></div>
                  <span>{w.name}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="account-section">
            <h3 className="panel-title">ACCOUNT INFORMATION</h3>
            <div className="account-input-box">
              <div className="info-row-group">
                <div className="info-item"><label>CUSTOMER NAME</label><p className="static-val">Micaela Patel</p></div>
                <div className="info-item"><label>EMAIL ADDRESS</label><p className="static-val">m.patel@example.com</p></div>
              </div>
              <div className="input-field-wrap">
                <label>REGISTERED MOBILE NUMBER</label>
                <div className="phone-input"><span className="cc">+60</span><span className="num">12-345 6789</span></div>
              </div>
            </div>
          </section>
        </div>

        <div className="card-panel right-panel">
          <div className="order-content">
            <div className="order-top">
              <h3 className="panel-title">ORDER SUMMARY</h3>
              <div>
               <span className="order-id">ID: {activeOrder.id}</span>
              </div>
            </div>
            <div className="summary-card-inner">
               <div className="f-code">{activeOrder.name}</div>
               <div className="f-route">Merchant: {activeOrder.merchant}</div>
            </div>
            <div className="price-breakdown">
              <div className="price-row"><span>Subtotal</span><span>RM {activeOrder.subtotal.toFixed(2)}</span></div>
              <div className="price-row"><span>SST (6%)</span><span>RM {activeOrder.tax.toFixed(2)}</span></div>
              <div className="total-divider"></div>
              <div className="price-row total">
                <span>Total Amount</span>
                <span className="total-price">RM {activeOrder.total.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="action-area">
            <button className="pay-btn" onClick={handlePayment} disabled={loading}>
              {loading ? "AI SECURING..." : `PAY RM ${activeOrder.total.toFixed(2)}`}
            </button>

            {loading && (
              <div className="loading-status-container">
                <div className="loader-text">{analysisPhase}</div>
                <p className="loading-sub">Nexus AI is validating transaction safety...</p>
              </div>
            )}
            {!loading && <div className="security-note">End-to-end encrypted via Nexus Isolation Forest</div>}
          </div>
        </div>
      </main>
    </div>
  );
}