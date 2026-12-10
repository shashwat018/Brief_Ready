"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import still from "@/public/logo-confirmed.webp";
import type { Group, LineSegments, Material, Mesh, MeshStandardMaterial, Vector3 } from "three";

export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));

/** Past either end of the logo, measured along the sweep */
export const END = 2.3;

/** Rendered in Blender by art/logo.py. Stands in wherever the live model cannot be drawn. Imported, so a new render gets a new address and no old copy is shown. */
export const Still = ({ className }: { className: string }) => <Image src={still} alt="" className={className} />;

const query = "(prefers-reduced-motion: reduce)";
export const useReducedMotion = () => useSyncExternalStore(
  (cb) => { const m = matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
  () => matchMedia(query).matches,
  () => false,
);

export interface Logo3D {
  group: Group;
  pieces: { mesh: Mesh; lines: LineSegments; home: Vector3; i: number }[];
  /** Left of uCut the logo is solid. From there to uLead it is an outline. */
  sweep: Record<"uCut" | "uLead", { value: number }>;
  /** What the camera sees at the logo's depth, in scene units */
  tall: number; wide: number;
  /** The browser has taken the graphics card away for now, so a still has to stand in */
  lost: boolean;
}

/** Draws the logo in `view` while `el` is near the screen. `pose` runs before every frame. */
export function mountLogo(el: HTMLElement, view: HTMLCanvasElement, pose: (logo: Logo3D, ms: number) => void, onFail: () => void) {
  let stop = () => {};
  let cancelled = false;

  (async () => {
    // Let the hero finish its entrance first, unless the visitor is already scrolling.
    if (scrollY === 0) await new Promise((r) => { setTimeout(r, 1200); addEventListener("scroll", r, { once: true }); });
    if (cancelled) return;
    const [THREE, { GLTFLoader }] = await Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js")]);
    const file = await new GLTFLoader().loadAsync("/logo.glb");
    if (cancelled) return;
    const renderer = new THREE.WebGLRenderer({ canvas: view, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.z = 9;

    // Strip lights for the metal to reflect
    const studio = new THREE.Scene();
    studio.background = new THREE.Color("#8a97a6");
    const light = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
    };
    light("#fff3dc", 6, 5, 7, -7, 2, 4);
    light("#ffffff", 8, 7, 1.6, 1, 7, 3);
    light("#c9dfef", 4, 3, 8, 8, 0, 1);
    light("#e8d3ae", 3, 9, 0.8, 0, -6, 5);
    light("#fff8ea", 1.1, 6, 7, 4, 3, 8);
    let dropEnv = () => {};
    const reflect = () => {
      dropEnv();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromScene(studio, 0.025);
      scene.environment = env.texture;
      dropEnv = () => { env.dispose(); pmrem.dispose(); };
    };
    reflect();

    // A sweep from the left draws the outline, then turns it solid
    const sweep = { uCut: { value: -END }, uLead: { value: -END }, uHome: { value: new THREE.Matrix4() } };
    const swept = (m: Material, test: string, edge = "") => {
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, sweep);
        shader.vertexShader = `uniform mat4 uHome; varying float vAt;\n${shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvec4 home = uHome * modelMatrix * vec4(position, 1.0); vAt = home.x + home.y * 0.3;")}`;
        shader.fragmentShader = `uniform float uCut, uLead; varying float vAt;\n${shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${test}`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${edge}`)}`;
      };
      m.customProgramCacheKey = () => test;
    };

    const group = new THREE.Group();
    scene.add(group);
    const wire = new THREE.LineBasicMaterial({ color: "#315f89", transparent: true, depthWrite: false });
    swept(wire, "if (vAt > uLead || vAt < uCut) discard;");
    const pieces = ([...file.scene.children] as Mesh[]).map((mesh, i) => {
      const solid = mesh.material as MeshStandardMaterial;
      solid.side = THREE.DoubleSide;
      swept(solid, "if (vAt > uCut) discard;", "totalEmissiveRadiance += vec3(1.0, 0.82, 0.45) * 1.6 * smoothstep(0.22, 0.0, uCut - vAt);");
      const lines = mesh.children[0] as LineSegments;
      lines.material = wire;
      group.add(mesh);
      return { mesh, lines, home: mesh.position.clone(), i };
    });

    const tall = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    const model = { group, pieces, sweep, tall, wide: tall, lost: false };

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = view;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      model.wide = model.tall * camera.aspect;
    };
    const watch = new ResizeObserver(resize);
    watch.observe(view);

    // Browsers can take the graphics card away at any time. Show the stills until it is back, then light the model again.
    const onLost = () => { model.lost = true; };
    const onRestored = () => { model.lost = false; dropEnv = () => {}; reflect(); };
    view.addEventListener("webglcontextlost", onLost);
    view.addEventListener("webglcontextrestored", onRestored);

    const frame = (ms: number) => {
      pose(model, ms);
      group.updateMatrixWorld();
      sweep.uHome.value.copy(group.matrixWorld).invert();
      renderer.render(scene, camera);
    };
    // Draw only while the section is on screen, or about to be
    const seen = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null), { rootMargin: "25%" });
    seen.observe(el);

    stop = () => {
      seen.disconnect(); watch.disconnect(); renderer.setAnimationLoop(null);
      view.removeEventListener("webglcontextlost", onLost);
      view.removeEventListener("webglcontextrestored", onRestored);
      pieces.forEach(({ mesh, lines }) => { mesh.geometry.dispose(); lines.geometry.dispose(); (mesh.material as Material).dispose(); });
      studio.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
      wire.dispose(); dropEnv(); renderer.dispose();
    };
  })().catch(() => { if (!cancelled) onFail(); });

  return () => { cancelled = true; stop(); };
}
