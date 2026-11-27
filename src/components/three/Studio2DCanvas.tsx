'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  FlaskConical,
  PlugZap,
  Radio,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  AppSection,
  CalendarPostJob,
  ChannelId,
  Workspace,
} from '@/types/saas';
import {
  CHANNEL_TOWER_CONFIG,
  ROOM_3D_LIST,
  deriveWorldSimulationState,
  getCharacterQuickActions,
  type CharacterLiveState,
  type SceneActivityEvent,
  type WorldActionCommand,
} from './worldConfig';
import { CHANNEL_META } from '@/utils/channelRules';

interface Studio2DCanvasProps {
  activeSection: AppSection;
  workspace: Workspace;
  calendarJobs: CalendarPostJob[];
  sceneEvent: SceneActivityEvent | null;
  lightingMode: 'day' | 'night';
  selectedCharId?: string | null;
  fallbackNotice?: string | null;
  onSelectSection: (section: AppSection) => void;
  onSelectCharId?: (charId: string | null) => void;
  onWorldAction?: (command: WorldActionCommand) => void;
  onRetry3D?: () => void;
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

export const Studio2DCanvas: React.FC<Studio2DCanvasProps> = ({
  activeSection,
  workspace,
  calendarJobs,
  sceneEvent,
  lightingMode,
  selectedCharId,
  fallbackNotice,
  onSelectSection,
  onSelectCharId,
  onWorldAction,
  onRetry3D,
}) => {
  const [selectedChannel, setSelectedChannel] = useState<ChannelId | null>(null);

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

  const selectedChar: CharacterLiveState | null =
    simState.characters.find((c) => c.id === selectedCharId) ?? null;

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
  const isNight = lightingMode === 'night';

  return (
    <div
      className={`fixed inset-0 z-0 overflow-y-auto transition-colors ${
        isNight
          ? 'bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white'
          : 'bg-gradient-to-br from-sky-100 via-indigo-50 to-slate-100 text-slate-900'
      }`}
      aria-label="Không gian Studio 2D kinh điển"
    >
      <div className="mx-auto max-w-6xl px-4 pt-24 pb-28 sm:pt-28 lg:pl-72 space-y-4">
        {/* Thông báo chế độ 2D / Fallback mượt mà */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs shadow-sm ${
            isNight
              ? 'border-indigo-400/30 bg-slate-900/75 text-slate-200'
              : 'border-indigo-200 bg-white/85 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
            <span>
              {fallbackNotice ??
                'Đang chạy chế độ Studio 2D Kinh Điển (tắt WebGL để đạt tốc độ cao và tiết kiệm pin tối đa).'}
            </span>
          </div>
          {onRetry3D && (
            <button
              type="button"
              onClick={onRetry3D}
              className="rounded-xl bg-indigo-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              Thử bật lại Không Gian 3D
            </button>
          )}
        </div>

        {/* Giao liên dữ liệu */}
        {simState.courierActive && (
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-400/95 px-3.5 py-1 text-xs font-bold text-slate-950 shadow-md">
            <Activity className="w-3.5 h-3.5 animate-pulse" />
            <span>Giao Liên Dữ Liệu: {simState.courierLabel}</span>
          </div>
        )}

        {/* Sơ đồ 5 phòng nghiệp vụ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ROOM_3D_LIST.map((room) => {
            const isCurrent = room.id === activeSection;
            const roomChars = simState.characters.filter((c) => c.roomId === room.id);
            return (
              <div
                key={room.id}
                className={`rounded-2xl border p-4 transition shadow-sm ${
                  isCurrent
                    ? isNight
                      ? 'border-indigo-400 bg-indigo-950/75 ring-2 ring-indigo-400/40'
                      : 'border-indigo-500 bg-white ring-2 ring-indigo-500/20'
                    : isNight
                      ? 'border-white/15 bg-slate-900/65 hover:border-indigo-400/50'
                      : 'border-slate-200/80 bg-white/80 hover:border-indigo-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection(room.id)}
                  className="w-full text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                      {room.shortName}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        Đang mở
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-1 text-[11px] ${
                      isNight ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {room.realLifeRole}
                  </p>
                </button>

                <div className="mt-3 space-y-1.5">
                  {roomChars.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        onSelectCharId?.(ch.id);
                        setSelectedChannel(null);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition cursor-pointer ${
                        selectedCharId === ch.id
                          ? 'border-amber-400 bg-amber-500/15'
                          : isNight
                            ? 'border-white/10 bg-white/5 hover:bg-white/10'
                            : 'border-slate-200 bg-slate-50 hover:bg-indigo-50/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">
                          {ch.name} ·{' '}
                          <span className="font-normal opacity-75">{ch.roleTitle}</span>
                        </p>
                        <p className="truncate text-[10px] opacity-80">{ch.statusText}</p>
                      </div>
                      <Users className="w-3.5 h-3.5 shrink-0 opacity-60" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Trạm 6 cột sóng kênh */}
          <div
            className={`rounded-2xl border p-4 shadow-sm ${
              isNight
                ? 'border-emerald-400/25 bg-slate-900/75'
                : 'border-emerald-200 bg-white/85'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                <PlugZap className="w-3.5 h-3.5 text-emerald-500" />
                6 Trạm Kênh Đồng Bộ
              </span>
              <span className="text-[10px] font-semibold opacity-75">
                {workspace.channels.filter((c) => c.status !== 'DISCONNECTED').length}/6 bật
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {CHANNEL_TOWER_CONFIG.map((cfg) => {
                const conn = workspace.channels.find((c) => c.channel === cfg.channel);
                const connected = conn && conn.status !== 'DISCONNECTED';
                return (
                  <button
                    key={cfg.channel}
                    type="button"
                    onClick={() => {
                      setSelectedChannel(cfg.channel);
                      onSelectCharId?.(null);
                    }}
                    className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition cursor-pointer ${
                      selectedChannel === cfg.channel
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : connected
                          ? isNight
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : isNight
                            ? 'border-white/10 bg-white/5 text-slate-400'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <span className="truncate">{cfg.label}</span>
                    <span className="text-[10px]">
                      {connected
                        ? conn?.status === 'SANDBOX'
                          ? 'Thử'
                          : 'Bật'
                        : 'Tắt'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Thẻ điều khiển nhanh nhân vật ở chế độ 2D */}
      {selectedChar && (
        <div className="fixed bottom-20 left-4 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/50 bg-slate-900/95 text-white p-3.5 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-indigo-300">
                {selectedChar.roleTitle}
              </p>
              <h4 className="text-sm font-bold">{selectedChar.name}</h4>
            </div>
            <button
              type="button"
              onClick={() => onSelectCharId?.(null)}
              aria-label="Đóng thẻ nhân vật"
              className="rounded-lg p-1 bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="mt-2 text-xs font-semibold text-emerald-300">
            {selectedChar.statusText}
          </p>
          <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
            {selectedChar.taskDetail}
          </p>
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

      {/* Thẻ điều khiển nhanh Trạm Kênh ở chế độ 2D */}
      {selectedChannel && selectedConn && (
        <div className="fixed bottom-20 left-4 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-emerald-400/50 bg-slate-900/95 text-white p-3.5 shadow-2xl backdrop-blur-xl">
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
