# 에셋 출처 (CREDITS)

게임에 들어가는 그림·소리의 출처와 이용 조건을 적는 곳이다. `client/public/` 에 파일을 추가하면 이 표에도 적는다.
빠진 파일이 있으면 `npm test` 가 실패하며 파일 이름을 알려준다(`client/test/credits.test.ts`). 표의 첫 칸은 `client/public/` 기준 경로이고 `*` 는 아무 글자나 뜻한다.

상태: ✅ 문제 없음 · ⚠️ 출처나 이용 조건을 **아직 확인하지 못함** (상업 출시 전에 반드시 확인)

## 그림

| 파일 | 출처 | 만든 도구 | 상태 |
| --- | --- | --- | --- |
| `assets/house/*` | 코드로 그림 (2026-12-31 구매 팩 그림을 대신해 새로 디자인) | `tools/gen_house.py` | ✅ |
| `assets/char_base.png` | 코드로 그림. 지금 게임에서는 쓰지 않음 | `tools/gen_assets.py` | ✅ |
| `assets/char_cloth.png` | 위와 같음 | `tools/gen_assets.py` | ✅ |
| `assets/corpse_base.png` | 위와 같음 | `tools/gen_assets.py` | ✅ |
| `assets/corpse_cloth.png` | 위와 같음 | `tools/gen_assets.py` | ✅ |
| `assets/people_base.png` | 직접 그린 캐릭터 시트 (`art_src/people/`, 도구 설명 기준) | `tools/build_people.py` | ✅ |
| `assets/people_cloth.png` | 위와 같음 | `tools/build_people.py` | ✅ |
| `assets/people_corpse*` | 위와 같음 | `tools/build_people.py` | ✅ |
| `assets/people_players_*` | 코드로 그림. 지금 게임에서는 쓰지 않음 | `tools/gen_people.py` | ✅ |
| `assets/people_npcs_*` | 코드로 그림. 지금 게임에서는 쓰지 않음 | `tools/gen_people.py` | ✅ |
| `assets/pc/*` | 코드로 그림 (pixelcore 스킬의 재질 사용) | `tools/gen_pixelcore_tiles.mjs` | ✅ |
| `assets/floor_*` | 코드로 그림 | `tools/gen_assets.py` | ✅ |
| `assets/furn_*` | 코드로 그림 | `tools/gen_furniture.py` | ✅ |
| `assets/fx_*` | 코드로 그림 | `tools/gen_furniture.py` | ✅ |
| `assets/fx_boom.png` | 코드로 그림 (wet-pixels 0.3.0 의 폭발 효과, 바탕은 Hugo Duprez 의 Sprite Fusion Pixel Art VFX. 둘 다 MIT) | `tools/gen_explosion.py` | ✅ |
| `assets/prop_*` | 코드로 그림 | `tools/gen_assets.py` | ✅ |
| `assets/mark_*` | 코드로 그림 | `tools/gen_assets.py` | ✅ |
| `assets/wall.png` | 코드로 그림 | `tools/gen_assets.py` | ✅ |
| `assets/door.png` | 코드로 그림 | `tools/gen_assets.py` | ✅ |
| `assets/blood.png` | 코드로 그림 | `tools/gen_assets.py` | ✅ |
| `assets/id/*` | 신분증 카드와 증명사진. 제작자가 Gemini 로 생성 | Gemini | ✅ |
| `og-image.jpg` | 링크 미리보기 그림. 제작자가 Gemini 로 생성 | Gemini | ✅ |
| `apple-touch-icon.png` | 앱 아이콘. 제작자가 Gemini 로 생성 | Gemini | ✅ |
| `icon-*` | 위와 같음 | Gemini | ✅ |
| `favicon*` | 위와 같음 | Gemini | ✅ |

## 소리

| 파일 | 출처 | 만든 도구 | 상태 |
| --- | --- | --- | --- |
| `assets/sfx_blood.wav` | 코드로 합성 (2026-12-31 받아 온 녹음을 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_footstep_*` | 코드로 합성 (2026-12-31 효과음 팩 v4 를 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_door_wood_*` | 코드로 합성 (2026-12-31 효과음 팩 v4 를 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_gun_*` | 코드로 합성 (2026-12-31 효과음 팩 v4 를 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_explosion_bomb.wav` | 코드로 합성 (2026-12-31 효과음 팩 v4 를 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_scream_*` | 코드로 합성 (2026-12-31 효과음 팩 v4 를 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_item_pickup.wav` | 코드로 합성 (2026-12-31 효과음 팩 v4 를 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_investigate_result.wav` | 코드로 합성 (2026-12-31 효과음 팩 v4 를 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_water_wash.wav` | 코드로 합성 (2026-12-31 효과음 팩 v4 를 대신해 새로 만듦) | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_elevator.wav` | 코드로 합성 | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_step*` | 코드로 합성. 지금 게임에서는 쓰지 않음 | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_door_open.wav` | 위와 같음 | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_door_close.wav` | 위와 같음 | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_explosion.wav` | 위와 같음 | `tools/gen_sounds.py` | ✅ |
| `assets/sfx_scream.wav` | 위와 같음 | `tools/gen_sounds.py` | ✅ |

## 그 밖

- 2026-12-31 까지 쓰던 구매 팩 'Modern House Tile Set - With a horror twist'(ManicPixelDreamGirl)와 같은 제작자의 캐릭터 그림은 모두 지웠다. 원본 재배포가 금지된 팩이라 다시 넣지 않는다. 예전 커밋에는 아직 남아 있다.
- 서비스가 끝난 게임 '와쳐의 시드'에서 가져온 소리 `gun01.ogg`·`blood.ogg` 도 2026-12-31 에 지웠다. 예전 커밋에는 남아 있다.
- 스타크래프트 유즈맵 음성 파일을 AI 로 변환해 쓰던 '향수 효과음 팩 v4' 도 2026-12-31 에 모두 지웠다. 예전 커밋에는 남아 있다.
- `client/public/manifest.webmanifest`: 앱 이름·아이콘 설정 파일. 직접 작성.
- 그림·소리 파일 대부분에 든 콘텐츠 증명(C2PA)은 "Claude 가 전달한 파일이며 원래 출처는 알 수 없음"이라는 뜻이다. 원작자나 이용 허락의 증거가 아니다.
- `art/sprites/hoodie_man-gen/`: Gemini 캐릭터 생성 시도 기록. 3번 모두 결제 오류(402)로 실패해 게임에 쓰이지 않는다.
- 게임 규칙과 맵 구조는 스타크래프트 유즈맵 《추리게임: 향수 2.0》·《사죄 0.5》·《운명》을 참고했다(`docs/원작 맵 분석.md`). 원작 이름·구조의 상업적 이용은 따로 확인해야 한다.
- `.claude/skills/`: Phaser 4.3.0 패키지에 든 공식 스킬 4개의 사본 (MIT, Phaser Studio Inc.). 게임에는 들어가지 않는다.
