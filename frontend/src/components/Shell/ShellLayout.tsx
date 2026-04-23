/**
 * DOSSIER OS — Shell Layout
 * 
 * The root layout component that provides the RVR-style
 * spatial desktop environment wrapper. Mounts the Project List
 * as the primary content while adding the immersive OS shell
 * chrome around it.
 * 
 * Source authority: RVR Solo App (shell/spatial)
 * Identity: DOSSIER OS
 * Creator: LUCTHELEO
 */

import { useState, useEffect, useRef, useContext } from "react";
import { ProjectListPage } from "../ProjectListPage";
import { ObjectivePanel } from "../Objective/ObjectivePanel";
import { Terminal } from "../Terminal/Terminal";
import { TerminalWindow } from "../Terminal/TerminalWindow";
import { ProducerView } from "../Producer/ProducerView";
import { ReportsView } from "../Workspace/ReportsView";
import { ClientsView } from "../Clients/ClientsView";
import { SuppliersView } from "../Suppliers/SuppliersView";
import { ProjectContext } from "../../context/ProjectContext";
import type { CommandFocusTarget } from "../../engine/commandTypes";
import type { AmbientParticle } from "../../engine/types";
import "../../styles/shell.css";


function ShellAmbientField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const particlesRef = useRef<AmbientParticle[]>([]);
  const pointerRef = useRef({ x: -1000, y: -1000, active: false });
  const viewportRef = useRef({ width: 0, height: 0, dpr: 1 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function createParticles(w: number, h: number) {
      const count = Math.min(50, Math.max(18, Math.floor((w * h) / 48000)));
      particlesRef.current = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        size: 0.6 + Math.random() * 1.2,
      }));
    }

    function resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewportRef.current = { width: w, height: h, dpr };
      canvas!.width = Math.floor(w * dpr);
      canvas!.height = Math.floor(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles(w, h);
    }

    function render() {
      const { width: w, height: h } = viewportRef.current;
      const particles = particlesRef.current;
      const pointer = pointerRef.current;
      const connDist = 100;
      const influDist = 120;

      ctx!.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x <= 0 || p.x >= w) p.vx *= -1;
        if (p.y <= 0 || p.y >= h) p.vy *= -1;
        p.x = Math.max(0, Math.min(w, p.x));
        p.y = Math.max(0, Math.min(h, p.y));

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < influDist && d > 0) {
            const force = ((influDist - d) / influDist) * 0.014;
            p.vx += (dx / d) * force;
            p.vy += (dy / d) * force;
          }
        }

        p.vx *= 0.997;
        p.vy *= 0.997;
        p.vx = Math.max(-0.2, Math.min(0.2, p.vx));
        p.vy = Math.max(-0.2, Math.min(0.2, p.vy));
      }

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const d = Math.hypot(dx, dy);
          if (d <= connDist) {
            const opacity = (1 - d / connDist) * 0.1;
            ctx!.beginPath();
            ctx!.strokeStyle = `rgba(214, 221, 228, ${opacity})`;
            ctx!.lineWidth = 1;
            ctx!.moveTo(particles[i].x, particles[i].y);
            ctx!.lineTo(particles[j].x, particles[j].y);
            ctx!.stroke();
          }
        }
      }

      for (const p of particles) {
        ctx!.beginPath();
        ctx!.fillStyle = `rgba(245, 247, 250, 0.22)`;
        ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx!.fill();
      }

      frameRef.current = window.requestAnimationFrame(render);
    }

    function handleMove(e: PointerEvent) {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    }
    function handleLeave() {
      pointerRef.current.active = false;
    }

    resize();
    render();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerleave", handleLeave);

    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerleave", handleLeave);
    };
  }, []);

  return (
    <div className="shell-ambient-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="shell-ambient-canvas" />
    </div>
  );
}

export default function ShellLayout() {
  const projectContext = useContext(ProjectContext);
  const [clock, setClock] = useState(() => new Date());
  const [activeView, setActiveView] = useState<"objective" | "projects" | "terminal" | "producer" | "reports" | "clients" | "suppliers">("objective");
  const [terminalDetached, setTerminalDetached] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    return (localStorage.getItem("dossier-theme") as "dark" | "light") || "dark";
  });

  // Apply and persist theme
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("dossier-theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme(t => t === "dark" ? "light" : "dark");

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!projectContext || projectContext.loading) {
      return;
    }

    if (projectContext.projects.length === 0 && activeView !== "projects") {
      setActiveView("projects");
    }
  }, [activeView, projectContext]);

  const clockHh = clock.getHours().toString().padStart(2, "0");
  const clockMm = clock.getMinutes().toString().padStart(2, "0");
  const clockSs = clock.getSeconds().toString().padStart(2, "0");
  const clockDisplay = `${clockHh}:${clockMm}:${clockSs}`;

  const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const months = [
    "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
    "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
  ];
  const dateDisplay = `${days[clock.getDay()]} // ${clock
    .getDate()
    .toString()
    .padStart(2, "0")}.${months[clock.getMonth()]}.${clock.getFullYear()}`;

  const handleTerminalFocusCommand = (target: CommandFocusTarget) => {
    setActiveView(target);
    if (target !== "terminal") {
      setTerminalDetached(false);
    }
  };

  return (
    <div className="shell-root">
      {/* CRT Scanline overlay */}
      <div className="shell-scanline-overlay" aria-hidden="true" />

      {/* Ambient particle field */}
      <ShellAmbientField />

      {/* System menu bar — RVR-style fixed top chrome */}
      <header className="shell-menu-bar">
        <div className="shell-menu-bar-left">
          <span className="shell-menu-bar-brand" style={{ cursor: "pointer" }} onClick={() => window.location.href = "/"}>SERVICE OS</span>
          <span className="shell-menu-bar-separator">|</span>
          <span className="shell-menu-bar-meta">SERVICE WORKFLOW PLATFORM</span>
        </div>
        <div className="shell-menu-bar-center">
          <span className="shell-menu-bar-clock">{clockDisplay}</span>
          <span className="shell-menu-bar-separator">·</span>
          <span className="shell-menu-bar-date">{dateDisplay}</span>
        </div>
        <div className="shell-menu-bar-right">
          <button className="shell-theme-toggle" onClick={toggleTheme}>
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <span className="shell-menu-bar-creator">LUCTHELEO // CREATOR</span>
        </div>
      </header>

      {/* View switcher */}
      <nav className="shell-nav">
        <button
          className={`shell-nav-item ${activeView === "objective" ? "active" : ""}`}
          onClick={() => setActiveView("objective")}
        >
          Objective
        </button>
        <button
          className={`shell-nav-item ${activeView === "producer" ? "active" : ""}`}
          onClick={() => setActiveView("producer")}
        >
          Dashboard
        </button>
        <button
          className={`shell-nav-item ${activeView === "projects" ? "active" : ""}`}
          onClick={() => setActiveView("projects")}
        >
          Projects
        </button>
        <button
          className={`shell-nav-item ${activeView === "clients" ? "active" : ""}`}
          onClick={() => setActiveView("clients")}
        >
          Guests
        </button>
        <button
          className={`shell-nav-item ${activeView === "suppliers" ? "active" : ""}`}
          onClick={() => setActiveView("suppliers")}
        >
          Suppliers
        </button>
        <button
          className={`shell-nav-item ${activeView === "reports" ? "active" : ""}`}
          onClick={() => setActiveView("reports")}
        >
          Reports
        </button>
        <button
          className={`shell-nav-item ${activeView === "terminal" ? "active" : ""}`}
          onClick={() => setActiveView("terminal")}
        >
          Terminal
        </button>
      </nav>

      {/* Main content — Objective, Producer, Projects, or Terminal */}
      <main className="shell-viewport">
        {activeView === "objective" && <ObjectivePanel />}
        {activeView === "producer" && <ProducerView />}
        {activeView === "projects" && <ProjectListPage />}
        {activeView === "clients" && <ClientsView />}
        {activeView === "suppliers" && <SuppliersView />}
        {activeView === "reports" && <ReportsView />}
        {activeView === "terminal" && (
          <div className="shell-terminal-wrapper">
            <div className="shell-terminal-chrome-header">
              <div className="shell-terminal-chrome-title">
                <span className="shell-terminal-chrome-label">Terminal</span>
              </div>
              <button
                type="button"
                className="shell-terminal-detach-btn"
                onClick={() => setTerminalDetached(true)}
                disabled={terminalDetached}
                title="Open Terminal in Window"
              >
                ⧉ Open in Window
              </button>
            </div>
            {terminalDetached ? (
              <div className="shell-terminal-detached-placeholder">
                <span className="shell-terminal-detached-icon">⧉</span>
                <p>Terminal is open in a separate window</p>
                <button
                  type="button"
                  className="shell-terminal-reattach-btn"
                  onClick={() => setTerminalDetached(false)}
                >
                  Reattach
                </button>
              </div>
            ) : (
              <Terminal onFocusCommand={handleTerminalFocusCommand} />
            )}
          </div>
        )}
        {terminalDetached && (
          <TerminalWindow
            onClose={() => setTerminalDetached(false)}
            onFocusCommand={handleTerminalFocusCommand}
          />
        )}
      </main>
    </div>
  );
}
