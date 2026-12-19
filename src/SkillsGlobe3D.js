import { useEffect, useRef } from "react";

const SPHERE_SKILLS = [
  "React",
  "Java",
  "Zoho CRM",
  "Zoho Creator",
  "TypeScript",
  "JavaScript",
  "HTML5",
  "CSS3",
  "MySQL",
  "Spring Boot",
  "Git & GitHub",
  "Web Design",
  "REST APIs",
  "Three.js",
  "UI/UX",
];

export default function SkillsGlobe3D() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const nodeRefs = useRef([]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const ctx = canvas.getContext("2d");
    const count = SPHERE_SKILLS.length;

    // Fibonacci sphere points
    const points = SPHERE_SKILLS.map((label, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        label,
        x: Math.cos(theta) * Math.sin(phi),
        y: Math.sin(theta) * Math.sin(phi),
        z: Math.cos(phi),
      };
    });

    let rotX = 0.25;
    let rotY = 0;
    let vx = 0.0025;
    let vy = 0.0055;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let frameId;

    const resize = () => {
      const size = Math.min(wrap.clientWidth || 380, 420);
      canvas.width = size;
      canvas.height = size;
    };
    resize();

    const onDown = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      vy = dx * 0.008;
      vx = dy * 0.008;
      rotY += vy;
      rotX += vx;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onUp = () => {
      dragging = false;
    };

    wrap.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("resize", resize);

    const render = () => {
      frameId = requestAnimationFrame(render);

      if (!dragging) {
        rotY += vy;
        rotX += vx;
        vy += (0.005 - vy) * 0.02;
        vx += (0.002 - vx) * 0.02;
      }

      const w = canvas.width;
      const h = canvas.height;
      const radius = w * 0.34;
      const cx = w / 2;
      const cy = h / 2;

      ctx.clearRect(0, 0, w, h);

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projected = points.map((p) => {
        // Rotate Y
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.z * cosY + p.x * sinY;
        // Rotate X
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + p.y * sinX;

        const perspective = 2.6 / (2.6 - z2);
        return {
          px: cx + x1 * radius * perspective,
          py: cy + y2 * radius * perspective,
          z: z2,
          scale: perspective,
        };
      });

      // Draw subtle 3D constellation edges between nearby nodes
      ctx.lineWidth = 1;
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const dx = projected[i].px - projected[j].px;
          const dy = projected[i].py - projected[j].py;
          const dist = Math.hypot(dx, dy);
          if (dist < radius * 1.15) {
            const avgDepth = (projected[i].z + projected[j].z + 2) / 4;
            ctx.strokeStyle = `rgba(56, 189, 248, ${0.06 + avgDepth * 0.16})`;
            ctx.beginPath();
            ctx.moveTo(projected[i].px, projected[i].py);
            ctx.lineTo(projected[j].px, projected[j].py);
            ctx.stroke();
          }
        }
      }

      // Position HTML skill tags in 3D depth
      projected.forEach((proj, idx) => {
        const el = nodeRefs.current[idx];
        if (!el) return;
        const depthNorm = (proj.z + 1) / 2;
        const opacity = 0.28 + depthNorm * 0.72;
        el.style.transform = `translate3d(${proj.px}px, ${proj.py}px, 0) translate(-50%, -50%) scale(${0.74 + depthNorm * 0.42})`;
        el.style.opacity = opacity.toFixed(2);
        el.style.zIndex = String(Math.round(depthNorm * 20));
      });
    };

    render();

    return () => {
      cancelAnimationFrame(frameId);
      wrap.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div ref={wrapRef} className="skills-globe-wrap" title="Drag to spin 3D skill sphere">
      <canvas ref={canvasRef} className="skills-globe-canvas" />
      {SPHERE_SKILLS.map((skill, idx) => (
        <span
          key={skill}
          ref={(el) => {
            nodeRefs.current[idx] = el;
          }}
          className="globe-node"
        >
          {skill}
        </span>
      ))}
      <span className="globe-hint">Drag to rotate 3D stack</span>
    </div>
  );
}
