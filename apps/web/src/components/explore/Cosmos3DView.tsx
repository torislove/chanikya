import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ExploreEdge, ExploreNode } from "../../types";
import { kindColor } from "./exploreColors";

interface Cosmos3DViewProps {
  nodes: ExploreNode[];
  edges: ExploreEdge[];
  selectedId: string | null;
  enabledKinds: Set<string>;
  onSelectId: (id: string | null) => void;
}

/**
 * Lazy-loaded MIT Three.js 3D Cosmos Observatory.
 * Only mounted when the user explicitly clicks the "3D Cosmos" tab, keeping idle RAM minimal.
 */
export function Cosmos3DView({ nodes, edges, selectedId, enabledKinds, onSelectId }: Cosmos3DViewProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 540;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, width / height, 1, 3000);
    camera.position.set(0, 120, 780);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    const activeNodes = nodes.filter((n) => enabledKinds.has(n.kind));
    const nodeMap = new Map(activeNodes.map((n) => [n.id, n]));
    const meshes: THREE.Mesh[] = [];
    const sphereGeo = new THREE.SphereGeometry(5.5, 12, 12);

    for (const n of activeNodes) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(n.id === selectedId ? "#fff9dc" : kindColor(n.kind)),
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(n.x * 0.72, -n.y * 0.72, n.z);
      const s = n.id === selectedId ? 1.8 : 0.8 + n.rank * 0.16;
      mesh.scale.setScalar(s);
      mesh.userData = { nodeId: n.id };
      group.add(mesh);
      meshes.push(mesh);
    }

    const linePositions: number[] = [];
    for (const e of edges) {
      const a = nodeMap.get(e.source);
      const b = nodeMap.get(e.target);
      if (!a || !b) continue;
      linePositions.push(a.x * 0.72, -a.y * 0.72, a.z, b.x * 0.72, -b.y * 0.72, b.z);
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
    const lines = new THREE.LineSegments(
      lineGeo,
      new THREE.LineBasicMaterial({ color: "#c9a45c", transparent: true, opacity: 0.25 }),
    );
    group.add(lines);

    let dragging = false;
    let moved = false;
    let lx = 0;
    let ly = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      lx = e.clientX;
      ly = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      group.rotation.y += dx * 0.0055;
      group.rotation.x += dy * 0.0055;
      lx = e.clientX;
      ly = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      if (moved) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        onSelectId(String(hits[0].object.userData.nodeId));
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.position.z = Math.max(260, Math.min(1650, camera.position.z + e.deltaY * 0.5));
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    let raf = 0;
    const animate = () => {
      if (!dragging) group.rotation.y += 0.0012;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      dom.removeEventListener("wheel", onWheel);
      sphereGeo.dispose();
      lineGeo.dispose();
      renderer.dispose();
    };
  }, [edges, enabledKinds, nodes, onSelectId, selectedId]);

  return (
    <div className="relative h-full w-full">
      <div ref={hostRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute bottom-4 left-4 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 px-3 py-1.5 text-[11px] text-[var(--ink-secondary)] backdrop-blur">
        3D Cosmos Observatory (Three.js MIT) · Drag to orbit · Scroll to zoom · Click any star node
      </div>
    </div>
  );
}
