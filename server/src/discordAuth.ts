/**
 * 디스코드 액티비티 OAuth2 code → access_token 교환.
 * 환경변수: DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET (디스코드 개발자 포털 → OAuth2)
 */
export async function exchangeDiscordCode(code: unknown): Promise<{ status: number; body: unknown }> {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  if (!clientId || !clientSecret) return { status: 501, body: { error: "디스코드 연동이 설정되지 않았습니다." } };
  if (typeof code !== "string" || code.length === 0 || code.length > 200) return { status: 400, body: { error: "잘못된 요청입니다." } };
  try {
    const response = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
      }),
    });
    const data = (await response.json()) as { access_token?: string };
    if (!response.ok || !data.access_token) return { status: 401, body: { error: "디스코드 인증에 실패했습니다." } };
    return { status: 200, body: { access_token: data.access_token } };
  } catch {
    return { status: 502, body: { error: "디스코드 서버에 연결하지 못했습니다." } };
  }
}
