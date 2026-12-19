import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function Scene3D() {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x030408, 0.048);

    const camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    );
    camera.position.set(0, 0.4, 7.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Studio 3-point lighting
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.55);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(0x38bdf8, 65, 35);
    keyLight.position.set(5, 4, 6);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0x6366f1, 60, 35);
    fillLight.position.set(-6, -2, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.8);
    rimLight.position.set(0, 6, -6);
    scene.add(rimLight);

    // 3D Perspective Cyber Horizon Grid
    const gridFloor = new THREE.GridHelper(90, 64, 0x38bdf8, 0x1e293b);
    gridFloor.position.set(0, -3.1, -10);
    if (Array.isArray(gridFloor.material)) {
      gridFloor.material.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.22;
      });
    } else {
      gridFloor.material.transparent = true;
      gridFloor.material.opacity = 0.22;
    }
    scene.add(gridFloor);

    // Primary 3D Architectural Gyroscope Core (Hero landmark)
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const coreGeo = new THREE.IcosahedronGeometry(1.12, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0b101d,
      roughness: 0.14,
      metalness: 0.94,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    heroGroup.add(coreMesh);

    const innerGeo = new THREE.OctahedronGeometry(0.65, 0);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.6,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    heroGroup.add(innerMesh);

    const cageGeo = new THREE.IcosahedronGeometry(1.62, 1);
    const cageMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    heroGroup.add(cageMesh);

    const ringGeo1 = new THREE.TorusGeometry(2.15, 0.018, 16, 140);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: 0.65,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2.4;
    heroGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.55, 0.012, 16, 140);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.45,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.y = Math.PI / 3;
    heroGroup.add(ring2);

    const ringGeo3 = new THREE.TorusGeometry(2.95, 0.01, 16, 140);
    const ringMat3 = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.25,
    });
    const ring3 = new THREE.Mesh(ringGeo3, ringMat3);
    ring3.rotation.x = -Math.PI / 4;
    ring3.rotation.y = Math.PI / 5;
    heroGroup.add(ring3);

    // 3D Corridor Landmarks along -Z (revealed during scroll fly-through)
    const landmarkGroup = new THREE.Group();
    scene.add(landmarkGroup);

    const monolithGeo = new THREE.BoxGeometry(0.95, 2.2, 0.95);
    const monolithMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.22,
      metalness: 0.88,
    });
    const crystalGeo = new THREE.OctahedronGeometry(0.65, 0);
    const crystalMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.3,
    });

    const landmarks = [];
    const corridorCoords = [
      { x: -4.4, y: -0.4, z: -4.5, type: "monolith" },
      { x: 4.8, y: 0.9, z: -7.5, type: "crystal" },
      { x: -4.9, y: 1.1, z: -11.0, type: "crystal" },
      { x: 4.3, y: -0.5, z: -14.2, type: "monolith" },
      { x: -3.8, y: 0.4, z: -17.5, type: "monolith" },
      { x: 3.6, y: 0.7, z: -20.5, type: "crystal" },
    ];

    corridorCoords.forEach((cfg, idx) => {
      const mesh =
        cfg.type === "monolith"
          ? new THREE.Mesh(monolithGeo, monolithMat)
          : new THREE.Mesh(crystalGeo, crystalMat);
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      mesh.userData = { baseY: cfg.y, phase: idx * 1.1 };
      landmarkGroup.add(mesh);
      landmarks.push(mesh);
    });

    // Orbiting satellite nodes around hero core
    const satGeo = new THREE.OctahedronGeometry(0.11, 0);
    const satMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
      metalness: 0.8,
      roughness: 0.2,
    });

    const satellites = [];
    for (let i = 0; i < 12; i++) {
      const sat = new THREE.Mesh(satGeo, satMat);
      sat.userData = {
        angle: (i / 12) * Math.PI * 2,
        radius: 2.35 + (i % 3) * 0.42,
        speed: 0.24 + (i % 3) * 0.08,
        yOff: ((i % 4) - 1.5) * 0.45,
      };
      heroGroup.add(sat);
      satellites.push(sat);
    }

    // Deep 3D Particle Starfield
    const starCount = 1400;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const c1 = new THREE.Color(0x38bdf8);
    const c2 = new THREE.Color(0x6366f1);
    const c3 = new THREE.Color(0xe2e8f0);

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      starPos[i3] = (Math.random() - 0.5) * 44;
      starPos[i3 + 1] = (Math.random() - 0.5) * 26;
      starPos[i3 + 2] = Math.random() * 34 - 26;

      const pick = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
      starColors[i3] = pick.r;
      starColors[i3 + 1] = pick.g;
      starColors[i3 + 2] = pick.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));

    const starMat = new THREE.PointsMaterial({
      size: 0.05,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Responsive positioning for Hero Core
    const layout = { x: 2.35, y: 0.15, scale: 1 };
    const updateLayout = () => {
      if (window.innerWidth < 960) {
        layout.x = 0;
        layout.y = 1.45;
        layout.scale = 0.68;
      } else {
        layout.x = 2.35;
        layout.y = 0.15;
        layout.scale = 1;
      }
    };
    updateLayout();

    // Pointer drag orbit + mouse parallax + scroll fly-through
    const mouse = { tx: 0, ty: 0, sx: 0, sy: 0 };
    const orbit = { dragging: false, lastX: 0, lastY: 0, rotX: 0, rotY: 0, vx: 0, vy: 0 };
    let targetScroll = 0;
    let smoothScroll = 0;

    const isInteractiveTarget = (target) => {
      if (!target || !target.closest) return false;
      return Boolean(
        target.closest("a, button, input, textarea, select, .skills-globe-wrap")
      );
    };

    const onPointerDown = (e) => {
      if (isInteractiveTarget(e.target)) return;
      orbit.dragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
    };

    const onPointerMove = (e) => {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = -(e.clientY / window.innerHeight) * 2 + 1;

      if (orbit.dragging) {
        const dx = e.clientX - orbit.lastX;
        const dy = e.clientY - orbit.lastY;
        orbit.vx = dx * 0.008;
        orbit.vy = dy * 0.008;
        orbit.rotY += orbit.vx;
        orbit.rotX += orbit.vy;
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
      }
    };

    const onPointerUp = () => {
      orbit.dragging = false;
    };

    const onScroll = () => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight || 1;
      targetScroll = window.scrollY / maxScroll;
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      updateLayout();
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    const startTime = performance.now();
    let frameId;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = (performance.now() - startTime) * 0.001;

      mouse.sx += (mouse.tx - mouse.sx) * 0.055;
      mouse.sy += (mouse.ty - mouse.sy) * 0.055;
      smoothScroll += (targetScroll - smoothScroll) * 0.06;

      if (!orbit.dragging) {
        orbit.rotY += orbit.vx;
        orbit.rotX += orbit.vy;
        orbit.vx *= 0.94;
        orbit.vy *= 0.94;
      }

      heroGroup.position.set(
        layout.x,
        layout.y + Math.sin(t * 0.85) * 0.14,
        0
      );
      heroGroup.scale.setScalar(layout.scale);
      heroGroup.rotation.y = orbit.rotY + t * 0.12;
      heroGroup.rotation.x = orbit.rotX * 0.6;

      coreMesh.rotation.x = t * 0.28;
      coreMesh.rotation.y = t * 0.36;
      innerMesh.rotation.y = -t * 0.6;
      innerMesh.rotation.z = t * 0.4;
      cageMesh.rotation.y = -t * 0.16;

      ring1.rotation.z = t * 0.32;
      ring2.rotation.x = Math.sin(t * 0.4) * 0.5 + Math.PI / 3;
      ring3.rotation.z = -t * 0.22;

      satellites.forEach((sat, i) => {
        const { angle, radius, speed, yOff } = sat.userData;
        const a = angle + t * speed;
        sat.position.set(
          Math.cos(a) * radius,
          yOff + Math.sin(t * 1.4 + i) * 0.2,
          Math.sin(a) * radius
        );
        sat.rotation.x += 0.02;
        sat.rotation.y += 0.025;
      });

      landmarks.forEach((m, i) => {
        m.position.y = m.userData.baseY + Math.sin(t * 0.7 + m.userData.phase) * 0.25;
        m.rotation.y = t * (0.15 + i * 0.03);
        m.rotation.x = Math.sin(t * 0.3 + i) * 0.15;
      });

      // Scroll-driven 3D camera fly-through along -Z corridor
      const camZ = 7.6 - smoothScroll * 16.5;
      const camX = mouse.sx * 0.85 + Math.sin(smoothScroll * Math.PI * 2) * 0.75;
      const camY = 0.4 + mouse.sy * 0.55 - smoothScroll * 0.6;

      camera.position.set(camX, camY, camZ);
      camera.lookAt(mouse.sx * 0.2, -smoothScroll * 0.4, camZ - 8);

      // Infinite grid subtly follows Z so floor never ends
      gridFloor.position.z = -10 - Math.floor(smoothScroll * 12);
      stars.rotation.y = t * 0.015;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);

      coreGeo.dispose();
      coreMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      ringGeo3.dispose();
      ringMat3.dispose();
      monolithGeo.dispose();
      monolithMat.dispose();
      crystalGeo.dispose();
      crystalMat.dispose();
      satGeo.dispose();
      satMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      gridFloor.geometry.dispose();
      if (Array.isArray(gridFloor.material)) {
        gridFloor.material.forEach((m) => m.dispose());
      } else {
        gridFloor.material.dispose();
      }
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="canvas-3d" aria-hidden="true" />;
}
