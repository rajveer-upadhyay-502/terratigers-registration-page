"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Printer,
  ArrowLeft,
  HeartPulse,
  Car,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { RegistrationRecord } from "@/types";

export default function PassPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [loading, setLoading] = useState<boolean>(true);
  const [record, setRecord] = useState<RegistrationRecord | null>(null);
  const [qrCodeData, setQrCodeData] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    if (!id) return;

    const loadPass = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/status?id=${encodeURIComponent(id)}`);
        const data = await res.json();

        if (!res.ok || !data.registration) {
          throw new Error(data.error || "Pass not found.");
        }

        setRecord(data.registration);

        const qrContent = JSON.stringify({
          id: data.registration.id,
          name: data.registration.name,
          category: data.registration.category,
          plate: data.registration.vehiclePlateNumber,
          bloodGroup: data.registration.bloodGroup,
          status: data.registration.status,
        });

        const qrUrl = await QRCode.toDataURL(qrContent, {
          width: 250,
          margin: 1,
          color: {
            dark: "#0b0f17",
            light: "#FFFFFF",
          },
        });
        setQrCodeData(qrUrl);
      } catch (err: any) {
        setErrorMsg(err.message || "Failed to load pass.");
      } finally {
        setLoading(false);
      }
    };

    loadPass();
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-xl mx-auto py-24 text-center text-gray-400 font-mono text-xs">
        Generating official competitor pass...
      </div>
    );
  }

  if (errorMsg || !record) {
    return (
      <div className="max-w-md mx-auto py-24 text-center px-4">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <h1 className="text-xl font-bold text-white mb-2">Pass Not Found</h1>
        <p className="text-sm text-gray-400 mb-6">{errorMsg || "Unable to retrieve registration record."}</p>
        <Link
          href="/status"
          className="px-5 py-2.5 rounded-xl bg-white/10 text-gray-200 text-sm font-semibold hover:bg-white/15"
        >
          Back to Status Search
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
      {/* Action controls */}
      <div className="flex items-center justify-between mb-6 print:hidden">
        <Link
          href={`/status?id=${record.id}`}
          className="inline-flex items-center gap-2 text-xs font-semibold text-gray-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Status
        </Link>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#121724] hover:bg-[#171e2e] border border-white/10 text-xs font-bold text-white transition font-mono"
        >
          <Printer className="w-4 h-4 text-[#C97B36]" /> Print / Save PDF
        </button>
      </div>

      {/* Official Pass Badge Container */}
      <div className="bg-[#121724] border-2 border-[#C97B36]/60 rounded-2xl sm:rounded-3xl p-4 sm:p-8 md:p-10 shadow-2xl relative overflow-hidden print:border-black print:text-black print:bg-white print:p-4">
        {/* Decorative Stripe */}
        <div className="absolute top-0 left-0 right-0 h-2 bg-[#C97B36]" />

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-white/10 pb-4 sm:pb-6 print:border-gray-300">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-black/40 border border-white/10 p-1.5 flex items-center justify-center flex-shrink-0">
              <img
                src="/terra_tigers_logo.png"
                alt="Terra Tigers Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <span className="text-lg sm:text-2xl font-black text-white uppercase tracking-wider print:text-black flex items-center gap-1.5 sm:gap-2">
                TERRA <span className="text-[#C97B36]">TIGERS</span>
                <span className="text-[10px] sm:text-xs px-2 py-0.5 rounded bg-[#C97B36]/20 text-[#C97B36] font-bold border border-[#C97B36]/30 print:border-black print:text-black font-mono">
                  ESTD 2006
                </span>
              </span>
              <p className="text-[10px] sm:text-[11px] text-gray-400 uppercase tracking-widest font-mono font-semibold print:text-gray-600">
                Official Scrutineering Competitor Pass
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-[9px] sm:text-[10px] text-gray-400 uppercase font-mono font-bold tracking-wider block print:text-gray-600">
              Registration Number
            </span>
            <span className="text-lg sm:text-xl font-black font-mono text-[#C97B36] print:text-black">
              {record.id}
            </span>
          </div>
        </div>

        {/* Body Content */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 my-6 items-center">
          {/* Driver Info */}
          <div className="md:col-span-2 space-y-4">
            <div>
              <span className="text-[10px] uppercase font-mono font-bold tracking-widest text-[#C97B36] print:text-black">
                Driver & Competitor
              </span>
              <h2 className="text-xl sm:text-3xl font-black text-white uppercase mt-0.5 print:text-black">
                {record.name}
              </h2>
              <div className="flex flex-wrap gap-2 text-xs text-gray-300 mt-2 print:text-gray-700 font-mono">
                <span>Age: <strong>{record.age}</strong></span>
                <span>•</span>
                <span>Sex: <strong>{record.sex}</strong></span>
                <span>•</span>
                <span>Phone: <strong>{record.phone}</strong></span>
              </div>
            </div>

            {/* Vehicle & Class Badge */}
            <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-[#0b0f17] border border-white/10 print:border-gray-300 print:bg-gray-50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-400 uppercase print:text-gray-600 flex items-center gap-1.5 font-mono">
                  <Car className="w-4 h-4 text-[#C97B36]" /> Vehicle & Class
                </span>
                <span className="px-2.5 py-0.5 rounded bg-[#C97B36] text-white font-black text-xs uppercase font-mono">
                  Class {record.category}
                </span>
              </div>
              <p className="text-base sm:text-lg font-bold text-white print:text-black">{record.vehicleName}</p>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                <span className="text-[#C97B36] font-bold print:text-black">
                  Plate: {record.vehiclePlateNumber}
                </span>
                <span className="text-gray-400 print:text-gray-600">
                  {record.fuelType} • {record.displacement}
                </span>
              </div>
            </div>

            {/* Medical Readiness Badge */}
            <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-red-500/10 border border-red-500/30 print:border-red-300 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-red-400 uppercase flex items-center gap-1.5 print:text-red-700 font-mono">
                  <HeartPulse className="w-4 h-4" /> Medical Safety Flag
                </span>
                <span className="px-2 py-0.5 rounded bg-red-500 text-white font-extrabold text-xs font-mono">
                  Blood Group: {record.bloodGroup}
                </span>
              </div>
              <p className="text-xs text-gray-300 print:text-gray-700">
                Emergency Contact: <strong>{record.emergencyContactName} ({record.emergencyContactRelation})</strong> —{" "}
                <span className="font-mono font-bold text-[#C97B36] print:text-black">
                  {record.emergencyContactNumber}
                </span>
              </p>
            </div>
          </div>

          {/* Gate Check-in QR Code */}
          <div className="flex flex-col items-center justify-center p-4 bg-white rounded-2xl text-center shadow-lg border border-gray-200 max-w-xs mx-auto w-full">
            {qrCodeData ? (
              <img
                src={qrCodeData}
                alt="Gate Pass QR"
                className="w-36 h-36 sm:w-44 sm:h-44 object-contain rounded"
              />
            ) : (
              <div className="w-36 h-36 sm:w-44 sm:h-44 bg-gray-200 flex items-center justify-center text-xs text-gray-500">
                QR Loading
              </div>
            )}
            <span className="text-[10px] font-black tracking-widest uppercase text-gray-800 mt-2 font-mono">
              Track Scrutiny QR
            </span>
            <span className="text-[9px] font-mono text-gray-500">{record.id}</span>
          </div>
        </div>

        {/* Footer info & Status tag */}
        <div className="border-t border-white/10 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400 print:border-gray-300 print:text-gray-600">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#C97B36]/20 text-[#C97B36] font-bold border border-[#C97B36]/40 font-mono print:border-black print:text-black">
              <CheckCircle2 className="w-3.5 h-3.5" />
              STATUS: {record.status}
            </span>
            {record.paymentDetails?.utrNumber && (
              <span className="font-mono text-[11px] text-gray-400">
                UTR: {record.paymentDetails.utrNumber}
              </span>
            )}
          </div>

          <p className="text-[11px] text-gray-500 font-mono">
            Present this physical or digital pass at the paddock entrance on race day.
          </p>
        </div>
      </div>
    </div>
  );
}
