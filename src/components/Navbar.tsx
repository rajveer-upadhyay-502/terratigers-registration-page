"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Flag, CheckCircle2, Lock } from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();

  const navLinks = [
    { href: "/", label: "Registration", icon: Flag },
    { href: "/status", label: "Check Status & Pay", icon: CheckCircle2 },
    { href: "/admin", label: "Stewards Portal", icon: Lock },
  ];

  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-[#0b0f17]/95 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18 py-3">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center space-x-3.5 group">
            <div className="relative w-11 h-11 flex-shrink-0 rounded-xl overflow-hidden bg-black/40 border border-white/10 p-1 group-hover:border-[#C97B36]/50 transition-colors">
              <img
                src="/terra_tigers_logo.png"
                alt="Terra Tigers Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white uppercase leading-none">
                  TERRA <span className="text-[#C97B36]">TIGERS</span>
                </span>
                <span className="text-[10px] font-mono text-[#C97B36] border border-[#C97B36]/30 px-2 py-0.5 rounded-full font-bold">
                  ESTD 2006
                </span>
              </div>
              <p className="text-[10px] text-gray-400 font-mono tracking-wider uppercase mt-1">
                Official Scrutineering & Competitor Portal
              </p>
            </div>
          </Link>

          {/* Nav Links */}
          <nav className="flex items-center space-x-2 sm:space-x-3">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                    isActive
                      ? "bg-[#C97B36] text-white shadow-lg shadow-[#C97B36]/25"
                      : "bg-white/5 text-gray-300 hover:text-white hover:bg-white/10 border border-white/10 hover:border-[#C97B36]/40"
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#C97B36] group-hover:text-white" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
