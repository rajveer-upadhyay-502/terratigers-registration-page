"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag, CheckCircle2, Lock, Menu, X } from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Registration", icon: Flag },
    { href: "/status", label: "Check Status & Pay", icon: CheckCircle2 },
    { href: "/admin", label: "Stewards Portal", icon: Lock },
  ];

  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-[#0b0f17]/95 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-18 py-2 sm:py-3">
          {/* Logo & Brand */}
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center space-x-2.5 sm:space-x-3.5 group min-w-0"
          >
            <div className="relative w-9 h-9 sm:w-11 sm:h-11 flex-shrink-0 rounded-xl overflow-hidden bg-black/40 border border-white/10 p-1 group-hover:border-[#C97B36]/50 transition-colors">
              <img
                src="/terra_tigers_logo.png"
                alt="Terra Tigers Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-lg sm:text-2xl font-extrabold tracking-tight text-white uppercase leading-none whitespace-nowrap">
                  TERRA <span className="text-[#C97B36]">TIGERS</span>
                </span>
                <span className="text-[9px] sm:text-[10px] font-mono text-[#C97B36] border border-[#C97B36]/30 px-1.5 sm:px-2 py-0.5 rounded-full font-bold whitespace-nowrap">
                  ESTD 2006
                </span>
              </div>
              <p className="text-[9px] sm:text-[10px] text-gray-400 font-mono tracking-wider uppercase mt-0.5 sm:mt-1 truncate max-w-[200px] sm:max-w-none">
                Official Scrutineering Portal
              </p>
            </div>
          </Link>

          {/* Desktop Nav Links (Visible on md and above) */}
          <nav className="hidden md:flex items-center space-x-2 sm:space-x-3 flex-shrink-0">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-[#C97B36] text-white shadow-lg shadow-[#C97B36]/25"
                      : "bg-white/5 text-gray-300 hover:text-white hover:bg-white/10 border border-white/10 hover:border-[#C97B36]/40"
                  }`}
                >
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? "text-white" : "text-[#C97B36]"}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10 focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-[#C97B36]" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 py-3 space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                    isActive
                      ? "bg-[#C97B36] text-white shadow-md shadow-[#C97B36]/25"
                      : "bg-white/5 text-gray-300 hover:text-white hover:bg-white/10 border border-white/10"
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-[#C97B36]"}`} />
                    <span>{item.label}</span>
                  </div>
                  {isActive && (
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-black/20 text-white">
                      Current
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
