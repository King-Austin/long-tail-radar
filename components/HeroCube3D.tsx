"use client";

import { useEffect, useRef, useState } from "react";
import CubeVideo from "./CubeVideo";

const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";

interface ThreeGlobal {
  Scene: new () => any;
  PerspectiveCamera: new (fov: number, aspect: number, near: number, far: number) => any;
  WebGLRenderer: new (opts: { antialias: boolean; alpha: boolean }) => any;
  Group: new () => any;
  BoxGeometry: new (w: number, h: number, d: number) => any;
  MeshStandardMaterial: new (opts: Record<string, unknown>) => any;
  Mesh: new (geo: any, mat: any) => any;
  EdgesGeometry: new (geo: any) => any;
  LineSegments: new (geo: any, mat: any) => any;
  LineBasicMaterial: new (opts: Record<string, unknown>) => any;
  HemisphereLight: new (sky: number, ground: number, intensity: number) => any;
  DirectionalLight: new (color: number, intensity: number) => any;
  PointLight: new (color: number, intensity: number, distance: number) => any;
}

declare global {
  interface Window {
    THREE?: ThreeGlobal;
  }
}

function loadThree(): Promise<ThreeGlobal> {
  if (window.THREE) return Promise.resolve(window.THREE);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = THREE_URL;
    script.async = true;
    script.onload = () => (window.THREE ? resolve(window.THREE) : reject(new Error("THREE missing")));
    script.onerror = () => reject(new Error("THREE failed to load"));
    document.head.appendChild(script);
  });
}

export default function HeroCube3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let disposed = false;
    let raf = 0;
    let cleanup: (() => void) | undefined;

    loadThree()
      .then((THREE) => {
        if (disposed || !mount) return;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
        camera.position.set(0, 0.35, 5.2);
        camera.lookAt(0, 0, 0);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        mount.appendChild(renderer.domElement);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.display = "block";

        const group = new THREE.Group();
        scene.add(group);

        const geo = new THREE.BoxGeometry(1.7, 1.7, 1.7);
        const face = () =>
          new THREE.MeshStandardMaterial({
            color: 0x11332a,
            emissive: 0x0f3d2e,
            emissiveIntensity: 0.55,
            metalness: 0.72,
            roughness: 0.26,
          });
        const cube = new THREE.Mesh(geo, [face(), face(), face(), face(), face(), face()]);
        group.add(cube);

        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo),
          new THREE.LineBasicMaterial({ color: 0xc89a2a, transparent: true, opacity: 0.9 })
        );
        group.add(edges);

        const inner = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 1.05, 1.05),
          new THREE.MeshStandardMaterial({
            color: 0x0a0c0a,
            emissive: 0x1f6a4a,
            emissiveIntensity: 1.4,
            metalness: 0.4,
            roughness: 0.5,
            transparent: true,
            opacity: 0.85,
          })
        );
        group.add(inner);

        scene.add(new THREE.HemisphereLight(0xf4efe6, 0x0a0c0a, 0.4));
        const key = new THREE.DirectionalLight(0xe6c764, 1.5);
        key.position.set(2.5, 3, 2);
        scene.add(key);
        const rim = new THREE.PointLight(0x1f6a4a, 3, 12);
        rim.position.set(-2.5, 1, -2);
        scene.add(rim);

        const resize = () => {
          const w = mount.clientWidth || 1;
          const h = mount.clientHeight || 1;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        resize();
        window.addEventListener("resize", resize);

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let t = 0;
        const tick = () => {
          t += 0.008;
          group.rotation.y = t * 0.6;
          group.rotation.x = Math.sin(t * 0.7) * 0.14;
          group.position.y = Math.sin(t * 0.9) * 0.05;
          inner.rotation.y = -t * 0.9;
          renderer.render(scene, camera);
          if (!reduced) raf = requestAnimationFrame(tick);
        };
        tick();

        cleanup = () => {
          cancelAnimationFrame(raf);
          window.removeEventListener("resize", resize);
          geo.dispose();
          renderer.dispose();
          if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
        };
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cleanup?.();
    };
  }, []);

  if (failed) {
    return (
      <div className="h-full w-full opacity-90 mix-blend-screen [filter:brightness(3)]">
        <CubeVideo className="aspect-square" />
      </div>
    );
  }

  return <div ref={mountRef} className="h-full w-full" aria-hidden="true" />;
}
