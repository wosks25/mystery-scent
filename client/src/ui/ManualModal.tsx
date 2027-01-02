import { useEffect, useState } from "react";
import {
  BLACKOUT_VISION_RADIUS,
  FARM_DEDUCTION_TOOLS,
  FARM_SPOTS,
  FARM_SUPPORT_ITEMS,
  ITEMS,
  JOBS,
  DISABLED_JOBS,
  JOB_IDS,
  JOB_START_ITEM,
  MAX_PLAYERS,
  MIN_PLAYERS,
  START_ITEM_COUNT,
  START_ITEM_POOL,
  VISION_RADIUS,
  WEAPON_CLASS_ITEMS,
  type ItemCategory,
  type ItemId,
} from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";
import { useBackdropClose } from "./useBackdropClose";

const CATEGORY_LABEL: Record<ItemCategory, string> = {
  MURDER_WEAPON: "살해도구 (살인마만 사용)",
  MURDER_SUPPORT: "살인 보조 · 소지형 패시브",
  DEDUCTION_TOOL: "추리·조사 도구",
  EVIDENCE: "증거품 (부산물)",
};

interface Page {
  title: string;
  body: Array<string | [string, string]>;
}

/** 게임에서 실제로 얻을 수 있는 아이템 (시작 도구·직업 고정 도구·파밍). 구현만 되고 얻을 수 없는 아이템은 설명서에서 뺀다. */
const OBTAINABLE = new Set<ItemId>([
  ...START_ITEM_POOL,
  ...(Object.values(JOB_START_ITEM) as ItemId[]),
  ...FARM_SPOTS.flatMap((spot) => spot.pool),
  ...FARM_DEDUCTION_TOOLS,
  ...FARM_SUPPORT_ITEMS,
  ...(Object.values(WEAPON_CLASS_ITEMS).flat() as ItemId[]),
]);

function pages(): Page[] {
  const items = (cat: ItemCategory): Array<[string, string]> =>
    Object.values(ITEMS)
      .filter((def) => def.category === cat && (cat === "EVIDENCE" || OBTAINABLE.has(def.id)))
      .map((def) => [def.name, `${def.desc}${def.who ? ` (사용: ${def.who})` : ""}`]);
  return [
    {
      title: "게임 흐름",
      body: [
        `${MIN_PLAYERS}~${MAX_PLAYERS}명이 함께합니다 (정식 인원 4~${MAX_PLAYERS}명). 방장이 로비에서 맵(맨션·향수·사죄)과 규칙을 고릅니다.`,
        `모두 이름·나이·성별·직업과 랜덤 도구 ${START_ITEM_COUNT}개를 받습니다. 시작 3초 뒤 그중 1명이 몰래 살인마가 됩니다.`,
        "살인마는 NPC와 플레이어를 죽이고, 시민은 단서를 모아 1층 추리대에서 살인마를 지목합니다.",
        ["시민 승리", "추리에서 살인마 지목 / 살인마가 5분 안에 첫 살인 실패(이미 넣은 독·시한폭탄·드라이아이스는 결과까지 기다림) / 살인마가 게임을 떠남(끊긴 뒤 30초 안에 못 돌아온 경우 포함) / 살인마가 폭탄에 휘말려 죽음"],
        ["살인마 승리", "NPC+플레이어 합산 사망 5명(6~7인 판 6명, 8~10인 판 7명) / 오추리·동점·무투표 / 살아남은 시민 없음 / 살아남은 시민과 살인마가 1:1 (3명 이상으로 시작한 판)"],
        ["살인마 포기", "살인마는 첫 살인 전에 한 번 가방 창의 [살인마 포기하기]로 역할을 넘길 수 있습니다. 다른 생존자 중 한 명이 새 살인마가 됩니다. 독을 주입했거나 폭탄·드라이아이스를 설치한 뒤에는 포기할 수 없습니다."],
        ["연결이 끊기면", "30초 안에 다시 연결되면 역할·가방 그대로 이어서 합니다. 새로고침해도 됩니다. 그동안 캐릭터는 그 자리에 서 있어 죽을 수 있습니다. [나가기]를 누르면 바로 나갑니다."],
        ["시체 신고", "시체가 시야(320px) 안에 보이면 왼쪽에 빨간 [🚨 시체 신고] 버튼이 뜹니다. 누르거나 G 키로 신고하면 모두의 비상도(F6)에 💀 위치가 표시됩니다. 다가가지 않아도 되므로 피가 묻지 않습니다. 시체 앞에서 E로 확인해도 신고됩니다. 아무도 신고하지 않으면 사망 60초 뒤 자동으로 공개됩니다."],
        ["직업", "의사·경찰은 매 판 반드시 나옵니다. 감식반은 발자국을 90초까지 보고 돋보기·시체상태·루미놀을 쓸 수 있습니다. Q 능력(휴대폰은 몸상태 위 버튼): 정비공 원격 퓨즈(6분) / 학생 전력 질주 3초 +25%(45초, 발소리 커짐) / 기자 긴급 속보 — 가장 최근 시체가 있는 층을 모두에게 알림(판당 1번). 기자는 순찰 NPC에게서 최근 5분·5명까지 듣습니다. 탐정은 돋보기로 범행 경과 시간도 보고 T 쿨타임이 7초입니다. 플레이어 살인 금지 방에는 군인이 나오지 않습니다."],
        ["시작 도구", "모두 5개를 받습니다: 직업 확정 도구 1개 + 랜덤 도구. 살인마는 랜덤 도구 1개 대신 근접 흉기(식칼·단도·야구방망이·파이프·밧줄·넥타이 중 하나)를 받습니다. 살인마 포기로 새로 뽑힌 사람도 가방에 자리가 있으면 근접 흉기 1개를 받습니다."],
        ["파밍", "가구의 노란 표시 앞에서 E로 줍습니다. 살해도구 25%(근접 60 · 독 25 · 원거리 10 · 폭발 5) · 살인 보조도구 20%(비옷·소음기·레이저사이트·증거인멸봉투·얼음) · 추리도구 55%. 시작 도구로 받는 무기도 같은 근접·독·원거리·폭발 비율로 정해집니다."],
        ["감시카메라", "쓰면 서 있는 자리에 설치됩니다(최대 3개). 카메라는 설치한 사람에게만 보이고, 2초마다 깜빡이는 작은 붉은 점은 누구나 볼 수 있습니다. Z(휴대폰은 [감시카메라 보기])를 누르면 시야가 카메라로 옮겨 가 실시간으로 봅니다. 보는 동안에는 움직이거나 물건을 쓸 수 없고 몸은 그 자리에 남습니다. 은신한 살인마는 찍히지 않고, 정전 중에는 바로 앞만 보입니다. 카메라 앞에서 E로 회수합니다."],
        ["CCTV", "맨션·향수 1층 관리실, 사죄 1층 행정실의 CCTV 모니터 앞에서 E를 누르면 층을 골라 계단·엘리베이터 쪽 화면을 실시간으로 봅니다. 정전 중엔 꺼지고, 은신한 살인마는 찍히지 않습니다."],
        ["속삭임", "채팅 옆 🤫 버튼을 켜면 같은 층 220px 안에 있는 사람에게만 말이 보입니다."],
        ["유령 관전", "죽으면 위쪽 [관전]으로 다른 사람을 따라가며 볼 수 있습니다."],
        ["순찰 NPC", "복도를 도는 NPC에게 E로 말을 걸면 최근 3분 안에 지나간 사람을 알려줍니다 (은신 중인 살인마는 못 봄)."],
        ["플레이어 살인", "방장이 로비에서 허용·금지를 고릅니다. 새 방은 '금지'로 시작합니다 (금지면 살인마는 NPC만 죽일 수 있음)."],
        ["살인 알림", "누가 죽으면 모든 화면에 '어딘가에서 살인이 발생하였습니다'가 뜨고 위쪽 사망 수가 바로 올라갑니다. 장소는 알려주지 않습니다."],
      ],
    },
    {
      title: "추리대 · 투표",
      body: [
        "NPC와 플레이어를 합쳐 방장 설정 수(1~3명) 이상 죽으면 추리대가 열립니다. (맨션: 1층 로비 · 향수: 1층 식당 · 사죄: 1층 교무실)",
        "생존자 3명 이상(생존자가 3명 이하면 2명)이 추리대 주변에 모여야 소집됩니다.",
        "한 게임에 단 1번! 최다 득표자가 살인마면 시민 승리, 틀리거나 동점이면 즉시 살인마 승리입니다.",
        "추리 중에는 아무도 죽지 않습니다. 이미 주입한 독이나 설치한 폭탄으로도 죽지 않습니다.",
        "투표 목록에는 캐릭터 이름과 닉네임이 함께 나옵니다.",
      ],
    },
    {
      title: "살인마 특수 기능",
      body: [
        ["NPC 위치", "살인마가 F6 비상도를 열면 살아 있는 NPC 전원이 빨간 점으로 실시간 표시됩니다."],
        ["넘기기·훔치기", "상대에게 바짝 붙어 내 물건을 몰래 넣거나(누명) 상대 물건을 훔칩니다. 둘이 대기시간 2분을 함께 씁니다. 근처에 경찰이 있으면 불가."],
        ["총기 명중", "군인 90%(저격도 90%), 경찰 일반 90%·저격 80%, 그 밖의 남성 일반 90%·저격 50%, 그 밖의 여성 일반 70%·저격 30%. 사거리 끝으로 갈수록 최대 30%까지 떨어집니다. 빗나가도 총성은 모두에게 들립니다."],
        ["장거리 저격", "석궁(남성), 기관총·소총(군인·경찰 또는 레이저사이트)으로 먼 대상을 쏠 수 있습니다. 저격이 빗나가면 120초 알리바이 타이머."],
        ["살인 후 은신", "둔기·교살·총기 살해 직후 10초 안에 C를 눌러 고르면 30초간 은신. 모습과 발자국은 안 보이지만 피웅덩이를 밟아 묻는 피·자동문 열림·문소리는 그대로 남고, 플레이어 감시에도 보입니다. 은신 중 C를 다시 누르면 해제."],
        ["살인 쿨타임", "살해 후 1분 동안 다음 살해 불가."],
        ["정전", `퓨즈(맨션 옥상 504호 배전반 · 향수 1층 관리실 · 사죄 2층 설비실)는 살인마만 내릴 수 있습니다. 정전되면 야외·옥상까지 모든 층의 시야가 ${BLACKOUT_VISION_RADIUS}px로 줄어 바짝 붙어야 서로 보입니다(살인마·손전등 예외). 누구나 차단기나 배전반 퓨즈를 올려 복구할 수 있습니다.`],
        ["얼음 퓨즈", "얼음을 퓨즈에 올려두면 40초 뒤 녹아 정전됩니다. 그사이 알리바이를 만드세요. 녹기 전에는 누구든 퓨즈 앞에서 E로 치울 수 있습니다."],
        ["잠긴 상자", "향수 창고 공구상자 · 사죄 체육창고 상자는 살인마만 뒤질 수 있습니다."],
        ["방어 규칙", "군인은 근접 살해와 가까운(180px 안, 또는 저격이 안 되는 총) 총격에 면역입니다 (독·저격·폭탄·드라이아이스로는 죽습니다). 총기 소지자는 근접 살해 불가 (독·저격·폭탄·드라이아이스만)."],
        ["드라이아이스 냉기", "드라이아이스가 터진 방(복도·야외면 그 주변)에는 90초 동안 바닥에 냉기 안개가 깔려 누구나 볼 수 있습니다."],
        ["후추스프레이", "누구나 사용. 고른 플레이어(안 고르면 160px 안 시야에서 가장 가까운 플레이어)를 2.5초 멈춰 세웁니다. 살인마가 뿌리면 0.5초. 벽 너머·은신 중인 사람에게는 안 됩니다. 3회."],
        ["폭탄", "폭탄이 설치된 방은 누구에게나 빨갛게 깜빡이고 남은 시간이 보이며, 방 안에 들어가면 화면 가장자리가 붉어지고 삐삐 소리가 납니다. 터지면 방 안의 모두(설치한 살인마 포함)가 죽습니다. 플레이어 살인 금지 방에서도 폭탄만은 플레이어를 죽입니다."],
      ],
    },
    {
      title: "시야 · 소리",
      body: [
        ["시야", `반경 ${VISION_RADIUS}px. 벽과 닫힌 문에 가려집니다. 죽은 사람(유령)은 전부 봅니다.`],
        ["손전등", "정전 중에 켜면 10초간 내 시야가 돌아옵니다."],
        ["모두에게 들리는 소리", "총성·폭발음·비명은 어느 층에 있든 모두에게 같은 크기로 들립니다. 같은 층이면 화면 가장자리 화살표가 소리 난 쪽을 가리키고, 다른 층이면 위쪽에 'n층에서 총성'처럼 표시됩니다. 방장이 로비에서 끌 수 있습니다."],
        ["소리 없는 살인", "밧줄·넥타이·독·드라이아이스·석궁은 소리가 나지 않습니다. 칼·둔기는 비명이 납니다. 소음기를 가지고 있으면 총성도 사라집니다."],
        ["녹음테이프", "쓰면 같은 층에 가짜 비명이 울립니다."],
        ["음량", "위쪽 🔊 버튼으로 음량을 조절하거나 끕니다 (브라우저에 기억)."],
      ],
    },
    {
      title: "몸 상태 · 세척",
      body: [
        ["씻기", "세면대나 세탁기에서 혈흔·흙·먼지를 한 번에 씻습니다. 무엇을 씻든 옷이 젖어 씻은 티가 납니다(몸상태로 보임)."],
        ["혈흔 3단계", "보임(피웅덩이 48px 접촉·출혈 살해) → 씻음(옷이 젖음) → 없음. 몸상태 확인은 '보임'만, 루미놀은 '씻음'까지 잡아냅니다."],
        ["흙", "야외에 나가면 묻습니다."],
        ["먼지", "먼지 쌓인 곳(맨션 2층 창고·옥상 501호, 향수 여객선 화물칸)에 들어가면 묻습니다."],
        ["옷 젖음", "실내에서 80초, 야외에서는 훨씬 빨리 마릅니다. 씻거나 달리다 지치면 젖습니다."],
        ["달리기", "PC는 Shift를 누르는 동안, 휴대폰은 조이스틱 위(세로 화면은 오른쪽) [🏃 달리기] 버튼으로 켜고 끕니다. 15% 빨라지고 발소리가 크게 납니다. 약 6초 달리면 스태미너가 바닥나 지치고, 땀에 옷이 젖으며 스태미너가 다 찰 때까지(10초) 못 달립니다."],
        ["뭉침 경고", "생존자 2명 이상이 10초 넘게 붙어 있으면 살인마에게 어느 구역인지 경고가 갑니다."],
        ["발자국", "피가 묻으면 붉은 발자국, 흙이 묻으면 갈색 발자국, 옷이 젖으면 물 발자국이 남습니다. 발자국은 1.5초 뒤 사라집니다 (감식반은 90초까지 봄)."],
        ["몸에 묻은 피", "피가 '보임' 상태인 사람은 몸에 붉은 얼룩이 보여 누구나 알아볼 수 있습니다."],
        ["비옷", "착용 중 혈흔을 한 번 막고 피묻은 비옷(증거품)으로 바뀝니다."],
      ],
    },
    {
      title: "흔적 종류 (시체상태 / 돋보기)",
      body: [
        ["사용 직업", "시체상태: 의사·의대생·경찰·감식반 / 돋보기: 경찰·탐정·의대생·감식반 / 독판별: 의사. 누가 보든 같은 문구가 나옵니다."],
        ["총기", "탄환 상처 / 탄피"],
        ["석궁", "굵은 화살대 / 화살깃·화살 흠집"],
        ["둔기 (방망이·파이프)", "시퍼런 멍 / 쓰러진 집기·부딪힌 자국"],
        ["교살 (밧줄·넥타이)", "목의 압박 자국 / 찢어진 천 조각·단추"],
        ["칼 (식칼·단도)", "찔린 자상 / 비어 있는 칼집"],
        ["베기 · 톱 · 가는 줄", "베인 상처·톱니 상처·목 절단 / 칼집·톱니 조각·흐트러짐 (해당 흉기는 아직 얻을 수 없음)"],
        ["폭탄", "까맣게 그을림 / 그을음·파편"],
        ["독 · 드라이아이스", "외상 없음 / 흔적 없음 (독판별만 종류를 알려줌)"],
        ["돋보기 문구", "시체가 놓인 장소(방·복도·화장실·창고·운동장·해변·여객선 등)에 따라 문장이 달라집니다."],
        ["현장 추가 단서", "칼·둔기·교살 같은 근접 살인은 65% 확률로 범인의 프로필 한 가지(성별 / 나이대 / 직업군 / 옷 색 계열)가 흔적으로 남고, 돋보기로 보면 [현장 추가 단서]로 나옵니다. 총·독·폭탄 살인에는 남지 않습니다. 직업군: 의료·생활(의사·의대생·감식반) / 현장·제복(경찰·군인·탐정·정비공) / 사무·학업(회사원·기자·학생). 옷 색: 붉은·노란 / 푸른·초록 / 보라·회색. 증거인멸봉투를 쓰면 사라집니다."],
        ["증거인멸 후", "둘 다 이상 없음. 단, 독살은 의사의 독판별로 여전히 알아낼 수 있고, 피웅덩이는 지워지지 않습니다."],
      ],
    },
    { title: "직업", body: JOB_IDS.filter((id) => !DISABLED_JOBS.includes(id)).map((id) => [JOBS[id].name, JOBS[id].passive] as [string, string]) },
    { title: CATEGORY_LABEL.MURDER_WEAPON, body: items("MURDER_WEAPON") },
    { title: CATEGORY_LABEL.MURDER_SUPPORT, body: [...items("MURDER_SUPPORT"), ...items("EVIDENCE")] },
    { title: CATEGORY_LABEL.DEDUCTION_TOOL, body: items("DEDUCTION_TOOL") },
    {
      title: "단축키",
      body: [
        ["WASD · 방향키", "이동 (휴대폰은 왼쪽 아래 조이스틱)"],
        ["E", "가까운 파밍·쓰레기통·시체·시설·가구 상호작용 (문은 다가가면 자동으로 열림)"],
        ["클릭", "대상 선택 (살해도구·몸상태·몸수색 등의 대상)"],
        ["1~9", "퀵슬롯 고르기 (고른 칸을 한 번 더 누르면 사용)"],
        ["끌기", "퀵슬롯 칸을 끌어 다른 칸에 놓으면 자리가 바뀝니다 (숫자키도 새 자리를 따름)"],
        ["⚙ 설정", "글씨·메뉴 크기, 아이템 칸 크기, 음량, 그래픽 효과"],
        ["Space", "고른 퀵슬롯 사용 — 살해도구는 대상을 안 골라도 가장 가까운 사람에게"],
        ["F", "살인마: 붙어 있는 플레이어 가방에서 무작위로 훔치기"],
        ["R", "살인마: 고른 퀵슬롯 물건을 붙어 있는 플레이어에게 넘기기"],
        ["Tab", "내 아이템 설명"],
        ["F5", "이 설명서 (←/→ 페이지)"],
        ["F6", "비상도: 지금 층부터 보이고 층·야외를 골라 볼 수 있음. 추리대·CCTV·퓨즈·차단기·씻는 곳·쓰레기통 강조"],
        ["C", "살인마: 살해 직후 은신 / 은신 해제"],
        ["Shift", "누르는 동안 달리기 (스태미너 소모)"],
        ["G", "시야 안의 시체 신고 (왼쪽 빨간 버튼이 떠 있을 때)"],
        ["T", "몸상태 확인: 바로 옆 사람의 혈흔·흙·먼지·옷 젖음 (모두 사용, 15초마다). 휴대폰은 [몸상태] 버튼"],
        ["Z", "내 감시카메라로 보기 / 다음 카메라 / 내 시야로 돌아오기 (Esc: 바로 돌아오기). 휴대폰은 [감시카메라 보기] 버튼"],
        ["E (순찰 NPC 앞)", "말 걸기: 최근 3분 안에 그 NPC 앞을 지나간 사람을 알려줌"],
        ["F7", "내 몸 상태"],
        ["F8", "내 프로필"],
        ["F9", "초대 링크 복사 (링크를 누른 친구는 자동으로 방에 들어옴)"],
        ["휴대폰", "왼쪽 아래 조이스틱, 오른쪽 E·사용(살해)·F·R 버튼, 아래 퀵슬롯. ☰ 메뉴에서 설명서·비상도·프로필·나가기"],
      ],
    },
  ];
}

/** F5 게임 설명서: 좌우 화살표로 페이지를 넘긴다. */
export function ManualModal({ canPractice, onClose }: { canPractice: boolean; onClose: () => void }) {
  const backdrop = useBackdropClose(onClose);
  const list = pages();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") setIndex((i) => Math.min(list.length - 1, i + 1));
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [list.length, onClose]);
  const page = list[index]!;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4" {...backdrop}>
      <div className="flex max-h-full w-full max-w-lg flex-col rounded-2xl border border-sky-700 bg-slate-900 p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-sky-300">게임 설명서 (F5) · {page.title}</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
          {page.body.map((line, i) => (
            <li key={i} className="rounded-lg bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-200">
              {typeof line === "string" ? line : (<><strong className="text-amber-200">{line[0]}</strong> — {line[1]}</>)}
            </li>
          ))}
        </ul>
        {canPractice && <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => eventBus.emit("ui:tutorial", { role: "citizen" })} className="flex-1 rounded-lg border border-emerald-700 bg-emerald-950/60 py-1.5 text-xs font-bold text-emerald-200">생존자 튜토리얼</button>
          <button type="button" onClick={() => eventBus.emit("ui:tutorial", { role: "killer" })} className="flex-1 rounded-lg border border-rose-700 bg-rose-950/60 py-1.5 text-xs font-bold text-rose-200">살인마 튜토리얼</button>
        </div>}
        <div className="mt-3 flex items-center justify-between">
          <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40">← 이전</button>
          <span className="font-mono text-xs text-slate-400">{index + 1} / {list.length}</span>
          <button type="button" disabled={index === list.length - 1} onClick={() => setIndex(index + 1)} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40">다음 →</button>
        </div>
      </div>
    </div>
  );
}
