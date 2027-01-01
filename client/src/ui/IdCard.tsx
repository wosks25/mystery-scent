import { genderLabel, jobName, type Gender, type JobId } from "@mystery/shared";

/** 신분증 사진칸·글자줄 위치 (카드 그림 기준 비율) */
const PHOTO = { left: 8.7, top: 27.9, width: 31.35, height: 58.6 };
const LINES = [41.1, 54.7, 68.4, 82.0];

/**
 * 나이·성별에 맞는 증명사진 (assets/id/photo_<m|f><1~4>.webp)
 * 1: ~26세, 2: 27~36세, 3: 37~46세, 4: 47세~
 */
export function photoFor(gender: Gender | "", age: number): string {
  const g = gender === "FEMALE" ? "f" : "m";
  const band = age <= 26 ? 1 : age <= 36 ? 2 : age <= 46 ? 3 : 4;
  return `assets/id/photo_${g}${band}.webp`;
}

interface IdCardProps {
  name: string;
  age: number;
  gender: Gender | "";
  job: JobId | "";
  /** 살인마 본인 화면: 피 묻은 신분증 */
  bloody: boolean;
}

/** 게임 속 신분증. 살인마 본인에게만 피 묻은 카드가 보인다. */
export function IdCard({ name, age, gender, job, bloody }: IdCardProps) {
  const card = `assets/id/card_${bloody ? "killer" : "plain"}.webp`;
  const values = [name, `${age}세`, genderLabel(gender), jobName(job)];
  return (
    <div
      className="relative mx-auto w-full max-w-[75vh] select-none overflow-hidden rounded-xl shadow-2xl"
      style={{ aspectRatio: "1176 / 784", containerType: "inline-size" }}
    >
      <img src={card} alt="" className="absolute inset-0 h-full w-full" draggable={false} />
      <div
        className="absolute overflow-hidden"
        style={{ left: `${PHOTO.left}%`, top: `${PHOTO.top}%`, width: `${PHOTO.width}%`, height: `${PHOTO.height}%` }}
      >
        <img src={photoFor(gender, age)} alt={`${name} 증명사진`} className="h-full w-full object-cover" draggable={false} />
        {/* 카드에 묻은 얼룩·핏자국을 사진 위에 다시 얹는다 (곱하기 합성) */}
        <div
          className="absolute inset-0 mix-blend-multiply"
          style={{
            backgroundImage: `url(${card})`,
            backgroundSize: `${(100 / PHOTO.width) * 100}% ${(100 / PHOTO.height) * 100}%`,
            backgroundPosition: `${(PHOTO.left / (100 - PHOTO.width)) * 100}% ${(PHOTO.top / (100 - PHOTO.height)) * 100}%`,
            opacity: bloody ? 0.95 : 0.55,
          }}
        />
      </div>
      {values.map((value, index) => (
        <div
          key={index}
          className="absolute truncate font-semibold text-slate-900"
          style={{
            left: "56%",
            right: "9.5%",
            bottom: `${100 - LINES[index]! + 0.6}%`,
            fontSize: "3.4cqw",
            lineHeight: 1.1,
            fontFamily: "'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif",
          }}
        >
          {value}
        </div>
      ))}
    </div>
  );
}
