import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ChatMessage,
  ClueMessage,
  CoopRequestMessage,
  FriskResultMessage,
  IdentityMessage,
  MyCamera,
  RoomView,
  SurveillanceMessage,
  TutorialMessage,
} from "@mystery/shared";
import { findFurniture } from "@mystery/shared";
import { eventBus, type NearbyTarget, type SelectedActor } from "../bridge/EventBus";
import { serverNow } from "../bridge/serverClock";
import { Blueprint } from "./Blueprint";
import { BodyStatusModal } from "./BodyStatusModal";
import { FloorNav } from "./FloorNav";
import { CoopModal, DeductionModal, FriskModal, ResultModal, SurveillanceOverlay, useNow } from "./GameOverlays";
import { Hud } from "./Hud";
import { InAppBanner } from "./InAppBanner";
import { ItemInfoModal } from "./ItemInfoModal";
import { PatchNotes } from "./PatchNotes";
import { SpectateBar } from "./SpectateBar";
import { BombWarning } from "./BombWarning";
import { CameraOverlay, watchNextCamera } from "./CameraOverlay";
import { CctvModal } from "./CctvModal";
import { ManualModal } from "./ManualModal";
import { TutorialDone, TutorialGuide } from "./TutorialGuide";
import { TouchControls, useTouchDevice } from "./TouchControls";
import { ProfileModal } from "./ProfileModal";
import { MurderAlert } from "./MurderAlert";
import { ClueCard, tagOf } from "./ClueCard";
import { ReportButton } from "./ReportButton";
import { StaminaBar } from "./StaminaBar";
import { ReconnectNotice } from "./ReconnectNotice";
import { QuickBar, quickBarShown } from "./QuickBar";
import { loadSlotOrder, orderSlots, saveSlotOrder, swapSlots } from "./slotOrder";
import { SidePanel } from "./SidePanel";
import { TrashModal } from "./TrashModal";

interface NetStatus {
  status: "idle" | "connecting" | "inroom" | "error";
  error?: string;
  detail?: string;
}

export function App() {
  const [net, setNet] = useState<NetStatus>({ status: "idle" });
  const [room, setRoom] = useState<RoomView | null>(null);
  const [sessionId, setSessionId] = useState("");
  const [identity, setIdentity] = useState<IdentityMessage | null>(null);
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [blueprintOpen, setBlueprintOpen] = useState(false);
  const [bodyOpen, setBodyOpen] = useState(false);
  const [nearby, setNearby] = useState<NearbyTarget | null>(null);
  const [selected, setSelected] = useState<SelectedActor | null>(null);
  const [travelOpen, setTravelOpen] = useState(false);
  const [trashBinId, setTrashBinId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [hasRemoteBomb, setHasRemoteBomb] = useState(false);
  const [clues, setClues] = useState<ClueMessage[]>([]);
  const [killReadyAt, setKillReadyAt] = useState(0);
  const [frisk, setFrisk] = useState<FriskResultMessage | null>(null);
  const [coop, setCoop] = useState<CoopRequestMessage | null>(null);
  const [watch, setWatch] = useState<SurveillanceMessage | null>(null);
  const phaseRef = useRef("");
  const [slotOrder, setSlotOrder] = useState(loadSlotOrder);
  const [panelOpen, setPanelOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [itemInfoOpen, setItemInfoOpen] = useState(false);
  const [tutorial, setTutorial] = useState<TutorialMessage | null>(null);
  const [cctvOpen, setCctvOpen] = useState(false);
  const [cameras, setCameras] = useState<MyCamera[]>([]);
  const [viewing, setViewing] = useState<MyCamera | null>(null);
  const camerasRef = useRef({ cameras, viewing });
  camerasRef.current = { cameras, viewing };
  const closeCctv = useCallback(() => setCctvOpen(false), []);
  const [stealth, setStealth] = useState({ offerUntil: 0, stealthUntil: 0 });
  const stealthRef = useRef(stealth);
  stealthRef.current = stealth;
  const stealthNow = useNow(stealth.offerUntil > serverNow() || stealth.stealthUntil > serverNow());
  const touch = useTouchDevice();
  const sessionRef = useRef("");
  const nearbyRef = useRef<NearbyTarget | null>(null);

  useEffect(() => {
    if (sessionRef.current === sessionId) return;
    sessionRef.current = sessionId;
    setIdentity(null);
    setChats([]);
    setSelected(null);
  }, [sessionId]);

  useEffect(() => {
    const offs = [
      eventBus.on("net:status", (status) => {
        setNet(status);
        if (status.status === "idle") {
          setIdentity(null);
          setChats([]);
          setSessionId("");
          setSelected(null);
          setTrashBinId(null);
          setTravelOpen(false);
          setHasRemoteBomb(false);
          setCameras([]);
          setViewing(null);
          setClues([]);
        }
      }),
      eventBus.on("clue", (clue) => setClues((prev) => [...prev, clue].slice(-60))),
      eventBus.on("friskResult", (data) => setFrisk(data)),
      eventBus.on("coopRequest", (data) => setCoop(data)),
      eventBus.on("surveillance", (data) => setWatch(data)),
      eventBus.on("killCooldown", ({ until }) => setKillReadyAt(until)),
      eventBus.on("stealth", (data) => setStealth(data)),
      eventBus.on("myBomb", ({ bomb }) => setHasRemoteBomb(bomb !== null)),
      eventBus.on("myCameras", (data) => setCameras(data.cameras)),
      eventBus.on("cameraView", ({ camera }) => setViewing(camera)),
      eventBus.on("state", (next) => {
        setRoom(next.roomCode ? next : null);
        // 로비로 돌아오면 지난 판의 비밀 정보를 비운다.
        if (next.phase === "LOBBY" && phaseRef.current && phaseRef.current !== "LOBBY") {
          setIdentity(null);
          setCameras([]);
          setViewing(null);
          setClues([]);
          setFrisk(null);
          setCoop(null);
          setWatch(null);
          setSelected(null);
          setKillReadyAt(0);
          setStealth({ offerUntil: 0, stealthUntil: 0 });
        }
        phaseRef.current = next.phase;
      }),
      eventBus.on("session", ({ sessionId: nextId }) => {
        setSessionId((current) => (current === nextId ? current : nextId));
      }),
      eventBus.on("identity", (next) => setIdentity(next)),
      eventBus.on("tutorial", (next) => setTutorial(next)),
      eventBus.on("ui:tutorial", () => setManualOpen(false)),
      eventBus.on("chat", (message) => setChats((prev) => [...prev, message].slice(-50))),
      // 조사 결과는 ClueCard 가 크게 띄우므로 같은 글을 작은 알림으로 또 띄우지 않는다
      eventBus.on("notice", ({ text }) => { if (!tagOf(text)) setNotice(text); }),
      eventBus.on("ui:toggleProfile", () => setProfileOpen((open) => !open)),
      eventBus.on("selected", (actor) => setSelected(actor)),
      eventBus.on("nearby", (target) => {
        nearbyRef.current = target;
        setNearby(target);
        if (!target || target.type !== "portal") setTravelOpen(false);
        if (!target || target.type !== "trash") setTrashBinId(null);
      }),
      eventBus.on("ui:interact", () => {
        const target = nearbyRef.current;
        if (!target) return;
        if (target.type === "portal") setTravelOpen(true);
        else if (target.type === "farm") eventBus.emit("ui:farm", { spotId: target.spotId });
        else if (target.type === "trash") setTrashBinId(target.binId);
        else if (target.type === "corpse") eventBus.emit("ui:inspectCorpse", { corpseId: target.corpseId });
        else if (target.type === "npc") eventBus.emit("ui:talkNpc", { npcId: target.npcId });
        else if (target.type === "camera") eventBus.emit("ui:takeCamera", { cameraId: target.cameraId });
        else if (target.type === "furniture") {
          const item = findFurniture(target.furnitureId);
          if (item && item.lines.length > 0) {
            const line = item.lines[Math.floor(Math.random() * item.lines.length)];
            eventBus.emit("notice", { text: `${item.label}: ${line}` });
          }
        }
        else if (target.type === "landmark") {
          if (target.kind === "laundry") eventBus.emit("ui:wash", null);
          else if (target.kind === "fuse") eventBus.emit("ui:fuse", null);
          else if (target.kind === "breaker") eventBus.emit("ui:breaker", null);
          else if (target.kind === "sink") eventBus.emit("ui:sink", null);
          else if (target.kind === "cctv") setCctvOpen(true);
          else eventBus.emit("ui:callDeduction", null);
        }
      }),
    ];
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if (event.key === "Tab") {
        // Tab: 내 아이템 설명 (채팅 중에도 칸 이동 대신 이 창을 연다)
        event.preventDefault();
        setItemInfoOpen((open) => !open);
        return;
      }
      if (typing) return;
      if (event.code === "KeyC" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat) {
        // 은신 토글: 살인 직후 선택 기회 중이거나 은신 중일 때만 서버로 보낸다. (한글 입력 상태에서도 동작하도록 code 사용)
        const now = serverNow();
        if (stealthRef.current.offerUntil > now || stealthRef.current.stealthUntil > now) {
          event.preventDefault();
          eventBus.emit("ui:stealth", null);
        }
        return;
      }
      if (event.code === "KeyZ" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat) {
        watchNextCamera(camerasRef.current.cameras, camerasRef.current.viewing);
        return;
      }
      if (event.key === "Escape" && camerasRef.current.viewing) {
        eventBus.emit("ui:cameraView", { cameraId: null });
        return;
      }
      if (event.key === "F7") {
        event.preventDefault();
        setBodyOpen((open) => !open);
        return;
      }
      if (event.key === "F5") {
        event.preventDefault();
        setManualOpen((open) => !open);
        return;
      }
      if (event.key === "F8") {
        event.preventDefault();
        eventBus.emit("ui:toggleProfile", null);
        return;
      }
      if (event.key === "F6" || event.key === "m" || event.key === "M") {
        event.preventDefault();
        setBlueprintOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      for (const off of offs) off();
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    // 지속시간이 끝나 자동 해제될 때 알림. 수동 해제로 stealthUntil 이 0이 되면 타이머가 정리된다.
    const left = stealth.stealthUntil - serverNow();
    if (left <= 0) return;
    const timer = window.setTimeout(() => eventBus.emit("notice", { text: "은신이 자동으로 해제되었습니다." }), left);
    return () => window.clearTimeout(timer);
  }, [stealth.stealthUntil]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // 추리 투표가 시작되면 열려 있던 창·서랍을 닫아 투표 화면이 바로 보이게 한다 (휴대폰에서 가려지던 문제)
  const phase = room?.phase;
  useEffect(() => {
    if (phase !== "DEDUCTION") return;
    setPanelOpen(false);
    setProfileOpen(false);
    setBlueprintOpen(false);
    setBodyOpen(false);
    setTravelOpen(false);
    setManualOpen(false);
    setItemInfoOpen(false);
    setTrashBinId(null);
    setCctvOpen(false);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, [phase]);

  const serverMe = room?.players.find((player) => player.sessionId === sessionId) ?? null;
  // 가방은 내가 정한 순서로 보여 준다 (퀵슬롯·가방 창 모두)
  const me = serverMe && { ...serverMe, inventory: orderSlots(serverMe.inventory, slotOrder) };
  const swapSlot = (a: string, b: string) => {
    if (!me) return;
    const next = swapSlots(me.inventory.map((slot) => slot.uid), a, b);
    setSlotOrder(next);
    saveSlotOrder(next);
  };
  const quickShown = Boolean(net.status === "inroom" && room && me && quickBarShown(room, me));
  const inRoom = net.status === "inroom" && Boolean(room);
  const activeBin = trashBinId ? room?.trashBins.find((bin) => bin.id === trashBinId) ?? null : null;
  const nearbyLabel = nearby && !travelOpen && !activeBin && !touch ? nearby.label : null;
  const isFarming = Boolean(me && me.farmingUntil > serverNow());

  return (
    <div className="relative flex h-full flex-col">
      <InAppBanner />
      <Hud
        room={room}
        me={me}
        inRoom={inRoom}
        practice={tutorial !== null}
        onLeave={() => {
          // 게임 중에는 실수로 누르지 않게 한 번 묻는다
          const playing = room?.phase === "PLAYING" || room?.phase === "DEDUCTION";
          if (playing && !tutorial && !window.confirm("게임에서 나가 메인 화면으로 갈까요?")) return;
          setPanelOpen(false);
          eventBus.emit("ui:leave", null);
        }}
        onProfile={() => setProfileOpen(true)}
        onBlueprint={() => setBlueprintOpen(true)}
        onBodyStatus={() => setBodyOpen(true)}
        onTogglePanel={() => setPanelOpen((open) => !open)}
        onManual={() => setManualOpen(true)}
        onItemInfo={() => setItemInfoOpen(true)}
      />
      <div className="relative flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <div id="game-root" className="h-full" />
          {!inRoom && (
            <div className="absolute inset-0 z-10 hidden items-center justify-center p-8 lg:flex">
              <div className="max-h-full w-full max-w-xl overflow-y-auto">
                <PatchNotes large />
              </div>
            </div>
          )}
          {isFarming && (
            <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-lg border border-sky-400/70 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-sky-200">
              파밍 중...
            </div>
          )}
          {inRoom && tutorial && !tutorial.done && <TutorialGuide guide={tutorial} touch={touch} />}
          {inRoom && me?.isAlive && room?.phase === "PLAYING" && <CameraOverlay cameras={cameras} viewing={viewing} touch={touch} />}
          {touch && inRoom && <TouchControls nearby={nearby} />}
          {inRoom && me && me.isAlive && (room?.phase === "PLAYING" || room?.phase === "DEDUCTION") && <StaminaBar me={me} touch={touch} />}
          {inRoom && room && me && (
            <QuickBar room={room} me={me} identity={identity} selected={selected} hasRemoteBomb={hasRemoteBomb} killReadyAt={killReadyAt} touch={touch} onSwap={swapSlot} nearbyLabel={nearbyLabel} />
          )}
          {nearbyLabel && !quickShown && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-lg border border-amber-400/70 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-amber-100">
              E · {nearbyLabel}
            </div>
          )}
        </div>
        {/* 넓은 화면: 오른쪽 고정 패널 / 좁은 화면: 버튼으로 여닫는 서랍 (입장 전에는 항상 표시) */}
        <div
          className={`${!inRoom || panelOpen ? "absolute inset-0 z-[27] flex justify-end bg-slate-950/60" : "hidden"} lg:static lg:inset-auto lg:z-auto lg:flex lg:bg-transparent`}
        >
          {inRoom && (
            <button
              type="button"
              aria-label="패널 닫기"
              onClick={() => setPanelOpen(false)}
              className="absolute top-2 right-2 z-10 rounded-lg bg-slate-800 px-3 py-2 text-sm font-bold text-slate-200 sm:static sm:m-2 sm:self-start lg:hidden"
            >
              ✕
            </button>
          )}
          <SidePanel status={net.status} error={net.error} detail={net.detail} room={room} me={me} identity={identity} selected={selected} chats={chats} hasRemoteBomb={hasRemoteBomb} clues={clues} killReadyAt={killReadyAt} practice={tutorial !== null} />
        </div>
      </div>
      {profileOpen && <ProfileModal room={room} me={me} identity={identity} onClose={() => setProfileOpen(false)} />}
      {blueprintOpen && (
        <Blueprint
          floor={me?.floor ?? "FLOOR_1"}
          mapId={room?.mapId ?? "MANSION"}
          me={me ? { x: me.x, y: me.y } : null}
          killer={identity?.isKiller === true && room?.phase !== "LOBBY"}
          corpsePins={room?.corpsePins ?? []}
          onClose={() => setBlueprintOpen(false)}
        />
      )}
      {bodyOpen && <BodyStatusModal me={me} onClose={() => setBodyOpen(false)} />}
      {travelOpen && nearby?.type === "portal" && <FloorNav portal={nearby.portal} onClose={() => setTravelOpen(false)} />}
      {manualOpen && <ManualModal canPractice={!inRoom} onClose={() => setManualOpen(false)} />}
      {cctvOpen && room && me && <CctvModal mapId={room.mapId} startFloor={me.floor} onClose={closeCctv} />}
      {itemInfoOpen && <ItemInfoModal me={me} onClose={() => setItemInfoOpen(false)} />}
      {stealth.offerUntil > stealthNow && (
        <button
          type="button"
          onClick={() => {
            eventBus.emit("ui:stealth", null);
            setStealth((s) => ({ ...s, offerUntil: 0 }));
          }}
          className={`absolute ${touch ? "top-14 left-[14rem] px-5 py-3 text-base" : "top-16 right-4 px-4 py-2 text-sm"} z-30 rounded-xl border border-violet-400 bg-violet-700/90 font-extrabold text-white shadow-xl`}
        >
          {/* 휴대폰은 C 키가 없어 버튼을 누른다. 오른쪽 능력 버튼(T)과 겹치지 않게 왼쪽 위에 둔다 */}
          은신하기{touch ? "" : " [C]"} ({Math.ceil((stealth.offerUntil - stealthNow) / 1000)}초)
        </button>
      )}
      {stealth.stealthUntil > stealthNow && (
        <button
          type="button"
          onClick={() => eventBus.emit("ui:stealth", null)}
          className={`absolute ${touch ? "top-14 left-[14rem] border border-violet-500 px-4 py-2.5 text-sm" : "top-16 right-4 px-3 py-1.5 text-xs"} z-20 rounded-lg bg-violet-950/90 font-bold text-violet-200`}
        >
          은신 중 {Math.ceil((stealth.stealthUntil - stealthNow) / 1000)}초 · {touch ? "눌러서 해제" : "[C] 해제 · 감시에는 보임"}
        </button>
      )}
      {watch && <SurveillanceOverlay data={watch} mapId={room?.mapId ?? "MANSION"} onClose={() => setWatch(null)} />}
      {frisk && <FriskModal data={frisk} onClose={() => setFrisk(null)} />}
      {coop && <CoopModal data={coop} onClose={() => setCoop(null)} />}
      {room?.phase === "DEDUCTION" && me && <DeductionModal key={room.phaseEndsAt} room={room} me={me} />}
      {room?.phase === "RESULT" && !tutorial && <ResultModal room={room} />}
      {tutorial?.done && <TutorialDone guide={tutorial} />}
      {activeBin && me && <TrashModal bin={activeBin} me={me} onClose={() => setTrashBinId(null)} />}
      {inRoom && room && <SpectateBar room={room} sessionId={sessionId} />}
      {inRoom && room && (
        <BombWarning
          bombRooms={room.bombRooms}
          me={me ? { floor: me.floor, x: me.x, y: me.y, isAlive: me.isAlive } : null}
          active={room.phase === "PLAYING" || room.phase === "DEDUCTION"}
        />
      )}
      {inRoom && room && room.phase !== "LOBBY" && <MurderAlert deathCount={room.deathCount} phase={room.phase} low={tutorial !== null} />}
      <ReconnectNotice />
      {inRoom && <ClueCard />}
      {inRoom && room && me && <ReportButton room={room} me={me} />}
      {notice && (
        <div className={`pointer-events-none absolute z-40 w-fit ${tutorial
          ? "top-14 right-2 left-[16.5rem] mx-auto lg:right-[calc(var(--panel-w)+10px)] lg:left-[21.5rem] max-lg:portrait:top-[14.5rem] max-lg:portrait:left-2"
          : "top-14 left-1/2 w-max max-w-[90vw] -translate-x-1/2"} rounded-lg border border-amber-500/70 bg-slate-950/95 px-4 py-2 text-center text-xs font-semibold text-amber-100`}>
          {notice}
        </div>
      )}
    </div>
  );
}
