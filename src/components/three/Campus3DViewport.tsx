'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FlaskConical, Radio, RefreshCw, X } from 'lucide-react';
import type {
  AppSection,
  CalendarPostJob,
  ChannelId,
  Workspace,
} from '@/types/saas';
import {
  CHANNEL_TOWER_CONFIG,
  OVERVIEW_CAMERA,
  ROOM_3D_LIST,
  ROOM_3D_MAP,
  deriveWorldSimulationState,
  getCharacterQuickActions,
  getCourierWaypointsForEvent,
  type CharacterLiveState,
  type SceneActivityEvent,
  type WorldActionCommand,
} from './worldConfig';
import {
  animateCharacterRig,
  buildCampusWorld,
  disposeCampusWorld,
  syncWorldWithWorkspaceData,
  type CampusWorldHandle,
} from './sceneBuilders';
import { getRenderQualityConfig } from './renderPreferences';
import { CHANNEL_META } from '@/utils/channelRules';

export type CameraViewMode = 'room' | 'overview';
export type LightingMode = 'day' | 'night';

interface Campus3DViewportProps {
  activeSection: AppSection;
  workspace: Workspace;
  calendarJobs: CalendarPostJob[];
  sceneEvent: SceneActivityEvent | null;
  cameraViewMode: CameraViewMode;
  lightingMode: LightingMode;
  motionPaused: boolean;
  hudCollapsed: boolean;
  qualityMode: '3d-high' | '3d-lite';
  selectedCharId?: string | null;
  onSelectSection: (section: AppSection) => void;
  onSelectCharId?: (charId: string | null) => void;
  onInspectCharacter?: (character: CharacterLiveState | null) => void;
  onWorldAction?: (command: WorldActionCommand) => void;
  onWebglFallback?: (reason: string) => void;
}

const ACTION_BTN_CLS: Record<
  'primary' | 'secondary' | 'amber' | 'emerald' | 'rose',
  string
> = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-500 border-indigo-500',
  secondary: 'bg-white/15 text-white hover:bg-white/25 border-white/25',
  amber: 'bg-amber-500 text-slate-950 hover:bg-amber-400 border-amber-400',
  emerald: 'bg-emerald-600 text-white hover:bg-emerald-500 border-emerald-500',
  rose: 'bg-rose-600 text-white hover:bg-rose-500 border-rose-500',
};

export const Campus3DViewport: React.FC<Campus3DViewportProps> = ({
  activeSection,
  workspace,
  calendarJobs,
  sceneEvent,
  cameraViewMode,
  lightingMode,
  motionPaused,
  hudCollapsed,
  qualityMode,
  selectedCharId: externalSelectedCharId,
  onSelectSection,
  onSelectCharId,
  onInspectCharacter,
  onWorldAction,
  onWebglFallback,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<CampusWorldHandle | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);

  const labelElsRef = useRef<Map<string, HTMLButtonElement | HTMLDivElement>>(new Map());
  const flyTargetRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    lookAt: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...ROOM_3D_MAP.studio.cameraPos),
    lookAt: new THREE.Vector3(...ROOM_3D_MAP.studio.lookAt),
  });

  const [webglError, setWebglError] = useState(false);
  const [internalCharId, setInternalCharId] = useState<string | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<ChannelId | null>(null);

  const selectedCharId =
    externalSelectedCharId !== undefined ? externalSelectedCharId : internalCharId;

  const updateSelectedCharId = (nextId: string | null) => {
    setInternalCharId(nextId);
    onSelectCharId?.(nextId);
  };

  const qualityCfg = useMemo(() => getRenderQualityConfig(qualityMode), [qualityMode]);

  const simState = useMemo(
    () =>
      deriveWorldSimulationState({
        activeSection,
        workspace,
        calendarJobs,
        sceneEvent,
      }),
    [activeSection, workspace, calendarJobs, sceneEvent]
  );

  const simRef = useRef(simState);
  simRef.current = simState;

  const sceneEventRef = useRef(sceneEvent);
  sceneEventRef.current = sceneEvent;

  const motionPausedRef = useRef(motionPaused);
  motionPausedRef.current = motionPaused;

  const activeSectionRef = useRef(activeSection);
  activeSectionRef.current = activeSection;

  const onSelectSectionRef = useRef(onSelectSection);
  onSelectSectionRef.current = onSelectSection;

  const onInspectCharacterRef = useRef(onInspectCharacter);
  onInspectCharacterRef.current = onInspectCharacter;

  const onSelectCharIdRef = useRef(onSelectCharId);
  onSelectCharIdRef.current = onSelectCharId;

  const onWebglFallbackRef = useRef(onWebglFallback);
  onWebglFallbackRef.current = onWebglFallback;

  // Khởi tạo WebGL + Three.js Scene theo cấu hình hiệu năng (3D Đầy Đủ / 3D Tiết Kiệm)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: qualityCfg.antialias,
        powerPreference: qualityMode === '3d-lite' ? 'low-power' : 'high-performance',
      });
    } catch {
      setWebglError(true);
      onWebglFallbackRef.current?.(
        'Thiết bị không hỗ trợ WebGL hoặc trình duyệt đang chặn đồ họa 3D — đã tự động chuyển sang Studio 2D Kinh Điển.'
      );
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityCfg.maxPixelRatio));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = qualityCfg.shadows;
    if (qualityCfg.shadows) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dbeafe');
    scene.fog = new THREE.Fog('#dbeafe', 28, 62);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 120);
    const initialRoom = ROOM_3D_MAP[activeSectionRef.current];
    camera.position.set(...initialRoom.cameraPos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5.5;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.target.set(...initialRoom.lookAt);
    controls.update();
    controlsRef.current = controls;

    // Ngừng auto-fly ngay khi người dùng tự xoay/kéo camera
    const stopAutoFly = () => {
      flyTargetRef.current.active = false;
    };
    controls.addEventListener('start', stopAutoFly);

    // Ánh sáng chuẩn studio kiến trúc
    const hemi = new THREE.HemisphereLight('#f8fafc', '#94a3b8', 0.85);
    scene.add(hemi);

    const ambient = new THREE.AmbientLight('#ffffff', 0.45);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const sun = new THREE.DirectionalLight('#fffbeb', 1.45);
    sun.position.set(16, 24, 14);
    if (qualityCfg.shadows) {
      sun.castShadow = true;
      sun.shadow.mapSize.width = qualityCfg.shadowMapSize;
      sun.shadow.mapSize.height = qualityCfg.shadowMapSize;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 65;
      sun.shadow.camera.left = -22;
      sun.shadow.camera.right = 22;
      sun.shadow.camera.top = 18;
      sun.shadow.camera.bottom = -18;
    }
    scene.add(sun);
    sunLightRef.current = sun;

    // Xây dựng thế giới 3D 5 phòng + nhân vật + trạm kênh
    const world = buildCampusWorld();
    scene.add(world.worldGroup);
    worldRef.current = world;

    syncWorldWithWorkspaceData(world, workspace, calendarJobs, activeSectionRef.current);

    // Raycasting khi bấm chuột trực tiếp vào phòng, nhân vật hoặc cột sóng kênh
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let isPointerDragging = false;
    let lastHoverCheckMs = 0;

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
      isPointerDragging = true;
    };

    const onPointerUp = (ev: PointerEvent) => {
      isPointerDragging = false;
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(world.clickableMeshes, true);
      if (!hits.length) {
        setInternalCharId(null);
        onSelectCharIdRef.current?.(null);
        setSelectedChannel(null);
        onInspectCharacterRef.current?.(null);
        return;
      }

      // Ưu tiên chọn Nhân vật -> Cột kênh -> Phòng
      let pickedMeta: { kind?: string; id?: string } | null = null;
      for (const h of hits) {
        const ud = h.object.userData as { kind?: string; id?: string };
        if (ud?.kind === 'character' || ud?.kind === 'channel') {
          pickedMeta = ud;
          break;
        }
        if (!pickedMeta && ud?.kind === 'room') {
          pickedMeta = ud;
        }
      }

      if (!pickedMeta?.kind || !pickedMeta?.id) return;

      if (pickedMeta.kind === 'character') {
        const found = simRef.current.characters.find((c) => c.id === pickedMeta.id) ?? null;
        setInternalCharId(pickedMeta.id);
        onSelectCharIdRef.current?.(pickedMeta.id);
        setSelectedChannel(null);
        onInspectCharacterRef.current?.(found);
        if (found && found.roomId !== activeSectionRef.current) {
          onSelectSectionRef.current(found.roomId);
        }
      } else if (pickedMeta.kind === 'channel') {
        setSelectedChannel(pickedMeta.id as ChannelId);
        setInternalCharId(null);
        onSelectCharIdRef.current?.(null);
        if (activeSectionRef.current !== 'channels') {
          onSelectSectionRef.current('channels');
        }
      } else if (pickedMeta.kind === 'room') {
        setInternalCharId(null);
        onSelectCharIdRef.current?.(null);
        setSelectedChannel(null);
        onSelectSectionRef.current(pickedMeta.id as AppSection);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!qualityCfg.enablePointerMoveRaycast || isPointerDragging) return;
      const now = performance.now();
      if (now - lastHoverCheckMs < 65) return;
      lastHoverCheckMs = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(world.clickableMeshes, true);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError(true);
      onWebglFallbackRef.current?.(
        'Ngữ cảnh đồ họa 3D bị gián đoạn — đã tự động chuyển về Studio 2D Kinh Điển.'
      );
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    if (qualityCfg.enablePointerMoveRaycast) {
      renderer.domElement.addEventListener('pointermove', onPointerMove);
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // ResizeObserver mượt mà
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Vector dùng lại trong mỗi frame — tránh cấp phát bộ nhớ GC mỗi khung hình
    const tempVec = new THREE.Vector3();
    const tmpTowerPos = new THREE.Vector3();
    let rafId = 0;
    let lastFrameMs = performance.now();
    const minFrameMs = qualityCfg.targetFps < 60 ? 1000 / qualityCfg.targetFps : 0;
    let elapsed = 0;
    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;

    const projectToElement = (anchor: THREE.Object3D, key: string, visible = true) => {
      const el = labelElsRef.current.get(key);
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      anchor.getWorldPosition(tempVec);
      tempVec.project(camera);
      const inFront = tempVec.z >= -1 && tempVec.z <= 1;
      if (!inFront) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const x = (tempVec.x * 0.5 + 0.5) * w;
      const y = (-tempVec.y * 0.5 + 0.5) * h;
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    };

    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick);
      if (isTabHidden) return;

      const dtMs = nowMs - lastFrameMs;
      if (minFrameMs > 0 && dtMs < minFrameMs) return;
      lastFrameMs = nowMs;

      const delta = Math.min(dtMs / 1000, 0.08);
      if (!motionPausedRef.current) {
        elapsed += delta;
      }

      // 1. Bay camera mượt mà tới phòng được chọn
      if (flyTargetRef.current.active) {
        camera.position.lerp(flyTargetRef.current.pos, 0.08);
        controls.target.lerp(flyTargetRef.current.lookAt, 0.1);
        if (
          camera.position.distanceTo(flyTargetRef.current.pos) < 0.08 &&
          controls.target.distanceTo(flyTargetRef.current.lookAt) < 0.06
        ) {
          flyTargetRef.current.active = false;
        }
      }
      controls.update();

      // 2. Hoạt họa các vật thể trong từng phòng
      world.studioHologram.rotation.y = elapsed * 1.4;
      world.studioHologram.position.y = 1.45 + Math.sin(elapsed * 2.5) * 0.1;
      world.studioRingLight.scale.setScalar(1 + Math.sin(elapsed * 3) * 0.03);
      world.calendarClockHands.rotation.z = -elapsed * 0.8;
      world.logsRadar.rotation.y = elapsed * 1.8;
      world.billingTrophy.rotation.y = elapsed * 1.1;
      world.billingTrophy.position.y = 1.45 + Math.sin(elapsed * 2) * 0.08;

      // Xoay đĩa phát sóng trên 6 trạm kênh
      world.channelTowers.forEach((tower, idxKey) => {
        const isConnected = tower.haloMat.opacity > 0.3;
        if (isConnected) {
          tower.dishGroup.rotation.y = elapsed * 1.4 + idxKey.length;
          tower.beaconMesh.scale.setScalar(1 + Math.sin(elapsed * 4 + idxKey.length) * 0.12);
        }
      });

      // Nhịp sáng đường cáp quang
      world.conduitLines.forEach((line, i) => {
        const mat = line.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.45 + Math.sin(elapsed * 3 + i) * 0.25;
      });

      // 3. Hoạt họa 8 nhân vật theo trạng thái thực tế
      const sim = simRef.current;
      sim.characters.forEach((cState) => {
        const rig = world.characters.get(cState.id);
        if (!rig) return;
        rig.pose = cState.pose;
        animateCharacterRig(rig, elapsed, cState.isHighlighted);
        projectToElement(rig.headAnchor, `char:${cState.id}`, true);
      });

      // 4. Hoạt họa Giao Liên Dữ Liệu chạy giữa các phòng
      const evType = sim.courierActive && sceneEventRef.current ? sceneEventRef.current.type : 'idle';
      const waypoints = getCourierWaypointsForEvent(evType);
      const speed = sim.courierActive ? 0.55 : 0.16;
      const segProgress = (elapsed * speed) % waypoints.length;
      const segIdx = Math.floor(segProgress);
      const frac = segProgress - segIdx;
      const pA = waypoints[segIdx]!;
      const pB = waypoints[(segIdx + 1) % waypoints.length]!;
      const cx = THREE.MathUtils.lerp(pA[0], pB[0], frac);
      const cz = THREE.MathUtils.lerp(pA[2], pB[2], frac);
      world.courier.root.position.set(cx, 0.15 + Math.sin(elapsed * 5) * 0.06, cz);
      world.courier.root.rotation.y = Math.atan2(pB[0] - pA[0], pB[2] - pA[2]);
      world.courier.thrusterRing.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.12);
      world.courier.parcel.visible = sim.courierActive;
      projectToElement(world.courier.labelAnchor, 'courier', sim.courierActive);

      // 5. Chiếu nhãn biển phòng & cột kênh (dùng tmpTowerPos tái sử dụng)
      ROOM_3D_LIST.forEach((r) => {
        projectToElement(world.rooms[r.id].signAnchor, `room:${r.id}`, true);
      });
      CHANNEL_TOWER_CONFIG.forEach((ch) => {
        const tower = world.channelTowers.get(ch.channel);
        if (tower) {
          tower.root.getWorldPosition(tmpTowerPos);
          projectToElement(
            tower.labelAnchor,
            `channel:${ch.channel}`,
            activeSectionRef.current === 'channels' || camera.position.distanceTo(tmpTowerPos) < 18
          );
        }
      });

      renderer.render(scene, camera);
    };

    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (!isTabHidden) {
        lastFrameMs = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro.disconnect();
      controls.removeEventListener('start', stopAutoFly);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      if (qualityCfg.enablePointerMoveRaycast) {
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
      }
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      disposeCampusWorld(world);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qualityMode]);

  // Đồng bộ dữ liệu Workspace / Lịch đăng / Kênh vào các mô hình 3D
  useEffect(() => {
    if (!worldRef.current) return;
    syncWorldWithWorkspaceData(worldRef.current, workspace, calendarJobs, activeSection);
  }, [workspace, calendarJobs, activeSection]);

  // Chuyển góc camera mượt mà khi đổi phòng hoặc chế độ Toàn cảnh / Phòng
  useEffect(() => {
    const isOverview = cameraViewMode === 'overview';
    const targetRoom = ROOM_3D_MAP[activeSection];
    const hudShiftX = !isOverview && !hudCollapsed ? 1.8 : 0;

    if (isOverview) {
      flyTargetRef.current = {
        active: true,
        pos: new THREE.Vector3(...OVERVIEW_CAMERA.cameraPos),
        lookAt: new THREE.Vector3(...OVERVIEW_CAMERA.lookAt),
      };
    } else {
      flyTargetRef.current = {
        active: true,
        pos: new THREE.Vector3(
          targetRoom.cameraPos[0] + hudShiftX,
          targetRoom.cameraPos[1],
          targetRoom.cameraPos[2]
        ),
        lookAt: new THREE.Vector3(
          targetRoom.lookAt[0] + hudShiftX,
          targetRoom.lookAt[1],
          targetRoom.lookAt[2]
        ),
      };
    }
  }, [activeSection, cameraViewMode, hudCollapsed]);

  // Chuyển ánh sáng Ngày / Đêm Studio
  useEffect(() => {
    const scene = sceneRef.current;
    const ambient = ambientLightRef.current;
    const sun = sunLightRef.current;
    const world = worldRef.current;
    if (!scene || !ambient || !sun) return;

    if (lightingMode === 'night') {
      scene.background = new THREE.Color('#090d1a');
      scene.fog = new THREE.Fog('#090d1a', 26, 60);
      ambient.intensity = 0.3;
      sun.intensity = 0.65;
      sun.color.set('#93c5fd');
      world?.lamps.forEach((lamp) => {
        (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6;
      });
    } else {
      scene.background = new THREE.Color('#dbeafe');
      scene.fog = new THREE.Fog('#dbeafe', 28, 62);
      ambient.intensity = 0.5;
      sun.intensity = 1.45;
      sun.color.set('#fffbeb');
      world?.lamps.forEach((lamp) => {
        (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.7;
      });
    }
  }, [lightingMode]);

  const setLabelRef = (key: string) => (el: HTMLButtonElement | HTMLDivElement | null) => {
    if (el) {
      labelElsRef.current.set(key, el);
    } else {
      labelElsRef.current.delete(key);
    }
  };

  const selectedChar = simState.characters.find((c) => c.id === selectedCharId) ?? null;
  const selectedCharActions = useMemo(() => {
    if (!selectedChar) return [];
    return getCharacterQuickActions({
      characterId: selectedChar.id,
      workspace,
      calendarJobs,
    });
  }, [selectedChar, workspace, calendarJobs]);

  const selectedConn = selectedChannel
    ? workspace.channels.find((c) => c.channel === selectedChannel) ?? null
    : null;
  const canManageChannels =
    workspace.role === 'OWNER' || workspace.role === 'ADMIN';

  if (webglError) {
    return (
      <div
        className="fixed inset-0 z-0 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-6"
        aria-label="Không gian mô phỏng dự phòng"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-w-4xl w-full opacity-40 pointer-events-none">
          {ROOM_3D_LIST.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-indigo-400/40 bg-slate-800/80 p-4 text-white"
            >
              <p className="text-xs font-bold">{r.name}</p>
              <p className="text-[11px] text-slate-300 mt-1">{r.realLifeRole}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-0 overflow-hidden select-none">
      {/* Khung vẽ Three.js WebGL toàn màn hình */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Lớp nhãn 3D -> 2D sắc nét cho Phòng, Nhân Vật, 6 Cột Sóng & Giao Liên */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {ROOM_3D_LIST.map((room) => {
          const isCurrent = room.id === activeSection;
          return (
            <button
              key={room.id}
              ref={setLabelRef(`room:${room.id}`)}
              type="button"
              onClick={() => onSelectSection(room.id)}
              style={{ opacity: 0 }}
              className={`absolute left-0 top-0 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-lg backdrop-blur-md transition-colors cursor-pointer ${
                isCurrent
                  ? 'border-white bg-indigo-600/95 text-white ring-2 ring-indigo-300/60'
                  : 'border-white/50 bg-slate-900/75 text-slate-100 hover:bg-indigo-600/90'
              }`}
            >
              {room.shortName}
            </button>
          );
        })}

        {simState.characters.map((ch) => {
          const isRoomActive = ch.roomId === activeSection;
          const isSelected = ch.id === selectedCharId;
          return (
            <button
              key={ch.id}
              ref={setLabelRef(`char:${ch.id}`)}
              type="button"
              onClick={() => {
                updateSelectedCharId(ch.id);
                setSelectedChannel(null);
                onInspectCharacter?.(ch);
                if (ch.roomId !== activeSection) {
                  onSelectSection(ch.roomId);
                }
              }}
              style={{ opacity: 0 }}
              className={`absolute left-0 top-0 max-w-[180px] rounded-xl border px-2 py-1 text-left shadow-md backdrop-blur-md transition-all cursor-pointer ${
                isSelected
                  ? 'border-amber-300 bg-slate-900/95 text-white scale-105 z-20'
                  : isRoomActive
                    ? 'border-white/70 bg-white/92 text-slate-900'
                    : 'border-white/30 bg-slate-900/65 text-slate-100 hidden sm:block'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    ch.pose === 'celebrating'
                      ? 'bg-emerald-500 animate-ping'
                      : ch.pose === 'repairing'
                        ? 'bg-amber-500 animate-pulse'
                        : 'bg-sky-500'
                  }`}
                />
                <span className="truncate text-[10px] font-bold">{ch.name}</span>
              </div>
              {isRoomActive && (
                <p className="truncate text-[9.5px] opacity-85 mt-0.5">{ch.statusText}</p>
              )}
            </button>
          );
        })}

        {CHANNEL_TOWER_CONFIG.map((cfg) => {
          const conn = workspace.channels.find((c) => c.channel === cfg.channel);
          const connected = conn && conn.status !== 'DISCONNECTED';
          return (
            <button
              key={cfg.channel}
              ref={setLabelRef(`channel:${cfg.channel}`)}
              type="button"
              onClick={() => {
                setSelectedChannel(cfg.channel);
                updateSelectedCharId(null);
                if (activeSection !== 'channels') onSelectSection('channels');
              }}
              style={{ opacity: 0 }}
              className={`absolute left-0 top-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold shadow-md backdrop-blur-md cursor-pointer ${
                selectedChannel === cfg.channel
                  ? 'border-white bg-emerald-600 text-white'
                  : connected
                    ? 'border-emerald-300/70 bg-slate-900/85 text-emerald-300'
                    : 'border-slate-500/50 bg-slate-900/70 text-slate-400'
              }`}
            >
              {cfg.label} · {connected ? (conn?.status === 'SANDBOX' ? 'Thử nghiệm' : 'Bật') : 'Tắt'}
            </button>
          );
        })}

        <div
          ref={setLabelRef('courier')}
          style={{ opacity: 0 }}
          className="absolute left-0 top-0 rounded-full border border-amber-300 bg-amber-500/95 px-2.5 py-0.5 text-[10px] font-bold text-slate-950 shadow-lg"
        >
          📦 {simState.courierLabel}
        </div>
      </div>

      {/* Bảng lệnh tương tác nhanh khi chọn Nhân Vật trong không gian 3D */}
      {selectedChar && (
        <div className="fixed bottom-20 left-4 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/60 bg-slate-900/92 text-white p-3.5 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-indigo-300">{selectedChar.roleTitle}</p>
              <h4 className="text-sm font-bold">{selectedChar.name}</h4>
            </div>
            <button
              type="button"
              onClick={() => {
                updateSelectedCharId(null);
                onInspectCharacter?.(null);
              }}
              aria-label="Đóng thẻ nhân vật"
              className="rounded-lg p-1 bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="mt-2 text-xs font-semibold text-emerald-300">{selectedChar.statusText}</p>
          <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">{selectedChar.taskDetail}</p>

          {selectedCharActions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {selectedCharActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  disabled={act.disabled}
                  onClick={() => onWorldAction?.(act.command)}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-45 cursor-pointer ${ACTION_BTN_CLS[act.tone]}`}
                >
                  {act.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bảng lệnh tương tác nhanh khi bấm vào Cột Sóng Kênh 3D */}
      {selectedChannel && selectedConn && (
        <div className="fixed bottom-20 left-4 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-emerald-400/60 bg-slate-900/92 text-white p-3.5 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-emerald-300">
                Trạm Sóng Kênh · {CHANNEL_META[selectedChannel].wave}
              </p>
              <h4 className="text-sm font-bold">{CHANNEL_META[selectedChannel].label}</h4>
            </div>
            <button
              type="button"
              onClick={() => setSelectedChannel(null)}
              aria-label="Đóng thẻ kênh"
              className="rounded-lg p-1 bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-200">
            Trạng thái:{' '}
            <strong className="text-emerald-300">
              {selectedConn.status === 'DISCONNECTED'
                ? 'Chưa kết nối'
                : selectedConn.status === 'SANDBOX'
                  ? 'Đang bật Thử nghiệm'
                  : 'Đang phát sóng Thực tế'}
            </strong>
          </p>
          <p className="mt-1 text-[11px] text-slate-300">
            {selectedConn.displayName} ({selectedConn.handle})
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {selectedConn.status === 'DISCONNECTED' ? (
              <>
                <button
                  type="button"
                  disabled={!canManageChannels}
                  onClick={() =>
                    onWorldAction?.({
                      type: 'connect_channel_sandbox',
                      channel: selectedChannel,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-400 bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45 cursor-pointer"
                >
                  <FlaskConical className="w-3 h-3" />
                  <span>Bật Thử nghiệm</span>
                </button>
                <button
                  type="button"
                  disabled={!canManageChannels}
                  onClick={() =>
                    onWorldAction?.({
                      type: 'connect_channel_live',
                      channel: selectedChannel,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-500 bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-45 cursor-pointer"
                >
                  <Radio className="w-3 h-3" />
                  <span>Kết nối Thực tế</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!canManageChannels}
                  onClick={() =>
                    onWorldAction?.({
                      type:
                        selectedConn.status === 'SANDBOX'
                          ? 'connect_channel_sandbox'
                          : 'connect_channel_live',
                      channel: selectedChannel,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-500 bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-45 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Làm mới đồng bộ</span>
                </button>
                <button
                  type="button"
                  disabled={!canManageChannels}
                  onClick={() =>
                    onWorldAction?.({
                      type: 'disconnect_channel',
                      channel: selectedChannel,
                    })
                  }
                  className="rounded-xl border border-rose-500 bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-500 disabled:opacity-45 cursor-pointer"
                >
                  Ngắt kết nối
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() =>
                onWorldAction?.({
                  type: 'select_channel_preview',
                  channel: selectedChannel,
                  section: 'studio',
                })
              }
              className="rounded-xl border border-white/25 bg-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/25 cursor-pointer"
            >
              Xem trước trên Xưởng
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
