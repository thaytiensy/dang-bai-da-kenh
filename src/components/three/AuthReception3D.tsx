'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { animateCharacterRig, createCharacterRig, disposeObjectTree } from './sceneBuilders';
import { getRenderQualityConfig } from './renderPreferences';
import { CHANNEL_TOWER_CONFIG } from './worldConfig';

interface AuthReception3DProps {
  qualityMode?: '3d-high' | '3d-lite' | '2d-classic';
}

export const AuthReception3D: React.FC<AuthReception3DProps> = ({
  qualityMode = '3d-high',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    if (qualityMode === '2d-classic') return;
    const container = containerRef.current;
    if (!container) return;

    const qualityCfg = getRenderQualityConfig(qualityMode);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: qualityCfg.antialias,
        powerPreference: qualityMode === '3d-lite' ? 'low-power' : 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityCfg.maxPixelRatio));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = qualityCfg.shadows;
    if (qualityCfg.shadows) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');
    scene.fog = new THREE.Fog('#0f172a', 18, 48);

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 90);
    camera.position.set(-7.5, 4.4, 11.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 6;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI / 2.1;
    controls.target.set(-2.0, 1.4, 0);
    controls.update();

    const hemi = new THREE.HemisphereLight('#e0e7ff', '#1e293b', 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.3);
    sun.position.set(10, 14, 12);
    sun.castShadow = true;
    scene.add(sun);

    const warmGlow = new THREE.PointLight('#38bdf8', 2.2, 16);
    warmGlow.position.set(-2.5, 3.2, 2.2);
    scene.add(warmGlow);

    // Sân quảng trường phía trước tòa nhà
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 0.3, 40),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 })
    );
    plaza.position.y = -0.15;
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Tòa nhà Sảnh Lễ Tân 3D
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(10, 4.6, 5.2),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 })
    );
    building.position.set(-2.2, 2.3, -3.5);
    building.castShadow = true;
    building.receiveShadow = true;
    scene.add(building);

    const glassFacade = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 3.2, 0.2),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.38,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    glassFacade.position.set(-2.2, 1.8, -0.85);
    scene.add(glassFacade);

    // Biển hiệu sảnh chính
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#4f46e5';
      ctx.fillRect(0, 0, 18, 128);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px Inter, sans-serif';
      ctx.fillText('ĐĂNG BÀI ĐA KÊNH 3D', 36, 58);
      ctx.fillStyle = '#93c5fd';
      ctx.font = '500 20px Inter, sans-serif';
      ctx.fillText('Tổ Hợp Sản Xuất Nội Dung & Phát Sóng 6 Kênh', 36, 96);
    }
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 1.0, 0.18),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    signMesh.position.set(-2.2, 4.1, -0.75);
    scene.add(signMesh);

    // Quầy lễ tân phía trước sảnh
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.0, 0.9),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
    );
    desk.position.set(-2.2, 0.5, 1.5);
    desk.castShadow = true;
    scene.add(desk);

    const deskAccent = new THREE.Mesh(
      new THREE.BoxGeometry(3.24, 0.14, 0.94),
      new THREE.MeshStandardMaterial({
        color: '#4f46e5',
        emissive: '#4f46e5',
        emissiveIntensity: 0.7,
      })
    );
    deskAccent.position.set(-2.2, 0.96, 1.5);
    scene.add(deskAccent);

    // Nhân vật Lễ Tân (Khánh Linh) đứng sau quầy chào đón
    const clickable: THREE.Object3D[] = [];
    const receptionist = createCharacterRig(
      {
        id: 'khanh-linh',
        name: 'Khánh Linh',
        roleTitle: 'Lễ Tân Sảnh Chính',
        roomId: 'studio',
        position: [-2.2, 0, 0.4],
        rotationY: 0.15,
        outfitHex: '#4f46e5',
        accentHex: '#38bdf8',
        hairHex: '#1e1b4b',
        skinHex: '#f5cba7',
        accessory: 'headset',
      },
      clickable
    );
    receptionist.pose = 'greeting';
    scene.add(receptionist.root);

    // 6 quả cầu vệ tinh đại diện 6 kênh quay trên mái tòa nhà
    const orbitGroup = new THREE.Group();
    orbitGroup.position.set(-2.2, 5.2, -2.5);
    CHANNEL_TOWER_CONFIG.forEach((cfg, idx) => {
      const ang = (idx / 6) * Math.PI * 2;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 16),
        new THREE.MeshStandardMaterial({
          color: cfg.colorHex,
          emissive: cfg.colorHex,
          emissiveIntensity: 0.85,
        })
      );
      orb.position.set(Math.cos(ang) * 3.4, Math.sin(idx) * 0.3, Math.sin(ang) * 3.4);
      orbitGroup.add(orb);
    });
    scene.add(orbitGroup);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    let rafId = 0;
    let elapsed = 0;
    let lastMs = performance.now();
    const minFrameMs = qualityMode === '3d-lite' ? 1000 / 30 : 0;
    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;

    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick);
      if (isTabHidden) return;
      const dtMs = nowMs - lastMs;
      if (minFrameMs > 0 && dtMs < minFrameMs) return;
      lastMs = nowMs;
      elapsed += Math.min(dtMs / 1000, 0.08);
      animateCharacterRig(receptionist, elapsed, true);
      orbitGroup.rotation.y = elapsed * 0.45;
      controls.update();
      renderer.render(scene, camera);
    };

    const onVisibility = () => {
      isTabHidden = document.hidden;
      if (!isTabHidden) lastMs = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      ro.disconnect();
      controls.dispose();
      disposeObjectTree(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [qualityMode]);

  if (webglError || qualityMode === '2d-classic') {
    return (
      <div className="fixed inset-0 z-0 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900" />
    );
  }

  return <div ref={containerRef} className="fixed inset-0 z-0" />;
};
