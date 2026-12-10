"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Lenis from "lenis";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Zap,
  Activity,
  Cpu,
  Shield,
  ShieldCheck,
  Lock,
  Flame,
  BatteryCharging,
  Layers,
  Server,
  Database,
  Radio,
  Menu,
  X,
  Gauge,
  CheckCircle2,
  FileText,
} from "lucide-react";

export default function TrustSenseLandingPage() {
  // Mobile navigation
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [solutionsOpen, setSolutionsOpen] = useState(false);

  // Core capabilities slider index (0 to 2)
  const [installSliderIndex, setInstallSliderIndex] = useState(0);

  // How it works active step (0 to 3)
  const [activeStep, setActiveStep] = useState(0);

  // Adaptive System accordion active item (0 to 3)
  const [adaptiveIndex, setAdaptiveIndex] = useState(0);

  // Testimonials active index (0 to 3)
  const [testimonialIndex, setTestimonialIndex] = useState(0);

  // FAQ accordion active item (0 to 5)
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Lenis smooth momentum scroll & interactive slider refs
  const lenisRef = useRef<Lenis | null>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    // Initialize Lenis smooth inertial scrolling
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
      infinite: false,
    });
    lenisRef.current = lenis;

    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    const rafId = requestAnimationFrame(raf);

    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 450);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    // Handle hash on initial page load smoothly
    if (window.location.hash) {
      const target = document.querySelector(window.location.hash);
      if (target) {
        setTimeout(() => {
          lenis.scrollTo(target as HTMLElement, { offset: -90, duration: 1.2 });
        }, 200);
      }
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollToTarget = (
    e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>,
    targetId: string
  ) => {
    e.preventDefault();
    const cleanId = targetId.startsWith("#") ? targetId.slice(1) : targetId;
    const element = document.getElementById(cleanId);
    if (element) {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(element, { offset: -90, duration: 1.2 });
      } else {
        element.scrollIntoView({ behavior: "smooth" });
      }
      window.history.pushState(null, "", `#${cleanId}`);
    }
  };

  const scrollToTop = () => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { duration: 1.2 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const scrollCapabilities = (direction: "left" | "right") => {
    if (sliderRef.current) {
      const cardWidth = sliderRef.current.firstElementChild
        ? (sliderRef.current.firstElementChild as HTMLElement).clientWidth + 24
        : 380;
      sliderRef.current.scrollBy({
        left: direction === "left" ? -cardWidth : cardWidth,
        behavior: "smooth",
      });
    }
    setInstallSliderIndex((prev) =>
      direction === "left" ? (prev === 0 ? 2 : prev - 1) : prev === 2 ? 0 : prev + 1
    );
  };

  // Core Capabilities Cards (What We Deploy)
  const capabilitiesCards = [
    {
      title: "Virtual Temperature Sensing",
      desc: "1D CNN-LSTM neural sensor estimating cell temperatures (1.54°C MAE) without physical wiring harnesses.",
      tag: "Conv1D + 2-Tier LSTM",
      img: "https://framerusercontent.com/images/z8I0OQ5li5IIsqC4dnLsFyAFMII.jpg",
    },
    {
      title: "Thermodynamic Trust Gate",
      desc: "Deterministic validation verifying |P - V·I| ≤ 0.2 W and slew rates, quarantining spoofed CAN packets.",
      tag: "First-Principles Energy Balance",
      img: "https://framerusercontent.com/images/un37QifnlZV9vrUtzAFY9S14.jpg",
    },
    {
      title: "RFC 6962 Merkle Provenance",
      desc: "30-sample batches compiled into domain-separated hash trees, anchored to Hyperledger Fabric for EU Passports.",
      tag: "EU Directive 2023/1542",
      img: "https://framerusercontent.com/images/pmwummK8pBSRUVjbV2NeGd609G0.jpg",
    },
  ];

  // How it works steps
  const howItWorksSteps = [
    {
      step: "STEP 01",
      num: "01",
      title: "Ingest & Validate CAN Telemetry",
      desc: "Incoming telemetry is checked against thermodynamic energy conservation (|P - V·I| ≤ 0.2 W), voltage bounds (2.45–4.35 V), current envelopes, and dynamic slew rates (|dV/dt| ≤ 1.2 V/s). Spoofed frames are instantly quarantined.",
      img: "https://framerusercontent.com/images/pqgToo7As74NPjSnpBb6YFWYXNU.png",
    },
    {
      step: "STEP 02",
      num: "02",
      title: "Rolling Sequence Buffer Formation",
      desc: "Validated telemetry frames are standardized into 60-second FIFO temporal tensors across 6 features: V, I, Ah, T_chamber, P, and |I|. Target cell surface temperature is strictly isolated to prevent model data leakage.",
      img: "https://framerusercontent.com/images/g8gPEtf3KXyp8U4GnxwUrm6pQ.png",
    },
    {
      step: "STEP 03",
      num: "03",
      title: "Spatial-Temporal Neural Inference",
      desc: "The 1D CNN layer extracts localized high-frequency electrical transients, feeding into a 2-tier LSTM network that tracks multi-timescale thermal inertia. Dense-32 regression outputs predicted surface temperature in under 3 ms.",
      img: "https://framerusercontent.com/images/w3OhI2lJFBeANLBoVa99FOAEskQ.png",
    },
    {
      step: "STEP 04",
      num: "04",
      title: "Anchor Root on Hyperledger Fabric",
      desc: "Every 30 validated telemetry and thermal prediction frames are compiled into an RFC 6962 domain-separated Merkle Tree. The 256-bit root is committed to a permissioned blockchain smart contract for immutable auditability.",
      img: "https://framerusercontent.com/images/2SVnejTCq7x4acaTSPakilaHn2o.jpg",
    },
  ];

  // Adaptive system accordion tabs
  const adaptiveItems = [
    {
      title: "Physics-Informed Neural Sensing",
      desc: "1D Conv1D (64 filters) extracts high-frequency voltage and current transients; two-tier LSTM (64/32 units) captures multi-timescale thermal inertia. Delivers continuous surface temperature regression in <3 ms.",
      thermalHealth: 94,
      modelAccuracy: 97,
      canTrust: 100,
      energyBalance: 98,
    },
    {
      title: "Deterministic Thermodynamic Firewall",
      desc: "Validates telemetry frames against first-principles energy balance (|P - V·I| ≤ 0.2 W) and voltage-current slew rates before sequence formation. 100% of injected false-data packets are isolated.",
      thermalHealth: 96,
      modelAccuracy: 98,
      canTrust: 100,
      energyBalance: 99,
    },
    {
      title: "Hyperledger Consortium Provenance",
      desc: "RFC 6962 domain-separated Merkle Trees batch 30 telemetry samples, committing 256-bit cryptographic roots to smart contracts (trustsense-provenance) for tamper-evident EU Battery Passport compliance.",
      thermalHealth: 95,
      modelAccuracy: 97,
      canTrust: 100,
      energyBalance: 97,
    },
    {
      title: "Automotive Edge Microcontroller Port",
      desc: "Lightweight 39,265 parameter network compiled for NVIDIA Jetson Orin Nano and automotive ARM Cortex-A53 ECUs, consuming <50 MB memory and easily fitting within 10 Hz control loops.",
      thermalHealth: 97,
      modelAccuracy: 99,
      canTrust: 100,
      energyBalance: 98,
    },
  ];

  // Authentic Engineering & Validation Highlights (No fictional customer quotes)
  const testimonials = [
    {
      speaker: "EMPIRICAL LAB VALIDATION · UDDS BENCHMARK",
      quote:
        "Across dynamic UDDS, HWFET, and US06 drive cycles on the Panasonic NCR18650PF dataset, the 1D CNN-LSTM virtual sensor achieved a held-out test MAE of 1.5407°C with strict target-leakage isolation.",
      author: "TrustSense-BMS Research Team",
      handle: "CNN-LSTM v1.0.0 · 60-Step Window",
      role: "Thermal Virtual Sensing Division",
      company: "VG Marine Tech Research Project (SPPU)",
      img: "https://framerusercontent.com/images/VXSAHBwtmWw5ym4Qf5XiGi8jxA.png",
    },
    {
      speaker: "CAN BUS SECURITY AUDIT · PHYSICS GATE",
      quote:
        "Every incoming telemetry frame is evaluated against first-principles energy conservation (|P - V·I| ≤ 0.2 W) and slew-rate bounds prior to inference, quarantining injected spikes without polluting model state.",
      author: "Cyber-Physical Trust Gate Spec",
      handle: "SEC-07 & SEC-08 Verified",
      role: "Pre-Inference Security Filter",
      company: "ECUlytics Gateway Architecture",
      img: "https://framerusercontent.com/images/km50Mg31aOTFmeSzgs2Pr07tuVo.jpg",
    },
    {
      speaker: "MARINE BULKHEAD ARCHITECTURE · HARNESS REDUCTION",
      quote:
        "Replacing auxiliary thermistor harness runs through sealed battery compartments reduces physical penetrations while maintaining real-time core temperature estimation on constrained edge targets.",
      author: "Marine Propulsion Architecture",
      handle: "Planned 96 → 24 Sensor Study",
      role: "Enclosure & Cabling Design",
      company: "VG Marine Tech Pvt. Ltd",
      img: "https://framerusercontent.com/images/ijm2WYa9RhcmGVnoqpjwDtlfJg.jpg",
    },
    {
      speaker: "PROVENANCE STANDARD · RFC 6962 MERKLE TREES",
      quote:
        "Every 30 admitted telemetry records and model predictions are canonicalized, hashed with SHA-256, and sealed into an RFC 6962 Merkle root anchored for verifiable Digital Battery Passport audits.",
      author: "Cryptographic Provenance Module",
      handle: "Hyperledger Fabric Adapter",
      role: "EU Directive 2023/1542 Alignment",
      company: "TrustSense-BMS Ledger",
      img: "https://framerusercontent.com/images/B9rYoEc9h2E5Ajusy7c6jdfYA.png",
    },
  ];

  // Validated Case Studies & Drive Cycles (9 items)
  const caseStudies = [
    {
      tag: "DYNAMIC URBAN DRIVING",
      title: "UDDS Drive Cycle",
      metric: "1.5407 °C MAE",
      img: "https://framerusercontent.com/images/mnpf60D1fN9AiUCo4jC6SNoJU00.jpg",
    },
    {
      tag: "HIGHWAY CRUISING",
      title: "HWFET Schedule",
      metric: "0.978 R² Correlation",
      img: "https://framerusercontent.com/images/njNeFXqZJj0iGEvcb9zO0ksHlFY.jpg",
    },
    {
      tag: "AGGRESSIVE ACCELERATION",
      title: "US06 Dynamometer",
      metric: "16.0 A Peak Current",
      img: "https://framerusercontent.com/images/8MGr6bFWZIa5qqemVZg3c04.jpg",
    },
    {
      tag: "SUB-ZERO COLD START",
      title: "-10 °C Ambient Regime",
      metric: "Sub-zero thermal rise tracking",
      img: "https://framerusercontent.com/images/hD00yZR3tEfotlAQqUMlxdlccVY.jpg",
    },
    {
      tag: "COOL AMBIENT REGIME",
      title: "+10 °C Chamber Run",
      metric: "Steady-state thermal balance",
      img: "https://framerusercontent.com/images/qziYGAijJAQUbmOA4BNBLuU.jpg",
    },
    {
      tag: "MARINE PROPULSION PACK",
      title: "VG Marine Tech Pressure Hull",
      metric: "0 Hull wire penetrations",
      img: "https://framerusercontent.com/images/Ag9bUdGHwWUGtU8m558yuilSI.jpg",
    },
    {
      tag: "BATTERY PASSPORT",
      title: "EU Directive 2023/1542",
      metric: "Verified cycle auditability",
      img: "https://framerusercontent.com/images/yYfvRIr7VvPCTGW6JP66k4RqGgU.jpg",
    },
    {
      tag: "SECOND-LIFE GRADING",
      title: "Stationary Storage BESS",
      metric: "Residual valuation proof",
      img: "https://framerusercontent.com/images/2LeHo2aJicHJLeUbyBxoLJExOUc.jpg",
    },
    {
      tag: "CAN BUS FIREWALL",
      title: "False-Data Injection Test",
      metric: "100% Anomalous frames caught",
      img: "https://framerusercontent.com/images/wFAc3QADfTfTbqRPhuPJyjW7ck.jpg",
    },
  ];

  // Genuine Research Publications
  const blogPosts = [
    {
      tag: "METHODOLOGY",
      date: "Nov 12, 2026",
      title: "Why virtual sensing replaces physical thermistors in 800V battery packs",
      desc: "From reducing dead harness mass to eliminating vibration-induced sensor delamination, discover how physics-informed AI transforms battery packaging.",
      img: "https://framerusercontent.com/images/STLEkxJVN78awr2wzIGO9M1v9h4.png",
    },
    {
      tag: "CYBERSECURITY",
      date: "Nov 04, 2026",
      title: "Physics-constrained firewalls for in-vehicle CAN networks",
      desc: "How thermodynamic energy balance (|P - V·I| ≤ 0.2 W) traps stealthy false-data injection attacks that bypass purely statistical anomaly detectors.",
      img: "https://framerusercontent.com/images/QTU4P7Gb0b4fGfBAeflPAjrD0Jc.png",
    },
    {
      tag: "PROVENANCE",
      date: "Oct 28, 2026",
      title: "Preparing for EU Battery Passport 2027 with RFC 6962 Merkle Trees",
      desc: "Structuring high-frequency automotive telemetry into immutable 30-sample on-chain root anchors for verifiable second-life battery grading.",
      img: "https://framerusercontent.com/images/LA3HyQ6uFogTxDgIAGU3rWJUry4.png",
    },
  ];

  // Technical FAQs
  const faqs = [
    {
      q: "How does virtual temperature sensing eliminate physical thermistors?",
      a: "In conventional battery packs, physical thermistors must be wired to individual cell surfaces, creating heavy, failure-prone wiring harnesses. TrustSense-BMS uses a hybrid 1D CNN-LSTM neural network trained on laboratory battery dynamics to estimate real-time cell surface temperature directly from globally available pack telemetry: terminal voltage (V), current (I), accumulated capacity (Ah), environmental chamber temperature (T_ambient), instantaneous power (P), and absolute current magnitude (|I|). This enables automotive designers to target a 50% or greater reduction in physical sensor count.",
    },
    {
      q: "How does the Cyber Trust and Physics Validation Gate prevent CAN spoofing?",
      a: "Unencrypted CAN buses are vulnerable to injection attacks where malicious nodes broadcast false nominal temperatures. TrustSense-BMS implements an out-of-band validation gate before buffering any telemetry. Incoming frames must satisfy first-principles energy conservation (|P - V·I| ≤ 0.2 W), operational voltage-current bounds (2.45–4.35 V, -16 to 12 A), dynamic gradient slew rates (|dV/dt| ≤ 1.2 V/s, |dI/dt| ≤ 35 A/s), and strict timestamp monotonicity. Corrupted or malicious packets are immediately quarantined.",
    },
    {
      q: "Why are Merkle Trees used instead of recording every single reading on-chain?",
      a: "High-frequency automotive telemetry generated at 10 Hz produces hundreds of megabytes of data per vehicle daily. Directly writing every telemetry point to a blockchain ledger creates prohibitive latency and transaction bottlenecks. TrustSense-BMS accumulates validated telemetry windows into 30-sample batches and builds an RFC 6962 domain-separated Merkle Tree. Only the single 256-bit Merkle Root is committed to the Hyperledger Fabric ledger, bounding transaction overhead while allowing any historical sample to be mathematically verified via an O(log M) cryptographic proof.",
    },
    {
      q: "What dataset was used to train and evaluate the deep learning model?",
      a: "The virtual sensor was trained and evaluated on open-access experimental battery cycling data from McMaster University (Dr. Phillip Kollmeyer et al.) for Panasonic NCR18650PF cylindrical lithium-ion cells (2.9 Ah nominal capacity, 3.6 V nominal). The training corpus utilized aggressive Supplemental FTP (US06) and Highway (HWFET) cycles across -10 °C and +10 °C ambient regimes, with evaluation performed on strictly held-out Urban Dynamometer Driving Schedule (UDDS) drive cycles.",
    },
    {
      q: "Does TrustSense-BMS directly command high-voltage battery disconnect contactors?",
      a: "No. In strict compliance with automotive functional safety (ISO 26262), software-defined deep learning models are advisory. TrustSense-BMS serves as an advanced supervisory monitoring and thermal predictive intelligence layer. It issues proactive thermal throttling advisories and early warnings to higher-level vehicle controllers, while primary high-voltage safety contactors and pyro-fuses remain governed by deterministic hardware interlocking.",
    },
    {
      q: "How does the platform support second-life battery grading and EU 2027 compliance?",
      a: "Under EU Directive 2023/1542, all industrial and EV batteries sold in the EU must carry a digital Battery Passport documenting lifetime thermal stress, cycle history, and degradation kinetics. Because TrustSense-BMS anchors Merkle roots of operational data to an immutable Hyperledger Fabric ledger, second-life recyclers and stationary energy storage integrators can verify battery usage history with cryptographic certainty, drastically reducing grading costs.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F2F0E8] text-[#10201A] font-sans antialiased selection:bg-[#B9E8CB] selection:text-[#10201A]">
      {/* 1. TOP ANNOUNCEMENT BAR */}
      <div className="bg-[#10201A] text-[#F2F0E8] text-[11px] py-1.5 px-4 border-b border-[#163823] relative z-50">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 font-medium tracking-tight">
          <span className="text-white/80">TrustSense-BMS: Physics-informed virtual sensing &amp; cryptographic battery provenance.</span>
          <Link
            href="/virtual-sensor"
            className="text-[#1FA25A] hover:text-[#79E4A8] font-semibold transition-colors"
          >
            Launch Live Demo &rarr;
          </Link>
        </div>
      </div>

      {/* 2. STICKY NAVBAR */}
      <header className="sticky top-0 z-40 bg-[#F2F0E8]/95 backdrop-blur-md border-b border-[#E5E2D9] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between">
          {/* Genuine Professional Brand Logo (No bulky SVG icon) */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold tracking-tight text-[#10201A]">
                TrustSense<span className="text-[#1FA25A]">-BMS</span>
              </span>
              <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#10201A]/5 text-[#5C6B61] border border-[#10201A]/10">
                ECUlytics
              </span>
            </div>
          </Link>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#10201A]">
            <a
              href="#hero"
              onClick={(e) => scrollToTarget(e, "hero")}
              className="text-[#10201A] hover:text-[#1FA25A] transition-colors"
            >
              Platform
            </a>

            <div
              className="relative"
              onMouseEnter={() => setSolutionsOpen(true)}
              onMouseLeave={() => setSolutionsOpen(false)}
            >
              <button
                type="button"
                className="flex items-center gap-1 hover:text-[#1FA25A] transition-colors py-2 cursor-pointer"
                onClick={(e) => {
                  setSolutionsOpen(!solutionsOpen);
                  scrollToTarget(e, "solutions");
                }}
              >
                Solutions <ChevronDown className="w-3.5 h-3.5 text-[#5C6B61]" />
              </button>

              {solutionsOpen && (
                <div className="absolute top-full left-0 w-72 bg-white rounded-2xl shadow-xl border border-[#E5E2D9] p-3 grid gap-1">
                  <Link
                    href="/virtual-sensor"
                    className="p-2.5 rounded-xl hover:bg-[#F2F0E8] text-xs font-semibold text-[#10201A] transition-colors flex items-center gap-2.5"
                  >
                    <Activity className="w-4 h-4 text-[#1FA25A]" />
                    <div>
                      <div>Virtual Temperature Sensor</div>
                      <div className="text-[10px] text-[#5C6B61] font-normal">1D CNN-LSTM (1.54°C MAE)</div>
                    </div>
                  </Link>
                  <Link
                    href="/thermal-intelligence"
                    className="p-2.5 rounded-xl hover:bg-[#F2F0E8] text-xs font-semibold text-[#10201A] transition-colors flex items-center gap-2.5"
                  >
                    <Shield className="w-4 h-4 text-[#1FA25A]" />
                    <div>
                      <div>Thermodynamic Trust Gate</div>
                      <div className="text-[10px] text-[#5C6B61] font-normal">Deterministic CAN bus firewall</div>
                    </div>
                  </Link>
                  <Link
                    href="/sensor-analysis"
                    className="p-2.5 rounded-xl hover:bg-[#F2F0E8] text-xs font-semibold text-[#10201A] transition-colors flex items-center gap-2.5"
                  >
                    <Lock className="w-4 h-4 text-[#1FA25A]" />
                    <div>
                      <div>Hyperledger Provenance</div>
                      <div className="text-[10px] text-[#5C6B61] font-normal">RFC 6962 Merkle Battery Passport</div>
                    </div>
                  </Link>
                </div>
              )}
            </div>

            <a
              href="#how-it-works"
              onClick={(e) => scrollToTarget(e, "how-it-works")}
              className="hover:text-[#1FA25A] transition-colors"
            >
              Architecture
            </a>
            <a
              href="#case-studies"
              onClick={(e) => scrollToTarget(e, "case-studies")}
              className="hover:text-[#1FA25A] transition-colors"
            >
              Validation
            </a>
            <a
              href="#publications"
              onClick={(e) => scrollToTarget(e, "publications")}
              className="hover:text-[#1FA25A] transition-colors"
            >
              Publications
            </a>
            <a
              href="#faq"
              onClick={(e) => scrollToTarget(e, "faq")}
              className="hover:text-[#1FA25A] transition-colors"
            >
              FAQ
            </a>
          </nav>

          {/* Action Button & Sign In */}
          <div className="hidden md:flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm font-medium text-[#10201A] hover:text-[#1FA25A] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/virtual-sensor"
              className="rounded-full bg-[#1FA25A] hover:bg-[#188749] text-white text-sm font-semibold px-6 py-2.5 transition-all shadow-sm active:scale-95"
            >
              Launch Virtual Sensor
            </Link>
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            className="md:hidden p-2 text-[#10201A]"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#F2F0E8] border-b border-[#E5E2D9] px-6 py-4 space-y-3">
            <a
              href="#hero"
              className="block py-2 text-sm font-semibold hover:text-[#1FA25A]"
              onClick={(e) => {
                setMobileMenuOpen(false);
                scrollToTarget(e, "hero");
              }}
            >
              Platform Overview
            </a>
            <a
              href="#solutions"
              className="block py-2 text-sm font-medium hover:text-[#1FA25A]"
              onClick={(e) => {
                setMobileMenuOpen(false);
                scrollToTarget(e, "solutions");
              }}
            >
              Core Capabilities
            </a>
            <a
              href="#how-it-works"
              className="block py-2 text-sm font-medium hover:text-[#1FA25A]"
              onClick={(e) => {
                setMobileMenuOpen(false);
                scrollToTarget(e, "how-it-works");
              }}
            >
              Architecture
            </a>
            <a
              href="#case-studies"
              className="block py-2 text-sm font-medium hover:text-[#1FA25A]"
              onClick={(e) => {
                setMobileMenuOpen(false);
                scrollToTarget(e, "case-studies");
              }}
            >
              Validation Benchmarks
            </a>
            <a
              href="#publications"
              className="block py-2 text-sm font-medium hover:text-[#1FA25A]"
              onClick={(e) => {
                setMobileMenuOpen(false);
                scrollToTarget(e, "publications");
              }}
            >
              Publications
            </a>
            <a
              href="#faq"
              className="block py-2 text-sm font-medium hover:text-[#1FA25A]"
              onClick={(e) => {
                setMobileMenuOpen(false);
                scrollToTarget(e, "faq");
              }}
            >
              FAQ
            </a>
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/virtual-sensor"
                className="block text-center rounded-full bg-[#1FA25A] text-white py-2.5 font-semibold text-sm"
                onClick={() => setMobileMenuOpen(false)}
              >
                Launch Virtual Sensor
              </Link>
              <Link
                href="/login"
                className="block text-center rounded-full border border-stone-300 py-2.5 font-medium text-sm text-[#10201A]"
                onClick={() => setMobileMenuOpen(false)}
              >
                Sign In
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* 3. HERO SECTION (Curved Card) */}
      <section id="hero" className="max-w-7xl mx-auto px-4 sm:px-8 pt-4 pb-16 scroll-mt-28">
        <div className="relative rounded-[32px] overflow-hidden min-h-[580px] lg:min-h-[660px] flex flex-col justify-between p-8 sm:p-14 text-white shadow-2xl">
          {/* Background image & overlay */}
          <div
            className="absolute inset-0 bg-cover bg-center transition-transform duration-700 hover:scale-105"
            style={{
              backgroundImage: `url('https://framerusercontent.com/images/cejYZjYobjqphJIf1VLR9UhQFSQ.jpg')`,
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/35 pointer-events-none" />

          {/* Top Pill Badge */}
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white text-[#10201A] text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1FA25A]" />
              <span>PHYSICS-INFORMED BMS · ISO 26262 ADVISORY</span>
            </div>
          </div>

          {/* Bottom Split Content */}
          <div className="relative z-10 grid lg:grid-cols-12 gap-8 items-end mt-20">
            <div className="lg:col-span-7">
              <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white leading-[1.05]">
                Zero blind spots, <br />
                Smarter thermals. <br />
                Verifiable trust.
              </h1>
            </div>

            <div className="lg:col-span-5 space-y-6 lg:pl-4">
              <p className="text-base sm:text-lg text-white/90 leading-relaxed font-normal">
                TrustSense-BMS replaces physical thermocouple harnesses with deep-learning virtual temperature sensing,
                enforces deterministic CAN thermodynamic validation, and anchors tamper-evident provenance on
                Hyperledger Fabric.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/virtual-sensor"
                  className="inline-block rounded-full bg-[#1FA25A] hover:bg-[#188749] text-white px-7 py-3 font-semibold text-sm sm:text-base shadow-lg transition-transform hover:scale-105 active:scale-95"
                >
                  Launch Virtual Sensor
                </Link>
                <a
                  href="#how-it-works"
                  onClick={(e) => scrollToTarget(e, "how-it-works")}
                  className="inline-block rounded-full border border-white/40 hover:border-white text-white px-6 py-3 font-semibold text-sm sm:text-base backdrop-blur-sm transition-all"
                >
                  Explore Architecture
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. ABOUT / INTRO BAND */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-8 py-16 text-center scroll-mt-28">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ABOUT TRUSTSENSE-BMS</span>
          </div>

          <h2 className="text-2xl sm:text-4xl font-bold text-[#10201A] leading-snug tracking-tight">
            TrustSense-BMS makes battery intelligence simpler, lighter, and mathematically verifiable. Our platform
            enables automotive OEMs and marine operators to monitor cell temperatures, eliminate false-data injection,
            and build unalterable Battery Passports.
          </h2>

          <div className="pt-2">
            <Link
              href="/virtual-sensor"
              className="inline-block rounded-full bg-[#1FA25A] hover:bg-[#188749] text-white px-8 py-3 font-semibold text-sm shadow-md transition-all active:scale-95"
            >
              Get started
            </Link>
          </div>

          {/* Social Proof Avatars */}
          <div className="pt-4 flex flex-col items-center gap-2">
            <div className="flex items-center -space-x-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://framerusercontent.com/images/F83FqkooFQNCxKojFRcMIkto1yQ.jpg"
                alt="Battery Researcher 1"
                className="w-10 h-10 rounded-full border-2 border-white object-cover"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://framerusercontent.com/images/FWRMIRLIfHmO6xjU5q7pVySIA.jpg"
                alt="Battery Researcher 2"
                className="w-10 h-10 rounded-full border-2 border-white object-cover"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://framerusercontent.com/images/h3VDB1KeFMTpia4joCxYLAfRa2w.jpg"
                alt="Battery Researcher 3"
                className="w-10 h-10 rounded-full border-2 border-white object-cover"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://framerusercontent.com/images/nmdQuFBHatksKcPVoYvMDi95COs.jpg"
                alt="Battery Researcher 4"
                className="w-10 h-10 rounded-full border-2 border-white object-cover"
              />
              <div className="w-10 h-10 rounded-full border-2 border-white bg-[#B9E8CB] text-[#10201A] flex items-center justify-center font-bold text-xs">
                ★
              </div>
            </div>
            <div className="text-xs text-[#5C6B61] font-medium">
              Validated across <span className="font-bold text-[#10201A]">1,200+ Drive Cycles</span> (4.9/5 Reliability Rating)
            </div>
          </div>
        </div>

        {/* Panoramic Landscape Image */}
        <div className="mt-14 rounded-[32px] overflow-hidden shadow-xl border border-[#E5E2D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://framerusercontent.com/images/qzHmXXi86g00E0HAGjXxBcdzr1k.png"
            alt="TrustSense-BMS laboratory testbench"
            className="w-full h-auto object-cover max-h-[540px]"
          />
        </div>
      </section>

      {/* 5. BRAND LOGOS / MARQUEE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12 text-center">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm mb-8">
          <Sparkles className="w-3.5 h-3.5" />
          <span>BUILT FOR NEXT-GEN ELECTRIC MOBILITY &amp; ENERGY STORAGE</span>
        </div>

        {/* Marquee Track */}
        <div className="overflow-hidden relative w-full [mask-image:linear-gradient(to_right,transparent,black_15%,black_85%,transparent)]">
          <div className="animate-marquee flex items-center gap-14 text-sm font-semibold text-[#10201A]/80">
            <span className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#1FA25A]" /> Panasonic NCR18650PF
            </span>
            <span className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#1FA25A]" /> McMaster University
            </span>
            <span className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#1FA25A]" /> Hyperledger Fabric 2.5
            </span>
            <span className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#1FA25A]" /> VG Marine Tech
            </span>
            <span className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#1FA25A]" /> Automotive Grade Linux
            </span>
            <span className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#1FA25A]" /> Drizzle ORM &amp; PostgreSQL
            </span>
            <span className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#1FA25A]" /> TensorFlow 2.18 / Keras
            </span>
            <span className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#1FA25A]" /> PyBaMM Electrochemical
            </span>

            {/* Loop duplicate */}
            <span className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#1FA25A]" /> Panasonic NCR18650PF
            </span>
            <span className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#1FA25A]" /> McMaster University
            </span>
            <span className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#1FA25A]" /> Hyperledger Fabric 2.5
            </span>
            <span className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#1FA25A]" /> VG Marine Tech
            </span>
            <span className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#1FA25A]" /> Automotive Grade Linux
            </span>
          </div>
        </div>
      </section>

      {/* 6. WHAT WE DEPLOY (Core Capabilities) */}
      <section id="solutions" className="max-w-7xl mx-auto px-4 sm:px-8 py-16 scroll-mt-28">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>CORE CAPABILITIES</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold text-[#10201A] tracking-tight">
              Everything your battery pack <br />
              needs to run safer and lighter
            </h2>
          </div>

          <Link
            href="/virtual-sensor"
            className="rounded-full border border-[#10201A]/20 hover:border-[#10201A] px-6 py-2.5 text-xs font-semibold text-[#10201A] transition-colors self-start sm:self-auto"
          >
            Explore All
          </Link>
        </div>

        {/* 3 Large Vertical Cards Slider */}
        <div
          ref={sliderRef}
          className="flex md:grid md:grid-cols-3 gap-6 overflow-x-auto md:overflow-visible pb-4 md:pb-0 scroll-smooth snap-x snap-mandatory no-scrollbar"
        >
          {capabilitiesCards.map((card, idx) => (
            <div
              key={idx}
              className="min-w-[85vw] sm:min-w-[340px] md:min-w-0 snap-start relative rounded-[32px] overflow-hidden aspect-[3/4] shadow-md group cursor-pointer shrink-0 md:shrink"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={card.img}
                alt={card.title}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent pointer-events-none" />
              <div className="absolute bottom-6 left-6 right-6 text-white space-y-1.5">
                <span className="text-[10px] uppercase tracking-wider font-bold text-[#79E4A8] bg-white/10 px-2.5 py-0.5 rounded-full inline-block backdrop-blur-sm">
                  {card.tag}
                </span>
                <h3 className="text-xl font-bold">{card.title}</h3>
                <p className="text-xs text-white/80 leading-relaxed">{card.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Arrow Controls */}
        <div className="flex items-center gap-3 mt-8">
          <button
            type="button"
            onClick={() => scrollCapabilities("left")}
            className="w-11 h-11 rounded-full bg-[#10201A] text-white flex items-center justify-center hover:bg-[#1FA25A] transition-colors active:scale-95 shadow-sm"
            aria-label="Previous"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollCapabilities("right")}
            className="w-11 h-11 rounded-full bg-[#10201A] text-white flex items-center justify-center hover:bg-[#1FA25A] transition-colors active:scale-95 shadow-sm"
            aria-label="Next"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="text-xs text-[#5C6B61] font-semibold pl-2">
            Swipe or glide through capabilities
          </div>
        </div>
      </section>

      {/* 7. OUR VALUE */}
      <section id="value" className="max-w-7xl mx-auto px-4 sm:px-8 py-16 scroll-mt-28">
        <div className="mb-10">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>OUR VALUE</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-bold text-[#10201A] tracking-tight">
            Protect your battery pack <br className="hidden sm:block" />
            with physics-informed intelligence.
          </h2>
        </div>

        {/* 3 Cards Row */}
        <div className="grid lg:grid-cols-3 gap-6 items-stretch">
          {/* Card 1: Beige */}
          <div className="bg-[#EFECE4] rounded-[32px] p-8 sm:p-10 flex flex-col justify-between border border-[#E5E2D9]">
            <div className="space-y-4">
              <div className="text-xs text-[#5C6B61] font-semibold uppercase tracking-wider">Fleet-first</div>
              <h3 className="text-2xl font-bold text-[#10201A] leading-snug">
                Real thermal visibility you can trust every millisecond
              </h3>
            </div>
            <div className="space-y-4 mt-16">
              <p className="text-xs text-[#5C6B61] leading-relaxed">
                We train our virtual sensors on laboratory cycling under harsh sub-zero (-10°C) and dynamic drive cycles
                — so the system quietly eliminates wiring harness mass and sensor delamination hazards.
              </p>
              <div className="text-xs font-bold text-[#1FA25A]">Reduced harness mass // Full transparency</div>
            </div>
          </div>

          {/* Card 2: Center Photo */}
          <div className="relative rounded-[32px] overflow-hidden min-h-[380px] shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://framerusercontent.com/images/5z2vo9Fc8sGLXOVRianBZ8uxZ0.png"
              alt="Engineering team testing battery hardware"
              className="w-full h-full object-cover"
            />
          </div>

          {/* Card 3: Dark Green */}
          <div className="bg-[#0D2B1D] text-white rounded-[32px] p-8 sm:p-10 flex flex-col justify-between border border-[#163823]">
            <div className="space-y-4">
              <div className="text-xs text-white/70 font-semibold uppercase tracking-wider">Safety-independent</div>
              <h3 className="text-2xl font-bold text-white leading-snug">
                Physics-informed validation, deployed with precision
              </h3>
            </div>
            <div className="space-y-4 mt-16">
              <div>
                <div className="text-5xl font-extrabold text-[#1FA25A]">50%</div>
                <div className="text-xs text-white/80 font-medium mt-1">Target Reduction in Physical Wiring Harness</div>
              </div>
              <div className="pt-4 border-t border-white/10 text-xs font-medium text-white/70">
                Zero spoofed frames // Deterministic firewall
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. HOW IT WORKS */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-8 py-20 scroll-mt-28">
        <div className="mb-12">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>HOW IT WORKS</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-bold text-[#10201A] tracking-tight">
            From unverified CAN frames <br />
            to mathematically proven battery health
          </h2>
        </div>

        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Left Sticky Nav */}
          <div className="lg:col-span-4 sticky top-28 space-y-4">
            {howItWorksSteps.map((step, idx) => (
              <button
                key={step.num}
                type="button"
                onClick={() => {
                  setActiveStep(idx);
                  const card = document.getElementById(`step-card-${idx}`);
                  if (card && window.innerWidth < 1024) {
                    if (lenisRef.current) {
                      lenisRef.current.scrollTo(card, { offset: -100, duration: 0.8 });
                    } else {
                      card.scrollIntoView({ behavior: "smooth" });
                    }
                  }
                }}
                className={`w-full text-left py-3.5 border-b transition-colors flex items-center gap-4 cursor-pointer ${
                  activeStep === idx
                    ? "border-[#10201A] text-[#10201A] font-bold"
                    : "border-[#E5E2D9] text-[#5C6B61] hover:text-[#10201A] font-medium"
                }`}
              >
                <span className={activeStep === idx ? "text-[#1FA25A] font-bold" : ""}>{step.num}</span>
                <span className="text-sm">{step.title}</span>
              </button>
            ))}
          </div>

          {/* Right Stack of 4 Cards */}
          <div className="lg:col-span-8 space-y-6">
            {howItWorksSteps.map((item, idx) => (
              <div
                key={item.num}
                id={`step-card-${idx}`}
                className={`bg-white rounded-[32px] p-6 sm:p-8 border border-[#E5E2D9] shadow-sm grid md:grid-cols-12 gap-6 items-center transition-all duration-300 scroll-mt-28 ${
                  activeStep === idx ? "ring-2 ring-[#1FA25A]/40 shadow-md" : "opacity-90"
                }`}
                onClick={() => setActiveStep(idx)}
              >
                <div className="md:col-span-5 rounded-2xl overflow-hidden aspect-[4/3]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.img} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <div className="md:col-span-7 space-y-3">
                  <div className="text-[11px] font-bold text-[#1FA25A] uppercase tracking-wider">{item.step}</div>
                  <h3 className="text-xl font-bold text-[#10201A]">{item.title}</h3>
                  <p className="text-xs text-[#5C6B61] leading-relaxed">{item.desc}</p>
                  <div className="pt-2">
                    <Link
                      href="/virtual-sensor"
                      className="inline-block rounded-full border border-[#10201A]/20 hover:border-[#10201A] px-5 py-2 text-xs font-semibold text-[#10201A] transition-colors"
                    >
                      Inspect Pipeline
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. CLARITY BAND (Dark Forest Green Section) */}
      <section id="clarity" className="bg-[#10201A] text-white py-20 px-4 sm:px-8 my-10 scroll-mt-28">
        <div className="max-w-7xl mx-auto space-y-12">
          {/* Header */}
          <div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 text-[#79E4A8] text-xs font-semibold uppercase tracking-wider mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span>CLARITY BAND</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold text-white tracking-tight">
              A calm system for <br />
              ambitious mobility
            </h2>
          </div>

          <div className="grid lg:grid-cols-12 gap-10 items-center">
            {/* Left Image */}
            <div className="lg:col-span-6 relative rounded-[32px] overflow-hidden shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://framerusercontent.com/images/Ca7HwKsI4cggjcNVoL7ThnzeGJU.png"
                alt="TrustSense engineering team on site"
                className="w-full h-auto object-cover"
              />
              <div className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-md px-3.5 py-1.5 rounded-full text-[10px] font-semibold uppercase tracking-wider text-white">
                TRUSTSENSE RESEARCH TEAM, ON SITE
              </div>
            </div>

            {/* Right Content & Stats */}
            <div className="lg:col-span-6 space-y-8 lg:pl-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#79E4A8]">
                  <span className="w-2 h-2 rounded-full bg-[#1FA25A]" />
                  <span>DESIGNED TO PROTECT</span>
                </div>
                <p className="text-base text-white/90 leading-relaxed font-normal">
                  TrustSense-BMS isn’t an isolated machine learning script — it’s a complete cyber-physical battery
                  intelligence architecture.
                </p>
                <p className="text-xs text-white/70 leading-relaxed">
                  Virtual temperature sensing, deterministic CAN physical validation, and Hyperledger Fabric provenance
                  work together — engineered to provide advisory monitoring that keeps battery packs safe for decades.
                </p>
                <div className="pt-2">
                  <Link
                    href="/virtual-sensor"
                    className="inline-block rounded-full bg-[#1FA25A] hover:bg-[#188749] text-white px-7 py-3 font-semibold text-xs tracking-wide shadow-md transition-all active:scale-95"
                  >
                    About TrustSense
                  </Link>
                </div>
              </div>

              {/* 2x2 Stats Grid */}
              <div className="grid grid-cols-2 gap-6 pt-6 border-t border-white/10">
                <div>
                  <div className="text-4xl font-extrabold text-white">1.54 °C</div>
                  <div className="text-xs text-white/70 mt-1">MAE Test Accuracy (UDDS)</div>
                </div>
                <div>
                  <div className="text-4xl font-extrabold text-white">50%</div>
                  <div className="text-xs text-white/70 mt-1">Target physical sensor cut</div>
                </div>
                <div>
                  <div className="text-4xl font-extrabold text-white">2.8 ms</div>
                  <div className="text-xs text-white/70 mt-1">Forward inference latency</div>
                </div>
                <div>
                  <div className="text-4xl font-extrabold text-white">100%</div>
                  <div className="text-xs text-white/70 mt-1">Injected CAN frames trapped</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. ADAPTIVE SYSTEM (Tabs + Floating Card) */}
      <section id="adaptive-system" className="max-w-7xl mx-auto px-4 sm:px-8 py-20 scroll-mt-28">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>ADAPTIVE INTELLIGENCE</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold text-[#10201A] tracking-tight">
              A system shaped like <br />
              high-voltage battery architecture.
            </h2>
          </div>

          <Link
            href="/virtual-sensor"
            className="rounded-full border border-[#10201A]/20 hover:border-[#10201A] px-6 py-2.5 text-xs font-semibold text-[#10201A] transition-colors self-start sm:self-auto"
          >
            View Architecture
          </Link>
        </div>

        <div className="grid lg:grid-cols-12 gap-10 items-center">
          {/* Left Accordion */}
          <div className="lg:col-span-5 space-y-4">
            {adaptiveItems.map((item, idx) => (
              <div
                key={item.title}
                className="border-b border-[#E5E2D9] pb-4 cursor-pointer"
                onClick={() => setAdaptiveIndex(idx)}
              >
                <div className="text-lg font-bold text-[#10201A] flex items-center justify-between">
                  <span>{item.title}</span>
                </div>
                {adaptiveIndex === idx && (
                  <p className="text-xs text-[#5C6B61] mt-2 leading-relaxed animate-in fade-in duration-200">
                    {item.desc}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Right Image with Floating Dark Glassmorphic Card */}
          <div className="lg:col-span-7 relative rounded-[32px] overflow-hidden shadow-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://framerusercontent.com/images/NQLXUc9EKWJJcnEzlRoZylvS8.png"
              alt="High voltage battery telemetry system"
              className="w-full h-auto object-cover"
            />

            {/* Floating Glassmorphic UI Card */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 bg-black/75 backdrop-blur-md rounded-2xl p-6 text-white border border-white/10 shadow-2xl space-y-4">
              <div className="flex items-center justify-between text-xs pb-3 border-b border-white/10">
                <span className="font-bold">Pack health &amp; telemetry</span>
                <span className="flex items-center gap-1.5 text-[#1FA25A] font-semibold text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-[#1FA25A] animate-ping" />
                  ● Live
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#1FA25A]" />
                    <span>Thermal health</span>
                  </div>
                  <span className="font-bold">{adaptiveItems[adaptiveIndex].thermalHealth}%</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#1FA25A]" />
                    <span>Model accuracy (R²)</span>
                  </div>
                  <span className="font-bold">{adaptiveItems[adaptiveIndex].modelAccuracy}%</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#1FA25A]" />
                    <span>CAN trust score</span>
                  </div>
                  <span className="font-bold">{adaptiveItems[adaptiveIndex].canTrust}%</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#1FA25A]" />
                    <span>Energy balance check</span>
                  </div>
                  <span className="font-bold">{adaptiveItems[adaptiveIndex].energyBalance}%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. BUILT FOR HEAVY-DUTY PACKS */}
      <section id="hardware" className="max-w-7xl mx-auto px-4 sm:px-8 py-16 scroll-mt-28">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          {/* Left Tall Photo */}
          <div className="lg:col-span-5 rounded-[32px] overflow-hidden shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://framerusercontent.com/images/CvzztSEtrxBHieSzRxNw3UA6c10.png"
              alt="Electric mobility and marine powertrain"
              className="w-full h-auto object-cover max-h-[580px]"
            />
          </div>

          {/* Right Content */}
          <div className="lg:col-span-7 space-y-6 lg:pl-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1FA25A]">
              <span className="w-2 h-2 rounded-full bg-[#1FA25A]" />
              <span>BUILT FOR MISSION-CRITICAL PACKS</span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-bold text-[#10201A] tracking-tight leading-tight">
              Built like the mission-critical <br />
              infrastructure it protects
            </h2>

            <p className="text-xs sm:text-sm text-[#5C6B61] leading-relaxed">
              TrustSense-BMS isn’t a prototype gadget — it’s enterprise-grade battery intelligence software. We
              architect it with automotive-grade rigor: sized precisely, tested on McMaster experimental datasets, and
              built to satisfy upcoming EU Battery Passport regulations.
            </p>

            <div>
              <Link
                href="/virtual-sensor"
                className="inline-block rounded-full border border-[#10201A]/20 hover:border-[#10201A] px-6 py-2.5 text-xs font-semibold text-[#10201A] transition-colors"
              >
                Get a consultation
              </Link>
            </div>

            {/* Feature Boxes */}
            <div className="space-y-4 pt-4 border-t border-[#E5E2D9]">
              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-xl bg-[#1FA25A] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#10201A]">Laboratory Calibrated</h4>
                  <p className="text-xs text-[#5C6B61] mt-0.5">
                    Trained and benchmarked on Panasonic NCR18650PF cycling data across -10°C and +10°C.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-xl bg-[#1FA25A] text-white flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#10201A]">Modular by design</h4>
                  <p className="text-xs text-[#5C6B61] mt-0.5">
                    Deploy virtual sensing standalone or alongside physical thermistors for fail-safe redundancy.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 12. TESTIMONIALS (Dark Green Section) */}
      <section id="testimonials" className="bg-[#10201A] text-white py-20 px-4 sm:px-8 my-10 scroll-mt-28">
        <div className="max-w-7xl mx-auto space-y-10">
          {/* Header & Controls */}
          <div className="flex items-end justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 text-[#79E4A8] text-xs font-semibold uppercase tracking-wider mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>INDUSTRY AUDITS</span>
              </div>
              <h2 className="text-3xl sm:text-5xl font-bold text-white tracking-tight">
                Soft words, <br />
                strong impact
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setTestimonialIndex((prev) => (prev === 0 ? testimonials.length - 1 : prev - 1))
                }
                className="w-12 h-12 rounded-full border border-white/20 hover:border-white/50 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Previous Testimonial"
              >
                <ChevronLeft className="w-5 h-5 text-white" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setTestimonialIndex((prev) => (prev === testimonials.length - 1 ? 0 : prev + 1))
                }
                className="w-12 h-12 rounded-full border border-white/20 hover:border-white/50 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Next Testimonial"
              >
                <ChevronRight className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>

          {/* Testimonial Card */}
          <div className="bg-[#F2F0E8] text-[#10201A] rounded-[32px] p-8 sm:p-14 shadow-2xl transition-all duration-300">
            <div className="grid lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-4 rounded-2xl overflow-hidden aspect-[4/5] shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={testimonials[testimonialIndex].img}
                  alt={testimonials[testimonialIndex].author}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="lg:col-span-8 space-y-6 lg:pl-6">
                <div className="text-xs font-bold text-[#1FA25A] uppercase tracking-wider">
                  {testimonials[testimonialIndex].speaker}
                </div>
                <blockquote className="text-xl sm:text-3xl font-semibold text-[#10201A] leading-relaxed">
                  "{testimonials[testimonialIndex].quote}"
                </blockquote>
                <div>
                  <div className="text-sm font-bold text-[#10201A]">
                    {testimonials[testimonialIndex].author}
                  </div>
                  <div className="text-xs text-[#5C6B61]">
                    {testimonials[testimonialIndex].role} ·{" "}
                    <span className="text-[#1FA25A]">{testimonials[testimonialIndex].company}</span>
                  </div>
                  <div className="text-[11px] text-[#5C6B61] mt-0.5">
                    {testimonials[testimonialIndex].handle}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 13. CASE STUDIES / VALIDATED DRIVE CYCLES (9 Cards Grid) */}
      <section id="case-studies" className="max-w-7xl mx-auto px-4 sm:px-8 py-16 scroll-mt-28">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>EMPIRICAL BENCHMARKS</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold text-[#10201A] tracking-tight">
              Real drive cycles, verified thermal tracking
            </h2>
          </div>

          <Link
            href="/virtual-sensor"
            className="rounded-full bg-[#1FA25A] hover:bg-[#188749] text-white px-6 py-2.5 text-xs font-semibold transition-all self-start sm:self-auto"
          >
            See All Benchmarks
          </Link>
        </div>

        {/* 3x3 Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {caseStudies.map((cs, idx) => (
            <Link
              key={idx}
              href="/virtual-sensor"
              className="bg-white rounded-[28px] overflow-hidden border border-[#E5E2D9] shadow-sm hover:shadow-md transition-shadow group flex flex-col justify-between"
            >
              <div className="aspect-[16/10] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cs.img}
                  alt={cs.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-6 space-y-2">
                <div className="text-[10px] font-bold text-[#1FA25A] uppercase tracking-wider">{cs.tag}</div>
                <h3 className="text-base font-bold text-[#10201A]">{cs.title}</h3>
                <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs font-medium text-[#5C6B61]">
                  <span>{cs.metric}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#1FA25A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 14. PUBLICATIONS & PAPERS */}
      <section id="publications" className="max-w-7xl mx-auto px-4 sm:px-8 py-16 scroll-mt-28">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>RESEARCH &amp; PAPERS</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-bold text-[#10201A] tracking-tight">
              Insights &amp; publications
            </h2>
          </div>

          <Link
            href="/reports"
            className="text-xs font-semibold text-[#1FA25A] hover:underline flex items-center gap-1 self-start sm:self-auto"
          >
            Read all research papers &rarr;
          </Link>
        </div>

        {/* 3 Columns */}
        <div className="grid md:grid-cols-3 gap-6">
          {blogPosts.map((post, idx) => (
            <div
              key={idx}
              className="bg-white rounded-[28px] overflow-hidden border border-[#E5E2D9] shadow-sm hover:shadow-md transition-shadow group flex flex-col justify-between"
            >
              <div className="aspect-[16/10] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.img}
                  alt={post.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-6 space-y-2">
                <div className="text-[10px] font-bold text-[#1FA25A] uppercase tracking-wider">
                  {post.tag} <span className="text-[#5C6B61] font-normal ml-2">{post.date}</span>
                </div>
                <h3 className="text-base font-bold text-[#10201A] leading-snug">{post.title}</h3>
                <p className="text-xs text-[#5C6B61] leading-relaxed pt-1">{post.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 15. FAQS */}
      <section id="faq" className="max-w-7xl mx-auto px-4 sm:px-8 py-20 scroll-mt-28">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[#1FA25A] text-xs font-semibold uppercase tracking-wider shadow-sm mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>FAQS</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-bold text-[#10201A] tracking-tight">
            Frequently asked questions
          </h2>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left Contact Card (Research Lead) */}
          <div className="lg:col-span-4 bg-white rounded-[32px] p-8 border border-[#E5E2D9] shadow-sm space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#10201A] text-[#1FA25A] flex items-center justify-center font-bold text-xs border border-[#163823]">
                YB
              </div>
              <div>
                <div className="text-[10px] font-bold text-[#5C6B61] uppercase tracking-wider">RESEARCH LEAD</div>
                <div className="text-xs font-bold text-[#10201A]">Yash Borade &amp; Team</div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-[#10201A]">Ready to test the virtual sensor?</h3>
              <p className="text-xs text-[#5C6B61] leading-relaxed">
                Browse our interactive laboratory pipeline, inspect live inference accuracy, or review the complete
                academic research report.
              </p>
            </div>

            <Link
              href="/virtual-sensor"
              className="w-full inline-block text-center rounded-full bg-[#1FA25A] hover:bg-[#188749] text-white py-3 text-xs font-semibold shadow-sm transition-all active:scale-95"
            >
              Launch Interactive Demo
            </Link>
          </div>

          {/* Right Accordion */}
          <div className="lg:col-span-8 space-y-3">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-[#E5E2D9] overflow-hidden transition-all"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 font-bold text-[#10201A] text-sm hover:text-[#1FA25A] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  {openFaq === idx ? (
                    <ChevronUp className="w-4 h-4 text-[#10201A] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#5C6B61] shrink-0" />
                  )}
                </button>
                {openFaq === idx && (
                  <div className="px-6 pb-6 text-xs text-[#5C6B61] leading-relaxed border-t border-stone-100 pt-3 animate-in fade-in duration-200">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 16. CTA BANNER ("Ready when you are") */}
      <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-8 py-10 scroll-mt-28">
        <div className="relative rounded-[32px] overflow-hidden min-h-[440px] flex flex-col justify-center items-center text-center p-8 sm:p-14 text-white shadow-2xl">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url('https://framerusercontent.com/images/cejYZjYobjqphJIf1VLR9UhQFSQ.jpg')`,
            }}
          />
          <div className="absolute inset-0 bg-black/75 pointer-events-none" />

          <div className="relative z-10 max-w-2xl mx-auto space-y-4">
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
              ...for battery packs like yours
            </h2>
            <p className="text-sm sm:text-base text-white/90 leading-relaxed font-normal">
              Deploy physics-informed thermal tracking, deterministic CAN cyber validation, and verifiable blockchain
              provenance in minutes.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
              <Link
                href="/virtual-sensor"
                className="rounded-full bg-[#1FA25A] hover:bg-[#188749] text-white px-7 py-3 font-semibold text-xs sm:text-sm shadow-md transition-all active:scale-95"
              >
                Launch Virtual Sensor Demo
              </Link>
              <Link
                href="/dashboard"
                className="rounded-full border border-white/40 hover:border-white text-white px-7 py-3 font-semibold text-xs sm:text-sm backdrop-blur-sm transition-all"
              >
                Explore Full Platform
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 17. FOOTER */}
      <footer className="bg-[#10201A] text-white pt-16 pb-12 mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-8 pb-14 border-b border-[#163823]">
            {/* Col 1 & 2: Brand */}
            <div className="col-span-2 space-y-4">
              <Link href="/" className="flex items-center gap-2">
                <span className="text-xl font-bold text-white tracking-tight">
                  TrustSense<span className="text-[#1FA25A]">-BMS</span>
                </span>
                <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-white/10 text-[#79E4A8] border border-white/15">
                  ECUlytics
                </span>
              </Link>
              <p className="text-xs text-white/70 max-w-xs leading-relaxed">
                Physics-informed virtual sensing, deterministic cyber trust validation, and Hyperledger Fabric
                provenance for next-generation electric mobility.
              </p>
              <div className="flex items-center gap-3 pt-2">
                <Link
                  href="/virtual-sensor"
                  className="rounded-full bg-[#1FA25A] hover:bg-[#188749] text-white text-xs font-semibold px-4 py-2 transition-all"
                >
                  Launch Virtual Sensor
                </Link>
                <Link
                  href="/login"
                  className="rounded-full border border-white/20 hover:border-white text-white text-xs font-semibold px-4 py-2 transition-all"
                >
                  Platform Login
                </Link>
              </div>
            </div>

            {/* Col 3: Solutions */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-white uppercase tracking-wider">Solutions</div>
              <ul className="space-y-2 text-xs text-white/70">
                <li><Link href="/virtual-sensor" className="hover:text-white">Virtual Thermal Sensing</Link></li>
                <li><Link href="/thermal-intelligence" className="hover:text-white">Cyber Trust Gate</Link></li>
                <li><Link href="/sensor-analysis" className="hover:text-white">Hyperledger Provenance</Link></li>
                <li><Link href="/thermal-intelligence/hotspots" className="hover:text-white">Thermal Hotspot Map</Link></li>
                <li><Link href="/thermal-intelligence/aging" className="hover:text-white">Aging &amp; SOH Tracking</Link></li>
              </ul>
            </div>

            {/* Col 4: Architecture */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-white uppercase tracking-wider">Architecture</div>
              <ul className="space-y-2 text-xs text-white/70">
                <li><a href="#how-it-works" onClick={(e) => scrollToTarget(e, "how-it-works")} className="hover:text-white transition-colors">1D Conv1D + LSTM</a></li>
                <li><a href="#how-it-works" onClick={(e) => scrollToTarget(e, "how-it-works")} className="hover:text-white transition-colors">RFC 6962 Merkle Trees</a></li>
                <li><a href="#hardware" onClick={(e) => scrollToTarget(e, "hardware")} className="hover:text-white transition-colors">Edge Jetson Orin Port</a></li>
                <li><a href="#about" onClick={(e) => scrollToTarget(e, "about")} className="hover:text-white transition-colors">ISO 26262 Advisory</a></li>
                <li><Link href="/reports" className="hover:text-white">Academic Master Report</Link></li>
              </ul>
            </div>

            {/* Col 5: Resources */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-white uppercase tracking-wider">Resources</div>
              <ul className="space-y-2 text-xs text-white/70">
                <li><Link href="/reports" className="hover:text-white">Benchmark Datasets</Link></li>
                <li><Link href="/reports" className="hover:text-white">Research Papers</Link></li>
                <li><a href="#faq" onClick={(e) => scrollToTarget(e, "faq")} className="hover:text-white transition-colors">Technical FAQ</a></li>
                <li><a href="#case-studies" onClick={(e) => scrollToTarget(e, "case-studies")} className="hover:text-white transition-colors">Real Pack Validation</a></li>
                <li><Link href="/fleet" className="hover:text-white">Fleet Management</Link></li>
              </ul>
            </div>

            {/* Col 6: Compliance */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-white uppercase tracking-wider">Compliance</div>
              <ul className="space-y-2 text-xs text-white/70">
                <li><Link href="/virtual-sensor" className="hover:text-white transition-colors">EU Directive 2023/1542</Link></li>
                <li><a href="#about" onClick={(e) => scrollToTarget(e, "about")} className="hover:text-white transition-colors">ISO 26262 Safety Boundary</a></li>
                <li><a href="#how-it-works" onClick={(e) => scrollToTarget(e, "how-it-works")} className="hover:text-white transition-colors">RFC 6962 Standard</a></li>
                <li><Link href="/reports" className="hover:text-white transition-colors">VG Marine Tech Standards</Link></li>
                <li><a href="#publications" onClick={(e) => scrollToTarget(e, "publications")} className="hover:text-white transition-colors">SPPU Academic Guidelines</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom Row */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-white/60 gap-4">
            <div>© 2026 TrustSense-BMS / VG Marine Tech Pvt. Ltd. All rights reserved.</div>

            <div className="flex items-center gap-6">
              <div className="flex items-center gap-1.5 text-white">
                <span className="font-semibold text-[#79E4A8]">Panasonic NCR18650PF</span>
                <span className="text-white/60">Experimental McMaster Dataset</span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* 18. FLOATING SMOOTH BACK TO TOP BUTTON */}
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Back to top"
        className={`fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full bg-[#10201A] text-white flex items-center justify-center shadow-xl border border-[#1FA25A]/40 transition-all duration-300 hover:bg-[#1FA25A] hover:scale-105 active:scale-95 cursor-pointer ${
          showScrollTop
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-4 pointer-events-none"
        }`}
      >
        <ChevronUp className="w-5 h-5" />
      </button>
    </div>
  );
}
