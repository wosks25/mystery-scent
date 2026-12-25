// tools/build_people.py 가 만든 파일. 직접 고치지 말 것.
export const PEOPLE_COLS = 4;
export const PEOPLE_FW = 40;
export const PEOPLE_FH = 56;
export const CORPSE_FW = 64;
export const CORPSE_FH = 32;
/** band: 플레이어 나이대(0=26세 이하, 1=27~36, 2=37~46, 3=47세 이상), null 이면 NPC 전용 */
export const LOOKS: ReadonlyArray<{ key: string; gender: "MALE" | "FEMALE"; band: number | null; cloth: boolean }> = [{"key": "m_hoodie", "gender": "MALE", "band": 0, "cloth": true}, {"key": "m_jacket_blue", "gender": "MALE", "band": 0, "cloth": true}, {"key": "m_jacket_black", "gender": "MALE", "band": 1, "cloth": true}, {"key": "m_trench", "gender": "MALE", "band": 1, "cloth": true}, {"key": "m_middle_black", "gender": "MALE", "band": 2, "cloth": true}, {"key": "m_middle_teal", "gender": "MALE", "band": 2, "cloth": true}, {"key": "m_elder", "gender": "MALE", "band": 3, "cloth": true}, {"key": "f_sweater", "gender": "FEMALE", "band": 0, "cloth": true}, {"key": "f_bun_dress", "gender": "FEMALE", "band": 0, "cloth": true}, {"key": "f_jacket_teal", "gender": "FEMALE", "band": 1, "cloth": true}, {"key": "f_coat", "gender": "FEMALE", "band": 1, "cloth": true}, {"key": "f_glasses_vest", "gender": "FEMALE", "band": 2, "cloth": true}, {"key": "f_elder", "gender": "FEMALE", "band": 3, "cloth": true}, {"key": "police_m", "gender": "MALE", "band": null, "cloth": false}, {"key": "doctor_f", "gender": "FEMALE", "band": null, "cloth": false}, {"key": "worker_cap_m", "gender": "MALE", "band": null, "cloth": false}, {"key": "apron_f", "gender": "FEMALE", "band": null, "cloth": false}];
