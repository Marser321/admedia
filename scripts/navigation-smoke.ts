type CheckResult = {
  kind: "page" | "api" | "auth";
  path: string;
  status: number;
  ok: boolean;
  note?: string;
  location?: string | null;
};

const baseUrl = process.env.SMOKE_BASE_URL || "http://localhost:3000";
const locale = process.env.SMOKE_LOCALE || "es";
const email = process.env.SMOKE_EMAIL || "admin@admedia.com";
const password = process.env.SMOKE_PASSWORD || "admin123";
const output = process.env.SMOKE_OUTPUT || "markdown";

const protectedPages = [
  `/${locale}`,
  `/${locale}/snapshots`,
  `/${locale}/cases`,
  `/${locale}/brain`,
  `/${locale}/settings`,
  `/${locale}/admin`,
  `/${locale}/admin/health`,
  `/${locale}/admin/tutorials`,
  `/${locale}/admin/skill-gaps`,
  `/${locale}/admin/security`,
  `/${locale}/tools/web-builder`,
];

const authedApis = [
  "/api/snapshots/list",
  "/api/cases",
  "/api/lessons",
  "/api/settings/ghl/current",
  "/api/admin/stats",
  "/api/admin/smoke",
  "/api/admin/auto-lesson-precision",
  "/api/admin/tutorials",
  "/api/admin/skill-gaps",
  "/api/admin/security",
  "/api/action-logs?limit=30",
];

const publicApis = ["/api/health", "/api/ready"];

const jar = new Map<string, string>();

function storeCookies(res: Response): void {
  const getSetCookie = (res.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  const cookies = getSetCookie ? getSetCookie.call(res.headers) : [res.headers.get("set-cookie")].filter(Boolean);

  for (const cookie of cookies) {
    const [pair] = String(cookie).split(";");
    const separator = pair.indexOf("=");
    if (separator > 0) {
      jar.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
  }
}

function cookieHeader(): string {
  return Array.from(jar.entries())
    .map(([key, value]) => `${key}=${value}`)
    .join("; ");
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${baseUrl}${path}`, {
    redirect: "manual",
    ...init,
    headers: {
      ...init.headers,
      Cookie: cookieHeader(),
    },
  });
  storeCookies(res);
  return res;
}

async function login(): Promise<CheckResult> {
  const csrfRes = await request("/api/auth/csrf");
  const csrf = (await csrfRes.json()) as { csrfToken?: string };
  if (!csrf.csrfToken) {
    return { kind: "auth", path: "/api/auth/csrf", status: csrfRes.status, ok: false, note: "missing csrf" };
  }

  const res = await request("/api/auth/callback/credentials", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      csrfToken: csrf.csrfToken,
      email,
      password,
      redirect: "false",
      callbackUrl: baseUrl,
    }),
  });

  const session = await request("/api/auth/session");
  const sessionBody = (await session.json()) as { user?: { role?: string } };

  return {
    kind: "auth",
    path: "/api/auth/callback/credentials",
    status: res.status,
    ok: res.status === 302 && sessionBody.user?.role === "internal",
    note: sessionBody.user?.role ? `role=${sessionBody.user.role}` : "no session",
    location: res.headers.get("location"),
  };
}

async function checkUnauthedRedirect(path: string): Promise<CheckResult> {
  const res = await fetch(`${baseUrl}${path}`, { redirect: "manual" });
  return {
    kind: path.startsWith("/api/") ? "api" : "page",
    path,
    status: res.status,
    ok: res.status === 307 && res.headers.get("location") === "/api/auth/signin",
    location: res.headers.get("location"),
    note: "unauthenticated redirect",
  };
}

async function checkStatus(kind: CheckResult["kind"], path: string): Promise<CheckResult> {
  const res = await request(path);
  return {
    kind,
    path,
    status: res.status,
    ok: res.status >= 200 && res.status < 300,
    location: res.headers.get("location"),
  };
}

async function checkLoginRoute(): Promise<CheckResult> {
  const path = `/${locale}/login`;
  const res = await request(path);
  const location = res.headers.get("location");
  return {
    kind: "page",
    path,
    status: res.status,
    ok: (res.status >= 200 && res.status < 300) || (res.status === 307 && location === "/api/auth/signin"),
    location,
    note: location ? "login redirect" : undefined,
  };
}

function printMarkdown(results: CheckResult[]): void {
  const failed = results.filter((result) => !result.ok);
  console.log(`# Navigation Smoke\n`);
  console.log(`Base URL: \`${baseUrl}\``);
  console.log(`Result: ${failed.length === 0 ? "PASS" : "FAIL"} (${results.length - failed.length}/${results.length})\n`);
  console.log("| Kind | Path | Status | OK | Note |");
  console.log("|---|---|---:|---|---|");
  for (const result of results) {
    console.log(
      `| ${result.kind} | \`${result.path}\` | ${result.status} | ${result.ok ? "yes" : "no"} | ${result.note ?? result.location ?? ""} |`,
    );
  }
}

async function main(): Promise<void> {
  const results: CheckResult[] = [];

  results.push(await checkUnauthedRedirect("/"));
  results.push(await checkUnauthedRedirect("/api/cases"));
  results.push(await checkLoginRoute());
  results.push(await login());

  for (const path of protectedPages) results.push(await checkStatus("page", path));
  for (const path of authedApis) results.push(await checkStatus("api", path));
  for (const path of publicApis) results.push(await checkStatus("api", path));

  if (output === "json") {
    console.log(JSON.stringify({ baseUrl, results }, null, 2));
  } else {
    printMarkdown(results);
  }

  if (results.some((result) => !result.ok)) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
