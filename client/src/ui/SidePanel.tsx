import { PatchNotes } from "./PatchNotes";
import { useEffect, useState } from "react";
import { MAPS, MAP_IDS, MAX_PLAYERS, killModeLabel, type ChatMessage, type ClueMessage, type IdentityMessage, type PlayerKillMode, type PlayerView, type RoomView } from "@mystery/shared";
import { eventBus, type SelectedActor } from "../bridge/EventBus";
import { clearInviteFromUrl, customServer, inviteCodeFromUrl, isDiscordActivity, normalizeServer, rememberServer } from "../net/endpoint";
import { InventoryPanel } from "./InventoryPanel";
import { Notebook } from "./Notebook";
import { tutorialSeen } from "./tutorialSeen";

interface SidePanelProps {
  status: "idle" | "connecting" | "inroom" | "error";
  error?: string;
  detail?: string;
  room: RoomView | null;
  me: PlayerView | null;
  identity: IdentityMessage | null;
  selected: SelectedActor | null;
  chats: ChatMessage[];
  hasRemoteBomb: boolean;
  clues: ClueMessage[];
  killReadyAt: number;
  /** 튜토리얼 연습방: 방 규칙·명단을 숨긴다 */
  practice: boolean;
}

const NICK_KEY = "mystery-scent:nickname";

/** 방 안에서 닉네임 바꾸기 (로비·결과 화면에서만) */
function RenameBox({ current }: { current: string }) {
  const [draft, setDraft] = useState(current);
  const [editing, setEditing] = useState(false);
  const submit = () => {
    const name = draft.trim();
    if (name && name !== current) {
      saveNickname(name);
      eventBus.emit("ui:rename", { nickname: name });
    }
    setEditing(false);
  };
  if (!editing) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-950 px-3 py-2">
        <span className="text-xs text-slate-400">
          내 닉네임 <strong className="ml-1 text-sm text-white">{current}</strong>
        </span>
        <button
          type="button"
          onClick={() => {
            setDraft(current);
            setEditing(true);
          }}
          className="rounded-lg bg-slate-700 px-2.5 py-1 text-[11px] font-bold text-white"
        >
          이름 바꾸기
        </button>
      </div>
    );
  }
  return (
    <div className="flex gap-2 rounded-xl border border-amber-500/60 bg-slate-950 p-2">
      <input
        autoFocus
        value={draft}
        maxLength={10}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") submit();
          if (event.key === "Escape") setEditing(false);
        }}
        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-white outline-none"
      />
      <button type="button" onClick={submit} className="rounded-lg bg-amber-500 px-3 text-xs font-extrabold text-slate-950">
        저장
      </button>
    </div>
  );
}

function savedNickname(): string {
  try {
    return localStorage.getItem(NICK_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

function loadNickname(): string {
  return savedNickname() || "민수";
}

/** 초대 링크 자동 참가는 페이지당 한 번만 */
let autoJoined = false;

function saveNickname(value: string): void {
  try {
    localStorage.setItem(NICK_KEY, value);
  } catch {
    // 저장소를 못 쓰면 이번 접속에만
  }
}

export function SidePanel({ status, error, detail, room, me, identity, selected, chats, hasRemoteBomb, clues, killReadyAt, practice }: SidePanelProps) {
  const [nickname, setNicknameState] = useState(loadNickname);
  const setNickname = (value: string) => {
    setNicknameState(value);
    saveNickname(value);
  };
  // 초대 링크(?join=코드)로 들어오면 코드를 미리 채운다
  const [invited, setInvited] = useState(inviteCodeFromUrl);
  // 초대받은 방에 들어가면 안내를 지운다 (나중에 나가서 메인으로 와도 다시 뜨지 않게)
  useEffect(() => {
    if (status === "inroom") setInvited("");
  }, [status]);
  const [code, setCode] = useState(invited);
  const joinInvite = (name: string) => {
    if (!name.trim()) return;
    autoJoined = true;
    clearInviteFromUrl();
    saveNickname(name.trim());
    eventBus.emit("ui:join", { nickname: name.trim(), code: invited });
  };
  // 초대 링크: 링크를 열자마자 바로 참가한다. 닉네임은 전에 쓴 것, 없으면 임시 이름(방에서 바꿀 수 있음).
  useEffect(() => {
    if (!invited || autoJoined || status !== "idle") return;
    const name = savedNickname() || `손님${Math.floor(10 + Math.random() * 90)}`;
    // 네트워크 연결 준비(App 쪽 효과)가 끝난 뒤에 참가 요청을 보낸다
    const timer = window.setTimeout(() => joinInvite(name), 100);
    return () => window.clearTimeout(timer);
  }, []);
  const [draft, setDraft] = useState("");
  const inRoom = status === "inroom" && room;
  const playing = Boolean(inRoom && (room.phase === "PLAYING" || room.phase === "DEDUCTION"));
  const channel = me && !me.isAlive ? "GHOST" : "SURVIVOR";
  const [whisper, setWhisper] = useState(false);
  const canWhisper = Boolean(me?.isAlive) && (room?.phase === "PLAYING" || room?.phase === "DEDUCTION");

  return (
    <aside className="flex h-full w-full shrink-0 sm:w-[var(--panel-w)] flex-col border-l border-slate-800 bg-slate-900">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {!inRoom && (
          <form className="space-y-3" onSubmit={(event) => event.preventDefault()}>
            <TutorialPicker />
            <h2 className="text-sm font-extrabold text-amber-300">방 입장</h2>
            {invited && (
              <div className="space-y-2 rounded-xl border border-indigo-500/70 bg-indigo-950/60 p-3">
                <p className="text-xs font-bold text-indigo-100">
                  초대받은 방 <span className="font-mono tracking-widest text-amber-300">{invited}</span>
                  {status === "error" ? "에 들어가지 못했습니다." : "에 들어가는 중…"}
                </p>
                {status === "error" && (
                  <button
                    type="button"
                    onClick={() => joinInvite(nickname)}
                    className="w-full rounded-xl bg-indigo-500 py-2.5 text-sm font-extrabold text-white"
                  >
                    다시 시도
                  </button>
                )}
              </div>
            )}
            <label className="block text-[11px] text-slate-400">
              닉네임
              <input
                value={nickname}
                maxLength={10}
                onChange={(event) => setNickname(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </label>
            <button
              type="button"
              disabled={status === "connecting"}
              onClick={() => eventBus.emit("ui:create", { nickname })}
              className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-50"
            >
              방 만들기
            </button>
            <div className="flex gap-2">
              <input
                value={code}
                maxLength={4}
                placeholder="코드 4자리"
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm uppercase text-white outline-none"
              />
              <button
                type="button"
                disabled={status === "connecting" || code.trim().length !== 4}
                onClick={() => {
                  clearInviteFromUrl();
                  eventBus.emit("ui:join", { nickname, code });
                }}
                className="rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white disabled:opacity-50"
              >
                참가
              </button>
            </div>
            {status === "connecting" && <p className="text-xs text-indigo-300">{detail ?? "연결 중..."}</p>}
            {error && <p className="text-xs text-rose-300">{error}</p>}
            <p className="text-[11px] leading-relaxed text-slate-500">
              이동 확인은 일반 창과 시크릿 창에서 같은 방 코드로 입장하세요. 정식 인원은 4~10명입니다.
            </p>
            <div className="lg:hidden"><PatchNotes /></div>
            {!isDiscordActivity() && <ServerPicker />}
          </form>
        )}

        {inRoom && (
          <>
            {me && !playing && !practice && <RenameBox current={me.nickname} />}
            {!practice && <section>
              <h2 className="mb-2 text-xs font-bold text-slate-400">입장 {room.players.length}/{MAX_PLAYERS}</h2>
              <ul className="flex flex-wrap gap-1.5">
                {room.players.map((player) => (
                  <li key={player.sessionId} className="flex items-center gap-1 rounded-full border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] text-slate-200">
                    {player.isHost ? "방장 " : ""}{player.nickname}{player.profileReady ? ` · ${player.characterName}` : ""}{player.isAlive ? "" : " · 유령"}{player.connected ? "" : " · 재접속 대기"}
                    {me?.isHost && room.phase === "LOBBY" && player.sessionId !== me.sessionId && (
                      <button
                        type="button"
                        title="내보내기"
                        onClick={() => {
                          if (window.confirm(`${player.nickname}님을 방에서 내보낼까요?`)) eventBus.emit("ui:kick", { sessionId: player.sessionId });
                        }}
                        className="ml-0.5 rounded-full px-1 font-black text-rose-400 hover:bg-rose-950"
                      >
                        ✕
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>}

            {inRoom && me && (
              <InventoryPanel room={room} me={me} identity={identity} selected={selected} hasRemoteBomb={hasRemoteBomb} killReadyAt={killReadyAt} practice={practice} />
            )}
            {inRoom && me && room.phase !== "LOBBY" && <Notebook clues={clues} />}

            {!practice && <><section className="rounded-xl border border-slate-700 bg-slate-950 p-3">
              <h2 className="text-xs font-extrabold text-slate-200">맵</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">방장만 로비에서 고릅니다. 규칙은 세 맵 모두 같습니다.</p>
              <div className="mt-2 space-y-1.5">
                {MAP_IDS.map((id) => {
                  const map = MAPS[id];
                  const selected = room.mapId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!me?.isHost || room.phase !== "LOBBY"}
                      onClick={() => eventBus.emit("ui:setMap", { mapId: id })}
                      className={`block w-full rounded-lg border px-2 py-1.5 text-left disabled:cursor-default ${selected ? "border-amber-500/70 bg-amber-500/10" : "border-slate-800"}`}
                    >
                      <span className={`block text-xs font-bold ${selected ? "text-amber-200" : "text-slate-100"}`}>{map.name}</span>
                      <span className="block text-[11px] text-slate-500">{map.desc}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-slate-700 bg-slate-950 p-3">
              <h2 className="text-xs font-extrabold text-slate-200">멀티 규칙 · 플레이어 살인</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                방장만 시작 전에 고릅니다. 금지 모드에서는 NPC만 노릴 수 있습니다. 가능 모드에서도 군인·총기 소지자는 근접 살해할 수 없습니다.
              </p>
              <div className="mt-2 space-y-1.5">
                <ModeOption
                  mode="FORBIDDEN"
                  current={room.playerKillMode}
                  disabled={!me?.isHost || playing}
                  title="플레이어 살인 금지"
                  detail="플레이어를 죽일 수 없습니다."
                />
                <ModeOption
                  mode="ALLOWED"
                  current={room.playerKillMode}
                  disabled={!me?.isHost || playing}
                  title="플레이어 살인 가능"
                  detail="NPC와 동일하게 살인 횟수로 인정됩니다."
                />
              </div>
              {!me?.isHost && <p className="mt-2 text-[11px] text-indigo-300">방장이 고른 규칙: {killModeLabel(room.playerKillMode)}</p>}
              <h3 className="mt-3 text-xs font-extrabold text-slate-200">추리대가 열리는 사망 수 (NPC+플레이어)</h3>
              <div className="mt-1.5 flex gap-1.5">
                {[1, 2, 3].map((value) => (
                  <button
                    key={value}
                    type="button"
                    disabled={!me?.isHost || playing}
                    onClick={() => eventBus.emit("ui:setDeductionMin", { value })}
                    className={`flex-1 rounded-lg border py-1 text-xs font-bold disabled:cursor-default ${room.deductionMinNpc === value ? "border-amber-500 bg-amber-500/15 text-amber-200" : "border-slate-800 text-slate-400"}`}
                  >
                    {value}명
                  </button>
                ))}
              </div>
              <h3 className="mt-3 text-xs font-extrabold text-slate-200">소리 방향 표시</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">총성·폭발·비명이 난 쪽을 화면 가장자리 화살표로 알려 줍니다.</p>
              <div className="mt-1.5 flex gap-1.5">
                {([true, false] as const).map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    disabled={!me?.isHost || playing}
                    onClick={() => eventBus.emit("ui:setSoundDirection", { value })}
                    className={`flex-1 rounded-lg border py-1 text-xs font-bold disabled:cursor-default ${room.soundDirection === value ? "border-amber-500 bg-amber-500/15 text-amber-200" : "border-slate-800 text-slate-400"}`}
                  >
                    {value ? "켜기" : "끄기"}
                  </button>
                ))}
              </div>
            </section></>}

            {room.phase === "LOBBY" && me?.isHost && !practice && (
              <button type="button" onClick={() => eventBus.emit("ui:start", null)} className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950">
                게임 시작
              </button>
            )}
            {room.phase === "LOBBY" && !me?.isHost && (
              <p className="text-xs text-slate-400">방장이 시작할 때까지 대기합니다. WASD 또는 방향키로 움직일 수 있습니다.</p>
            )}
            {playing && !practice && import.meta.env.DEV && (
              <div className="flex gap-2">
                <button type="button" onClick={() => eventBus.emit("ui:setAlive", { alive: false })} className="flex-1 rounded-lg bg-violet-900 px-2 py-1.5 text-[11px] font-bold text-violet-100">
                  사망 처리 (채팅 테스트)
                </button>
                <button type="button" onClick={() => eventBus.emit("ui:setAlive", { alive: true })} className="flex-1 rounded-lg bg-slate-800 px-2 py-1.5 text-[11px] font-bold text-slate-200">
                  부활 (테스트)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex h-56 flex-col border-t border-slate-800 p-3">
        <div className="mb-1 text-[11px] font-bold text-slate-400">
          {channel === "GHOST" ? "유령 채팅" : "생존자 채팅"}
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto text-xs">
          {chats.length === 0 && <p className="text-slate-600">메시지가 없습니다.</p>}
          {chats.map((message, index) => (
            <p key={`${message.at}-${index}`} className={message.channel === "GHOST" ? "text-violet-200" : message.channel === "SYSTEM" ? "text-amber-200" : message.channel === "WHISPER" ? "italic text-teal-200" : "text-slate-200"}>
              <span className="text-slate-500">[{channelTag(message.channel)}]</span> {message.sender}: {message.text}
            </p>
          ))}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const text = draft.trim();
            if (!text || !inRoom) return;
            eventBus.emit("ui:chat", { text, whisper: whisper && canWhisper });
            setDraft("");
          }}
        >
          {canWhisper && (
            <button
              type="button"
              onClick={() => setWhisper(!whisper)}
              title="속삭임: 가까이(220px) 있는 사람에게만 보입니다"
              className={`shrink-0 rounded-lg border px-2 text-[11px] font-bold ${whisper ? "border-teal-400 bg-teal-900/70 text-teal-100" : "border-slate-700 bg-slate-900 text-slate-400"}`}
            >
              {whisper ? "🤫 속삭임" : "전체"}
            </button>
          )}
          <input
            value={draft}
            maxLength={80}
            disabled={!inRoom}
            placeholder={inRoom ? (whisper && canWhisper ? "가까운 사람에게 속삭이기" : "메시지") : "입장 후 채팅"}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={() => eventBus.emit("ui:chatFocus", true)}
            onBlur={() => eventBus.emit("ui:chatFocus", false)}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white outline-none"
          />
          <button type="submit" disabled={!inRoom} className="rounded-lg bg-slate-700 px-2 text-[11px] font-bold text-white disabled:opacity-40">
            전송
          </button>
        </form>
      </div>
    </aside>
  );
}

function ModeOption({
  mode,
  current,
  disabled,
  title,
  detail,
}: {
  mode: PlayerKillMode;
  current: PlayerKillMode;
  disabled: boolean;
  title: string;
  detail: string;
}) {
  const selected = current === mode;
  return (
    <label className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2 py-1.5 ${selected ? "border-amber-500/70 bg-amber-500/10" : "border-slate-800"} ${disabled ? "cursor-default" : ""}`}>
      <input
        type="radio"
        name="playerKillMode"
        className="mt-1"
        checked={selected}
        disabled={disabled}
        onChange={() => eventBus.emit("ui:setKillMode", mode)}
      />
      <span>
        <span className="block text-xs font-bold text-slate-100">{title}</span>
        <span className="block text-[11px] text-slate-500">{detail}</span>
      </span>
    </label>
  );
}

function channelTag(channel: ChatMessage["channel"]): string {
  if (channel === "GHOST") return "유령";
  if (channel === "SYSTEM") return "시스템";
  if (channel === "WHISPER") return "속삭임";
  return "생존";
}

/** 접속 서버 고르기: 기본(Render) 또는 방장 PC 서버(trycloudflare 주소). 바꾸면 새로고침한다. */
function ServerPicker() {
  const current = customServer();
  const [draft, setDraft] = useState(current ?? "");
  const [bad, setBad] = useState(false);
  const apply = (value: string | null) => {
    rememberServer(value);
    const url = new URL(window.location.href);
    url.searchParams.delete("server");
    window.location.replace(url.toString());
  };
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
      <div className="text-[11px] font-bold text-slate-300">접속 서버</div>
      <p className="mt-0.5 break-all text-[11px] text-slate-500">
        지금: {current ? <span className="text-sky-300">{current}</span> : "기본 서버 (Render)"}
      </p>
      <div className="mt-1.5 flex gap-1.5">
        <input
          value={draft}
          placeholder="https://xxxx.trycloudflare.com"
          onChange={(event) => {
            setDraft(event.target.value);
            setBad(false);
          }}
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white outline-none"
        />
        <button
          type="button"
          onClick={() => {
            const url = normalizeServer(draft);
            if (!url) return setBad(true);
            apply(url);
          }}
          className="rounded-lg bg-sky-700 px-2 text-[11px] font-bold text-white"
        >
          적용
        </button>
      </div>
      {bad && <p className="mt-1 text-[11px] text-rose-300">주소 형식이 올바르지 않습니다.</p>}
      {current && (
        <button type="button" onClick={() => apply(null)} className="mt-1.5 text-[11px] font-bold text-slate-400 underline">
          기본 서버로 돌아가기
        </button>
      )}
      <p className="mt-1 text-[10px] leading-relaxed text-slate-600">방장이 내 PC 서버를 켰다면 그 주소를 모두 같이 넣으세요. 링크 끝에 ?server=주소 를 붙여 보내도 됩니다.</p>
    </div>
  );
}

/** 메인 화면: 튜토리얼 고르기 */
function TutorialPicker() {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3">
      <div className="text-xs font-extrabold text-slate-200">처음이라면 직접 해 보는 튜토리얼부터</div>
      <p className="mt-0.5 text-[11px] text-slate-400">혼자서 3~5분 동안 실제로 움직이며 배웁니다.</p>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => eventBus.emit("ui:tutorial", { role: "citizen" })} className="flex-1 rounded-lg border border-emerald-600 bg-emerald-950/60 py-2 text-xs font-bold text-emerald-200">🕵️ 생존자{tutorialSeen("citizen") ? " ✓" : ""}</button>
        <button type="button" onClick={() => eventBus.emit("ui:tutorial", { role: "killer" })} className="flex-1 rounded-lg border border-rose-600 bg-rose-950/60 py-2 text-xs font-bold text-rose-200">🔪 살인마{tutorialSeen("killer") ? " ✓" : ""}</button>
      </div>
    </div>
  );
}
