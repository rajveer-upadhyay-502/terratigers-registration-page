"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  ExternalLink,
  Users,
  CreditCard,
  Download,
  Search,
  Eye,
  RefreshCw,
  Lock,
  Check,
  HeartPulse,
  Database,
  ArrowRight,
} from "lucide-react";
import { RegistrationRecord } from "@/types";
import CaptchaBox from "@/components/CaptchaBox";

export default function AdminPage() {
  const [adminPin, setAdminPin] = useState<string>("");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");

  // Captcha State
  const [captchaToken, setCaptchaToken] = useState<string>("");
  const [captchaCode, setCaptchaCode] = useState<string>("");
  const [captchaError, setCaptchaError] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(false);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [googleConfigured, setGoogleConfigured] = useState<boolean>(false);

  // Filters & Search
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  // Inspection Modal
  const [selectedRecord, setSelectedRecord] = useState<RegistrationRecord | null>(null);

  // Rejection Modal
  const [rejectModalRecord, setRejectModalRecord] = useState<RegistrationRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>("");

  // Action status message
  const [actionMsg, setActionMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const fetchAdminData = async (
    pinToUse?: string,
    withCaptcha?: { token: string; code: string }
  ) => {
    const pin = pinToUse || adminPin;
    if (!pin) return;

    setLoading(true);
    setAuthError("");
    try {
      const headers: Record<string, string> = {
        "x-admin-pin": pin,
      };
      if (withCaptcha?.token && withCaptcha?.code) {
        headers["x-captcha-token"] = withCaptcha.token;
        headers["x-captcha-code"] = withCaptcha.code;
      }

      const res = await fetch("/api/admin", { headers });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          sessionStorage.removeItem("tt_admin_pin");
        }
        throw new Error(data.error || "Authentication failed. Invalid Admin PIN.");
      }

      setIsAuthenticated(true);
      setRegistrations(data.registrations || []);
      setAnalytics(data.analytics || null);
      setGoogleConfigured(data.googleConfigured || false);
      sessionStorage.setItem("tt_admin_pin", pin);
    } catch (err: any) {
      setAuthError(err.message || "Failed to load admin dashboard.");
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const savedPin = sessionStorage.getItem("tt_admin_pin");
    if (savedPin) {
      setAdminPin(savedPin);
      fetchAdminData(savedPin);
    }
  }, []);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!captchaCode || captchaCode.trim().length < 5) {
      setCaptchaError("Please enter the verification code shown below.");
      return;
    }
    setCaptchaError("");
    fetchAdminData(undefined, { token: captchaToken, code: captchaCode });
  };

  const handleAction = async (
    action: "approve" | "reject" | "confirm_payment" | "reset",
    id: string,
    reason?: string
  ) => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          action,
          id,
          reason,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to execute ${action}`);
      }

      const emailStatusNote =
        action === "approve" || action === "reject" || action === "confirm_payment"
          ? data.emailSent
            ? " Notification email sent to participant."
            : " (Status updated, but notification email could not be sent.)"
          : "";

      setActionMsg({ type: "success", text: `Action successful for ${id}.${emailStatusNote}` });
      setTimeout(() => setActionMsg(null), 5000);

      setRejectModalRecord(null);
      setRejectionReason("");
      setSelectedRecord(null);
      fetchAdminData();
    } catch (err: any) {
      setActionMsg({ type: "error", text: err.message || "Failed to execute action." });
    } finally {
      setActionLoading(false);
    }
  };

  const exportToCsv = () => {
    if (!registrations.length) return;

    const headers = [
      "ID",
      "Status",
      "Name",
      "Email",
      "Phone",
      "Age",
      "Sex",
      "Blood Group",
      "Medical Issues",
      "Medication",
      "Emergency Contact",
      "Emergency Phone",
      "Vehicle",
      "Plate Number",
      "Fuel Type",
      "Displacement",
      "Category",
      "DL Number",
      "DL Link",
      "Insurance Policy",
      "Insurance Expiry",
      "Insurance Link",
      "UTR Number",
      "Amount Paid",
      "Created At",
    ];

    const rows = registrations.map((r) => [
      `"${r.id}"`,
      `"${r.status}"`,
      `"${r.name}"`,
      `"${r.email}"`,
      `"${r.phone}"`,
      r.age,
      `"${r.sex}"`,
      `"${r.bloodGroup}"`,
      `"${(r.medicalIssues || "None").replace(/"/g, '""')}"`,
      `"${(r.medication || "None").replace(/"/g, '""')}"`,
      `"${r.emergencyContactName} (${r.emergencyContactRelation})"`,
      `"${r.emergencyContactNumber}"`,
      `"${r.vehicleName}"`,
      `"${r.vehiclePlateNumber}"`,
      `"${r.fuelType}"`,
      `"${r.displacement}"`,
      `"${r.category}"`,
      `"${r.drivingLicenseNumber}"`,
      `"${r.drivingLicenseFileUrl}"`,
      `"${r.insurancePolicyNumber}"`,
      `"${r.insuranceExpiryDate}"`,
      `"${r.insuranceFileUrl}"`,
      `"${r.paymentDetails?.utrNumber || ""}"`,
      `"${r.paymentDetails?.paidAmount || ""}"`,
      `"${r.createdAt}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `TERRATIGERS_Competitors_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredRegistrations = registrations.filter((r) => {
    const q = search.toLowerCase();
    const matchesSearch =
      (r.name || "").toLowerCase().includes(q) ||
      (r.email || "").toLowerCase().includes(q) ||
      (r.id || "").toLowerCase().includes(q) ||
      (r.vehiclePlateNumber || "").toLowerCase().includes(q) ||
      (r.vehicleName || "").toLowerCase().includes(q);

    const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
    const matchesCategory = categoryFilter === "ALL" || r.category === categoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 sm:py-20">
        <div className="bg-[#121724] border border-white/10 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black/50 border border-white/10 p-2 mx-auto mb-4 flex items-center justify-center">
            <img
              src="/terra_tigers_logo.png"
              alt="Terra Tigers Logo"
              className="w-full h-full object-contain"
            />
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-white text-center uppercase tracking-tight">
            TERRA <span className="text-[#C97B36]">TIGERS</span>
          </h1>
          <p className="text-xs font-mono text-gray-400 text-center mt-1 mb-6">
            Technical Stewards & Scrutineers Portal
          </p>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                Admin Access PIN
              </label>
              <input
                type="password"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                placeholder="Enter PIN (Default: TT2026ADMIN)"
                className="w-full bg-[#0b0f17] border border-white/10 rounded-xl px-4 py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] tracking-widest text-center font-mono"
                required
              />
            </div>

            <CaptchaBox
              onValueChange={(t, c) => {
                setCaptchaToken(t);
                setCaptchaCode(c);
                setCaptchaError("");
              }}
              error={captchaError}
            />

            {authError && (
              <p className="text-xs text-red-400 text-center font-medium font-mono">{authError}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#C97B36] text-white font-extrabold hover:bg-[#b86d2b] transition shadow-lg shadow-[#C97B36]/25 text-sm disabled:opacity-50"
            >
              {loading ? "Authenticating..." : "Unlock Console"}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-white/10 text-center text-[11px] text-gray-500 font-mono">
            Default test PIN: <span className="text-[#C97B36] font-bold">TT2026ADMIN</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div className="flex items-center gap-3">
          <img
            src="/terra_tigers_logo.png"
            alt="Logo"
            className="w-10 h-10 object-contain rounded-lg border border-white/10 p-1 bg-black/40"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
                TERRA <span className="text-[#C97B36]">TIGERS</span>
              </h1>
              <span className="text-[10px] font-mono text-[#C97B36] border border-[#C97B36]/30 px-2 py-0.5 rounded-full font-bold">
                STEWARDS CONSOLE
              </span>
            </div>
            <p className="text-xs text-gray-400 font-mono">Competitor Scrutineering & Financial Analytics</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#121724] border border-white/10 text-xs text-gray-300 font-mono">
            <Database className="w-4 h-4 text-emerald-400" />
            <span>
              Database Sync:{" "}
              {googleConfigured ? (
                <strong className="text-emerald-400">Cloud Synced</strong>
              ) : (
                <strong className="text-amber-400">Local Mode</strong>
              )}
            </span>
          </div>

          <button
            onClick={() => fetchAdminData()}
            className="p-2 rounded-lg bg-[#121724] border border-white/10 text-gray-300 hover:text-white transition"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            onClick={exportToCsv}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#121724] hover:bg-[#171e2e] border border-white/10 text-xs font-bold text-white transition font-mono"
          >
            <Download className="w-4 h-4 text-[#C97B36]" /> Export CSV
          </button>

          <button
            onClick={() => {
              sessionStorage.removeItem("tt_admin_pin");
              setIsAuthenticated(false);
            }}
            className="px-3 py-2 rounded-xl bg-[#0b0f17] border border-white/10 text-xs text-gray-400 hover:text-red-400 transition font-mono"
          >
            Lock
          </button>
        </div>
      </div>

      {actionMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            actionMsg.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
              : "bg-red-500/15 border-red-500/30 text-red-300"
          }`}
        >
          {actionMsg.type === "success" ? (
            <CheckCircle className="w-4 h-4" />
          ) : (
            <AlertTriangle className="w-4 h-4" />
          )}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {/* Analytics Stat Cards */}
      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-4 rounded-xl bg-[#121724] border border-white/10">
            <span className="text-[11px] font-semibold text-gray-400 uppercase font-mono">Total Entries</span>
            <p className="text-2xl font-black text-white mt-1 font-mono">{analytics.total}</p>
          </div>

          <div className="p-4 rounded-xl bg-[#121724] border border-amber-500/30">
            <span className="text-[11px] font-semibold text-amber-400 uppercase flex items-center gap-1 font-mono">
              <Clock className="w-3 h-3" /> Scrutiny Pending
            </span>
            <p className="text-2xl font-black text-amber-400 mt-1 font-mono">
              {analytics.byStatus.PENDING_VERIFICATION || 0}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#121724] border border-emerald-500/30">
            <span className="text-[11px] font-semibold text-emerald-400 uppercase flex items-center gap-1 font-mono">
              <CheckCircle className="w-3 h-3" /> Scrutiny Passed
            </span>
            <p className="text-2xl font-black text-emerald-400 mt-1 font-mono">
              {analytics.byStatus.APPROVED_PENDING_PAYMENT || 0}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#121724] border border-blue-500/30">
            <span className="text-[11px] font-semibold text-blue-400 uppercase flex items-center gap-1 font-mono">
              <CreditCard className="w-3 h-3" /> Verify Payment
            </span>
            <p className="text-2xl font-black text-blue-400 mt-1 font-mono">
              {analytics.byStatus.PAYMENT_PENDING_VERIFICATION || 0}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#121724] border border-[#C97B36]/40">
            <span className="text-[11px] font-semibold text-[#C97B36] uppercase flex items-center gap-1 font-mono">
              <ShieldCheck className="w-3 h-3" /> Confirmed Slots
            </span>
            <p className="text-2xl font-black text-[#C97B36] mt-1 font-mono">
              {analytics.byStatus.CONFIRMED || 0}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#121724] border border-white/10">
            <span className="text-[11px] font-semibold text-gray-400 uppercase font-mono">Total Revenue</span>
            <p className="text-2xl font-black text-[#C97B36] mt-1 font-mono">
              ₹{(analytics.totalRevenue || 0).toLocaleString()}
            </p>
          </div>
        </div>
      )}

      {/* Class & Medical Alerts */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-[#121724] border border-white/10 space-y-3">
            <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider font-mono">
              Championship Class Breakdown
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 bg-[#0b0f17] rounded-xl border border-white/10">
                <span className="text-xs text-gray-400 font-bold block font-mono">Class R1</span>
                <span className="text-xl font-black text-white font-mono">{analytics.byCategory.R1 || 0}</span>
              </div>
              <div className="p-3 bg-[#0b0f17] rounded-xl border border-white/10">
                <span className="text-xs text-gray-400 font-bold block font-mono">Class R2</span>
                <span className="text-xl font-black text-[#C97B36] font-mono">{analytics.byCategory.R2 || 0}</span>
              </div>
              <div className="p-3 bg-[#0b0f17] rounded-xl border border-white/10">
                <span className="text-xs text-gray-400 font-bold block font-mono">Class R3</span>
                <span className="text-xl font-black text-white font-mono">{analytics.byCategory.R3 || 0}</span>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#121724] border border-white/10 space-y-3">
            <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider font-mono">
              Fuel Type Distribution
            </h3>
            <div className="flex flex-wrap gap-2">
              {Object.entries(analytics.byFuelType || {}).map(([fuel, count]: [string, any]) => (
                <div
                  key={fuel}
                  className="px-3 py-1.5 rounded-lg bg-[#0b0f17] border border-white/10 text-xs flex items-center gap-2 font-mono"
                >
                  <span className="text-gray-400">{fuel}:</span>
                  <span className="font-bold text-white">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#121724] border border-red-500/20 space-y-2">
            <div className="flex items-center gap-2 text-red-400 text-xs font-bold uppercase tracking-wider font-mono">
              <HeartPulse className="w-4 h-4" /> Medical Scrutiny Flag
            </div>
            <p className="text-2xl font-black text-white font-mono">
              {analytics.medicalAlertsCount || 0}{" "}
              <span className="text-xs font-normal text-gray-400 font-sans">competitors with medical notes</span>
            </p>
            <p className="text-[11px] text-gray-400">
              Emergency medical crew must verify blood group records.
            </p>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5 sm:top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search competitor, ID, plate, or email..."
            className="w-full bg-[#121724] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 sm:py-2 text-base sm:text-xs text-white focus:outline-none focus:border-[#C97B36]"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#121724] border border-white/10 rounded-xl px-3 py-2.5 sm:py-2 text-xs text-gray-200 focus:outline-none focus:border-[#C97B36] font-mono"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_VERIFICATION">Pending Scrutiny</option>
            <option value="APPROVED_PENDING_PAYMENT">Approved (Pay Pending)</option>
            <option value="PAYMENT_PENDING_VERIFICATION">Payment Under Review</option>
            <option value="CONFIRMED">Confirmed Slots</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[#121724] border border-white/10 rounded-xl px-3 py-2.5 sm:py-2 text-xs text-gray-200 focus:outline-none focus:border-[#C97B36] font-mono"
          >
            <option value="ALL">All Classes</option>
            <option value="R1">Class R1</option>
            <option value="R2">Class R2</option>
            <option value="R3">Class R3</option>
          </select>
        </div>
      </div>

      {/* Competitors Table */}
      <div className="bg-[#121724] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0b0f17] border-b border-white/10 text-gray-400 uppercase font-mono font-semibold">
              <tr>
                <th className="px-4 py-3">ID & Date</th>
                <th className="px-4 py-3">Driver Profile</th>
                <th className="px-4 py-3">Vehicle & Class</th>
                <th className="px-4 py-3">Medical</th>
                <th className="px-4 py-3">Scrutiny Docs</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredRegistrations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-gray-500 font-mono">
                    No competitors found matching the filter.
                  </td>
                </tr>
              ) : (
                filteredRegistrations.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02] transition">
                    <td className="px-4 py-3 font-mono font-bold text-[#C97B36] whitespace-nowrap">
                      {r.id}
                      <span className="block text-[10px] text-gray-500 font-sans font-normal">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-bold text-white text-sm">{r.name}</p>
                      <p className="text-gray-400 text-[11px] font-mono">{r.email}</p>
                      <p className="text-gray-400 text-[11px] font-mono">{r.phone}</p>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="font-semibold text-white">{r.vehicleName}</span>
                        <span className="px-1.5 py-0.5 rounded bg-[#C97B36]/20 text-[#C97B36] font-mono font-bold text-[10px] border border-[#C97B36]/30">
                          {r.category}
                        </span>
                      </div>
                      <p className="font-mono text-gray-300 text-[11px] uppercase">
                        Plate: {r.vehiclePlateNumber}
                      </p>
                      <p className="text-gray-500 text-[10px]">
                        {r.fuelType} • {r.displacement}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <span className="inline-block px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-bold text-[10px] border border-red-500/30 mb-1">
                        Blood: {r.bloodGroup}
                      </span>
                      <p className="text-gray-400 text-[10px] truncate max-w-[140px] font-mono" title={r.emergencyContactNumber}>
                        Emerg: {r.emergencyContactNumber}
                      </p>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        {r.drivingLicenseFileUrl && (
                          <a
                            href={r.drivingLicenseFileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-gray-300 hover:text-[#C97B36]"
                          >
                            <ExternalLink className="w-3 h-3 text-[#C97B36]" />
                            License Doc
                          </a>
                        )}
                        {r.insuranceFileUrl && (
                          <a
                            href={r.insuranceFileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-gray-300 hover:text-[#C97B36]"
                          >
                            <ExternalLink className="w-3 h-3 text-[#C97B36]" />
                            Insurance Doc
                          </a>
                        )}
                        {r.paymentDetails?.paymentScreenshotUrl && (
                          <a
                            href={r.paymentDetails.paymentScreenshotUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Receipt Screenshot
                          </a>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.status === "PENDING_VERIFICATION" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono">
                          <Clock className="w-3 h-3" /> Scrutiny Pending
                        </span>
                      )}
                      {r.status === "APPROVED_PENDING_PAYMENT" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono">
                          <CheckCircle className="w-3 h-3" /> Scrutiny Passed
                        </span>
                      )}
                      {r.status === "PAYMENT_PENDING_VERIFICATION" && (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30 font-mono">
                            <Clock className="w-3 h-3" /> Pay Review
                          </span>
                          <span className="block font-mono text-[10px] text-gray-400 mt-0.5">
                            UTR: {r.paymentDetails?.utrNumber}
                          </span>
                        </div>
                      )}
                      {r.status === "CONFIRMED" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#C97B36]/20 text-[#C97B36] border border-[#C97B36]/40 font-mono">
                          <ShieldCheck className="w-3 h-3" /> Confirmed
                        </span>
                      )}
                      {r.status === "REJECTED" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30 font-mono">
                          <XCircle className="w-3 h-3" /> Rejected
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedRecord(r)}
                          className="p-1.5 rounded-lg bg-[#0b0f17] hover:bg-white/10 text-gray-300 hover:text-white"
                          title="View Full Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {r.status === "PENDING_VERIFICATION" && (
                          <>
                            <button
                              disabled={actionLoading}
                              onClick={() => handleAction("approve", r.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-[11px] shadow-sm flex items-center gap-1 font-mono disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" /> Approve
                            </button>
                            <button
                              disabled={actionLoading}
                              onClick={() => setRejectModalRecord(r)}
                              className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 font-semibold text-[11px] font-mono disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {r.status === "PAYMENT_PENDING_VERIFICATION" && (
                          <button
                            disabled={actionLoading}
                            onClick={() => handleAction("confirm_payment", r.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#C97B36] hover:bg-[#b86d2b] text-white font-extrabold text-[11px] shadow-sm flex items-center gap-1 font-mono disabled:opacity-50"
                          >
                            <CheckCircle className="w-3 h-3" /> Confirm Slot
                          </button>
                        )}

                        {r.status === "CONFIRMED" && (
                          <Link
                            href={`/pass/${r.id}`}
                            className="px-2.5 py-1 rounded-lg bg-[#0b0f17] border border-white/10 hover:border-[#C97B36] text-[#C97B36] font-semibold text-[11px] flex items-center gap-1 font-mono"
                          >
                            Pass <ArrowRight className="w-3 h-3" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* INSPECT MODAL */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#121724] border border-white/15 rounded-2xl sm:rounded-3xl max-w-2xl w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-white/10 pb-3">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                  Competitor Dossier: <span className="text-[#C97B36] font-mono">{selectedRecord.id}</span>
                </h2>
                <span className="text-xs text-gray-400 font-mono">Championship Class {selectedRecord.category}</span>
              </div>
              <button
                onClick={() => setSelectedRecord(null)}
                className="text-gray-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-gray-400 block font-semibold font-mono uppercase text-[10px]">Competitor:</span>
                <p className="text-white text-sm font-bold">{selectedRecord.name}</p>
                <p className="text-gray-300">Age: {selectedRecord.age} | Sex: {selectedRecord.sex}</p>
                <p className="text-gray-300">DOB: {selectedRecord.dob}</p>
                <p className="text-gray-300 font-mono">Email: {selectedRecord.email}</p>
                <p className="text-gray-300 font-mono">Phone: {selectedRecord.phone}</p>
              </div>

              <div className="space-y-1">
                <span className="text-gray-400 block font-semibold font-mono uppercase text-[10px]">Vehicle Scrutiny:</span>
                <p className="text-white text-sm font-bold">{selectedRecord.vehicleName}</p>
                <p className="font-mono text-[#C97B36] font-bold uppercase">
                  Plate: {selectedRecord.vehiclePlateNumber}
                </p>
                <p className="text-gray-300">Displacement: {selectedRecord.displacement}</p>
                <p className="text-gray-300">Fuel: {selectedRecord.fuelType}</p>
                <p className="text-gray-300">Category: Class {selectedRecord.category}</p>
              </div>
            </div>

            <div className="p-3 bg-[#0b0f17] rounded-xl border border-white/10 text-xs space-y-1">
              <span className="font-bold text-red-400 uppercase font-mono text-[10px]">Emergency & Medical Readiness</span>
              <p className="text-white">Blood Group: <strong className="text-red-400">{selectedRecord.bloodGroup}</strong></p>
              <p className="text-gray-300">
                Emergency: {selectedRecord.emergencyContactName} ({selectedRecord.emergencyContactRelation}) —{" "}
                <span className="font-mono text-[#C97B36] font-bold">{selectedRecord.emergencyContactNumber}</span>
              </p>
              <p className="text-gray-300">Medical Conditions: {selectedRecord.medicalIssues || "None"}</p>
              <p className="text-gray-300">Medications: {selectedRecord.medication || "None"}</p>
            </div>

            <div className="p-3 bg-[#0b0f17] rounded-xl border border-white/10 text-xs space-y-2">
              <span className="font-bold text-[#C97B36] uppercase font-mono text-[10px]">Submitted Scrutineering Documents</span>
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <span>Driving License ({selectedRecord.drivingLicenseNumber}):</span>
                  {selectedRecord.drivingLicenseFileUrl ? (
                    <a
                      href={selectedRecord.drivingLicenseFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#C97B36] hover:underline flex items-center gap-1 font-semibold"
                    >
                      <ExternalLink className="w-3 h-3" /> View Document
                    </a>
                  ) : (
                    <span className="text-gray-500">Not provided</span>
                  )}
                </div>

                <div className="flex justify-between items-center">
                  <span>Insurance Policy ({selectedRecord.insurancePolicyNumber}):</span>
                  {selectedRecord.insuranceFileUrl ? (
                    <a
                      href={selectedRecord.insuranceFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#C97B36] hover:underline flex items-center gap-1 font-semibold"
                    >
                      <ExternalLink className="w-3 h-3" /> View Document
                    </a>
                  ) : (
                    <span className="text-gray-500">Not provided</span>
                  )}
                </div>

                {selectedRecord.paymentDetails?.paymentScreenshotUrl && (
                  <div className="flex justify-between items-center">
                    <span>Payment Screenshot (UTR {selectedRecord.paymentDetails.utrNumber}):</span>
                    <a
                      href={selectedRecord.paymentDetails.paymentScreenshotUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                    >
                      <ExternalLink className="w-3 h-3" /> Open Receipt
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
              <button
                onClick={() => setSelectedRecord(null)}
                className="px-4 py-2 rounded-xl bg-[#0b0f17] text-gray-300 text-xs font-semibold hover:bg-white/5"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectModalRecord && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#121724] border border-red-500/40 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-400" /> Reject Scrutineering ({rejectModalRecord.id})
            </h3>
            <p className="text-xs text-gray-400">
              Please enter the reason for rejection (this will be displayed to the competitor on their status tracking page):
            </p>

            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Driving license copy is blurred, insurance policy is expired, etc."
              className="w-full bg-[#0b0f17] border border-white/10 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-red-400"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setRejectModalRecord(null);
                  setRejectionReason("");
                }}
                className="px-4 py-2 rounded-lg bg-[#0b0f17] text-gray-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => handleAction("reject", rejectModalRecord.id, rejectionReason)}
                disabled={actionLoading || !rejectionReason.trim()}
                className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-black text-xs font-bold disabled:opacity-50"
              >
                {actionLoading ? "Rejecting..." : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
