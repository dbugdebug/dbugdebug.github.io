type Post = { title: string; description: string; tags: string[]; slug: string; url: string; body: string };
type ShellData = { lang: "zh" | "en"; posts: Post[]; name: string; projects: { name: string; href: string }[] };

const root = document.querySelector<HTMLElement>("[data-shell]");
if (root) {
  const data = JSON.parse(root.dataset.shell || "{}") as ShellData;
  const zh = data.lang === "zh";
  const t = (cn: string, en: string) => zh ? cn : en;
  const input = root.querySelector<HTMLInputElement>("input")!;
  const form = root.querySelector<HTMLFormElement>("form")!;
  const output = root.querySelector<HTMLElement>(".shell-output")!;
  const cwdLabel = root.querySelector<HTMLElement>(".shell-cwd")!;
  const clock = root.querySelector<HTMLTimeElement>(".shell-clock")!;
  const ipLabel = root.querySelector<HTMLElement>(".shell-ip")!;
  const updateClock = () => {
    const now = new Date();
    clock.dateTime = now.toISOString();
    const date = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    const day = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-US", { weekday: "short" }).format(now);
    clock.textContent = date + " " + day + " " + now.toLocaleTimeString(zh ? "zh-CN" : "en-GB", { hour12: false });
  };
  updateClock();
  window.setInterval(updateClock, 1000);
  const fetchJson = async (url: string): Promise<Record<string, unknown>> => {
    const response = await fetch(url, { signal: AbortSignal.timeout(7000), cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json() as Record<string, unknown>;
  };
  let ipRequest: Promise<string> | null = null;
  const publicIp = (): Promise<string> => {
    if (!ipRequest) {
      ipRequest = (async () => {
        for (const url of ["https://api64.ipify.org?format=json", "https://api.ipify.org?format=json"]) {
          try {
            const data = await fetchJson(url);
            if (typeof data.ip === "string" && data.ip) return data.ip;
          } catch { /* Try the next IP service. */ }
        }
        throw new Error("IP services unavailable");
      })().catch(error => { ipRequest = null; throw error; });
    }
    return ipRequest;
  };

  type Geo = { ip: string; city: string; region: string; country: string; latitude: number; longitude: number };
  let geoRequest: Promise<Geo> | null = null;
  let geoTime = 0;
  const locateVisitor = (): Promise<Geo> => {
    if (!geoRequest || Date.now() - geoTime > 15 * 60 * 1000) {
      geoTime = Date.now();
      geoRequest = (async () => {
        // Approximate city from the visitor's IP, not browser GPS.
        for (const url of [
          "https://ipwho.is/?lang=zh-CN&fields=success,ip,city,region,country,latitude,longitude",
          "https://api.ip.sb/geoip"
        ]) {
          try {
            const data = await fetchJson(url);
            const latitude = Number(data.latitude), longitude = Number(data.longitude);
            if (data.success === false || typeof data.ip !== "string" ||
                typeof data.city !== "string" || !data.city.trim() ||
                data.latitude == null || data.longitude == null ||
                !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
                !Number.isFinite(longitude) || Math.abs(longitude) > 180) continue;
            return { ip: data.ip, city: data.city, region: String(data.region || ""),
              country: String(data.country_name || data.country || ""), latitude, longitude };
          } catch { /* Try the next city service. */ }
        }
        throw new Error("Location services unavailable");
      })().catch(error => { geoRequest = null; throw error; });
    }
    return geoRequest;
  };
  void publicIp().catch(() => locateVisitor().then(geo => geo.ip))
    .then(ip => { ipLabel.textContent = ip; })
    .catch(() => { ipLabel.textContent = t("不可用", "unavailable"); });
  type Weather = { temperature: number; humidity: number; code: number };
  let weatherCache: { key: string; time: number; value: Weather } | null = null;
  const currentWeather = async (geo: Geo): Promise<Weather> => {
    const lat = geo.latitude.toFixed(2), lon = geo.longitude.toFixed(2);
    const key = lat + "," + lon;
    if (weatherCache?.key === key && Date.now() - weatherCache.time < 15 * 60 * 1000) return weatherCache.value;
    const params = new URLSearchParams({ latitude: lat, longitude: lon,
      current: "temperature_2m,relative_humidity_2m,weather_code", timezone: "auto" });
    const result = await fetchJson("https://api.open-meteo.com/v1/forecast?" + params);
    const current = result.current as Record<string, unknown> | undefined;
    if (!current || typeof current.temperature_2m !== "number" ||
        typeof current.relative_humidity_2m !== "number" || typeof current.weather_code !== "number" ||
        !Number.isFinite(current.temperature_2m) || current.relative_humidity_2m < 0 ||
        current.relative_humidity_2m > 100) throw new Error("Weather unavailable");
    const value = { temperature: current.temperature_2m, humidity: current.relative_humidity_2m, code: current.weather_code };
    weatherCache = { key, time: Date.now(), value };
    return value;
  };
  const commands = ["help", "man", "ls", "ll", "cd", "pwd", "cat", "open", "blog", "about", "projects",
    "search", "find", "tree", "fastfetch", "clear", "theme", "addr", "ifconfig", "echo", "printf",
    "history", "whoami", "date", "cal", "uptime", "uname", "hostname", "env", "printenv", "which",
    "type", "alias", "unalias", "basename", "dirname", "wc", "head", "tail", "grep", "sort", "uniq",
    "rev", "seq", "expr", "exit"];
  const aliases: Record<string, string> = { ll: "ls -l", cls: "clear", fetch: "fastfetch" };
  const page = (name: string) => "/" + data.lang + "/" + name + "/";
  const about = zh
    ? "我是 DBUG。兴趣比较散：系统编程、LLM 安全、分布式系统、RFID、SDR无线电HAM、逆向工程和网络安全；也会读经济学、政治经济与政治传播学。\n\n这个站点放项目进度和学习笔记，遇到还没弄明白的问题，我会把过程也记下来，之后再回来补。\n\n代码和项目：https://github.com/dbugdebug ；文章用 Markdown 写。"
    : "I’m DBUG. My interests are quite diverse: systems programming, LLM security, distributed systems, RFID, SDR and amateur radio, reverse engineering, and cybersecurity. I also read about economics, political economy, and political communication.\n\nThis site hosts my project progress and study notes. I document problems I don’t yet fully understand to revisit later.\n\nMy code and projects are on https://github.com/dbugdebug . Articles are written in Markdown.";
  let cwd = "~";
  let history: string[] = [];
  let cursor = 0;
  let draft = "";
  const started = Date.now();
  try {
    const saved = JSON.parse(sessionStorage.getItem("shell-history") || "[]");
    if (Array.isArray(saved)) history = saved.filter((x): x is string => typeof x === "string").slice(-100);
  } catch { /* Storage may be unavailable. */ }
  cursor = history.length;
  const appendLine = (text: string, cls = "") => {
    const line = document.createElement("div");
    line.className = "shell-line " + cls;
    line.textContent = text;
    output.append(line);
    return line;
  };
  const write = appendLine;
  const status = root.querySelector<HTMLElement>(".shell-status")!;
  let lastEcho: HTMLElement | null = null;
  const setStatus = (echo: HTMLElement, state: "success" | "failure" | "pending") => {
    echo.dataset.status = state;
    if (lastEcho === echo) {
      status.dataset.status = state;
      status.title = state === "success" ? "Exit status: 0" : state === "failure" ? "Exit status: non-zero" : "Command running";
      status.setAttribute("aria-label", status.title);
    }
  };
  const link = (label: string, url: string, line: HTMLElement) => {
    const a = document.createElement("a");
    a.textContent = label; a.href = url;
    if (label.endsWith("/")) a.className = "shell-dir";
    else if (url.startsWith("http")) a.className = "shell-external";
    else a.className = "shell-file";
    line.append(a);
  };
  const resolve = (arg: string) => {
    const parts = (arg.startsWith("~") ? arg : arg.startsWith("/") ? "~" + arg : cwd + "/" + arg).split("/");
    const stack: string[] = [];
    for (const part of parts) {
      if (!part || part === ".") continue;
      if (part === "..") { if (stack.length > 1) stack.pop(); }
      else stack.push(part);
    }
    return stack.join("/") || "~";
  };
  const findPost = (arg: string) => {
    const normalized = resolve(arg).replace(/^~\/blog\//, "").replace(/\.md$/, "");
    return data.posts.find(p => p.slug === normalized || p.slug === arg.replace(/\.md$/, "") || p.title === arg);
  };
  const listPosts = (posts: Post[]) => {
    if (!posts.length) { write(t("没有匹配的文章。", "No matching posts.")); return; }
    for (const p of posts) link(p.slug + ".md  —  " + p.title, p.url, write(""));
  };
  const readFile = (arg: string): string | undefined => {
    if (["about", "/about", "~/about", "about.md"].includes(arg) || resolve(arg) === "~/about/README.md") return about;
    return findPost(arg)?.body;
  };
  const weatherLabel = (n: number) => n === 0 ? t("晴", "Clear") : n <= 3 ? t("多云", "Cloudy")
    : n <= 48 ? t("雾", "Fog") : n <= 57 ? t("毛毛雨", "Drizzle") : n <= 67 ? t("雨", "Rain")
    : n <= 77 ? t("雪", "Snow") : n <= 82 ? t("阵雨", "Showers") : n <= 86 ? t("阵雪", "Snow showers") : t("雷暴", "Thunderstorm");
  const ifconfig = async (echo: HTMLElement) => {
    setStatus(echo, "pending");
    write(t("查询公网 IP、近似城市与天气…", "Looking up public IP, approximate city and weather…"));
    let geo: Geo;
    try {
      geo = await locateVisitor();
      ipLabel.textContent = geo.ip;
      write("IP: " + geo.ip);
      write(t("城市（估算）: ", "City (approx.): ") + [geo.city, geo.region, geo.country].filter(Boolean).join(", "));
    } catch {
      try {
        const ip = await publicIp();
        ipLabel.textContent = ip; write("IP: " + ip);
      } catch { write(t("公网 IP 服务不可用。", "Public IP services unavailable."), "shell-error"); }
      write(t("城市服务不可用。", "Location services unavailable."), "shell-error");
      setStatus(echo, "failure"); return;
    }
    try {
      const weather = await currentWeather(geo);
      write(t("天气: ", "Weather: ") + weatherLabel(weather.code));
      write(t("气温: ", "Temperature: ") + Math.round(weather.temperature) + " °C");
      write(t("相对湿度: ", "Relative humidity: ") + Math.round(weather.humidity) + "%");
      setStatus(echo, "success");
    } catch {
      write(t("天气服务不可用。", "Weather service unavailable."), "shell-error");
      setStatus(echo, "failure");
    }
  };
  const run = (raw: string) => {
    const line = raw.trim();
    if (!line) return;
    const echo = appendLine("", "shell-echo");
    lastEcho = echo;
    setStatus(echo, "success");
    const write = (text: string, cls = "") => {
      if (cls === "shell-error") setStatus(echo, "failure");
      return appendLine(text, cls);
    };
    for (const [value, cls] of [["guest@dbug ", "shell-user"], [cwd + " ", "shell-path"], ["> ", "shell-chevron"], [line, "shell-command"]]) {
      const span = document.createElement("span"); span.className = cls; span.textContent = value; echo.append(span);
    }
    history.push(line); history = history.slice(-100); cursor = history.length;
    try { sessionStorage.setItem("shell-history", JSON.stringify(history)); } catch { /* Storage unavailable. */ }
    // Only virtual commands are supported; input is never evaluated as code.
    const words = line.match(/"[^"]*"|'[^']*'|\S+/g)?.map(w => w.replace(/^(['"])(.*)\1$/, "$2")) || [];
    let cmd = words.shift() || "";
    if (aliases[cmd]) {
      const expanded = aliases[cmd].split(" ");
      cmd = expanded.shift() || cmd;
      words.unshift(...expanded);
    }
    const arg = words.join(" ");
    const file = () => {
      const name = words.find(w => !w.startsWith("-")) || "";
      const value = readFile(name);
      if (value === undefined) write(t("文件不存在：", "No such file: ") + name, "shell-error");
      return value;
    };
    switch (cmd) {
      case "help":
        write(t("导航：blog · about · projects · open <路径> · cd · pwd · ls [-l] · tree", "Navigation: blog · about · projects · open <path> · cd · pwd · ls [-l] · tree"));
        write(t("文章：cat <文件> · search <关键词> · find <关键词> · grep <词> <文件>", "Writing: cat <file> · search <query> · find <query> · grep <word> <file>"));
        write(t("文本：echo · printf · wc · head · tail · sort · uniq · rev · basename · dirname", "Text: echo · printf · wc · head · tail · sort · uniq · rev · basename · dirname"));
        write(t("工具：fastfetch · ifconfig/addr · date · cal · uptime · uname · hostname · env · whoami", "Tools: fastfetch · ifconfig/addr · date · cal · uptime · uname · hostname · env · whoami"));
        write(t("终端：theme [light|dark] · clear · history · alias · unalias · which · man · seq · expr", "Shell: theme [light|dark] · clear · history · alias · unalias · which · man · seq · expr")); break;
      case "man":
        if (!arg || !commands.includes(arg)) write(t("用法：man <命令>，或输入 help。", "Usage: man <command>, or help."), "shell-error");
        else write(arg + " — " + (["addr", "ifconfig"].includes(arg) ? t("查询公网 IP、估算城市和天气", "Public IP, approximate city and weather") : t("浏览器内的虚拟命令；输入 help 查看分类。", "Virtual browser command; help lists categories."))); break;
      case "pwd": write(cwd); break;
      case "cd": {
        const target = arg ? resolve(arg) : "~";
        if (["~", "~/blog", "~/projects", "~/about"].includes(target)) { cwd = target; cwdLabel.textContent = cwd; }
        else write(t("目录不存在：", "No such directory: ") + arg, "shell-error");
        break;
      }
      case "ls": {
        const target = resolve(words.find(w => !w.startsWith("-")) || ".");
        const long = words.includes("-l") || words.includes("-la");
        if (target === "~") {
          const row = write("", "shell-tree");
          ["about/", "blog/", "projects/"].forEach((name, i) => {
            if (i) row.append(long ? "\n" : "   ");
            if (long) {
              const mode = document.createElement("span");
              mode.className = "shell-mode"; mode.textContent = "drwxr-xr-x  "; row.append(mode);
            }
            link(name, page(name.slice(0, -1)), row);
          });
        }
        else if (target === "~/blog") {
          if (long) data.posts.forEach(p => link(p.slug + ".md", p.url, write("-rw-r--r--  ", "shell-mode")));
          else listPosts(data.posts);
        } else if (target === "~/projects") data.projects.forEach(p => link(p.name, p.href, write("")));
        else if (target === "~/about") write("README.md");
        else write(t("目录不存在：", "No such directory: ") + target, "shell-error");
        break;
      }
      case "tree":
        write("~", "shell-path"); 
        const treeDir = (prefix: string, name: string) => {
          const row = write(prefix, "shell-tree"); link(name + "/", page(name), row);
        };
        treeDir("├── ", "about"); write("│   └── README.md", "shell-file"); treeDir("├── ", "blog");
        data.posts.forEach((p, i) => link((i === data.posts.length - 1 ? "│   └── " : "│   ├── ") + p.slug + ".md", p.url, write("")));
        treeDir("└── ", "projects");
        data.projects.forEach((p, i) => link((i === data.projects.length - 1 ? "    └── " : "    ├── ") + p.name, p.href, write("")));
        break;
      case "blog": case "about": case "projects":
        window.location.assign(page(cmd)); break;
      case "search": case "find": {
        if (!arg) { write(cmd + " <keyword>", "shell-error"); break; }
        const q = arg.toLocaleLowerCase();
        const matches = data.posts.filter(p => [p.title, p.description, p.slug, p.body, ...p.tags].join(" ").toLocaleLowerCase().includes(q));
        if (!matches.length) setStatus(echo, "failure");
        listPosts(matches); break;
      }
      case "cat": {
        if (!arg) { write("cat <file>", "shell-error"); break; }
        if (["blog", "/blog", "~/blog"].includes(arg)) { listPosts(data.posts); break; }
        const value = file(); if (value !== undefined) write(value); break;
      }
      case "open": {
        if (["blog", "about", "projects", "/blog", "/about", "/projects", "~/blog", "~/about", "~/projects"].includes(arg)) {
          window.location.assign(page(arg.split("/").pop() || "")); break;
        }
        const p = findPost(arg);
        if (p) window.location.assign(p.url);
        else write(t("未找到页面。", "Page not found."), "shell-error");
        break;
      }
      case "fastfetch":
        write([
          "██████╗ ██████╗ ██╗   ██╗ ██████╗",
          "██╔══██╗██╔══██╗██║   ██║██╔════╝",
          "██║  ██║██████╔╝██║   ██║██║  ███╗",
          "██║  ██║██╔══██╗██║   ██║██║   ██║",
          "██████╔╝██████╔╝╚██████╔╝╚██████╔╝",
          "╚═════╝ ╚═════╝  ╚═════╝  ╚═════╝"
        ].join("\n"), "shell-ascii");
        write("guest@dbug", "shell-user");
        write("──────────────────────────────", "shell-tree");
        write("OS      Web terminal\nShell   zsh-like\nSite    DBUG", "shell-accent");
        write(t("兴趣：系统编程、分布式系统、无线电与经济学等。", "Interests: systems programming, distributed systems, radio and economics."));
        link(t("关于我 →", "About me →"), page("about"), write("")); break;
      case "addr": case "ifconfig": void ifconfig(echo); break;
      case "clear": output.replaceChildren(); break;
      case "theme":
        if (arg && !["light", "dark"].includes(arg)) { write("theme [light|dark]", "shell-error"); break; }
        if (!arg || document.documentElement.dataset.theme !== arg) document.querySelector<HTMLButtonElement>(".theme-toggle")?.click();
        write("theme: " + document.documentElement.dataset.theme); break;
      case "echo": write(arg); break;
      case "printf": write(arg.replace(/\\n/g, "\n").replace(/\\t/g, "\t")); break;
      case "history": history.forEach((h, i) => write((i + 1) + "  " + h)); break;
      case "whoami": write("guest"); break;
      case "hostname": write("dbug"); break;
      case "uname": write("Web / " + navigator.platform); break;
      case "date": write(new Date().toLocaleString(zh ? "zh-CN" : "en-US")); break;
      case "cal": {
        const now = new Date(), year = now.getFullYear(), month = now.getMonth();
        const first = new Date(year, month, 1).getDay(), days = new Date(year, month + 1, 0).getDate();
        let cal = year + "-" + String(month + 1).padStart(2, "0") + "\nSu Mo Tu We Th Fr Sa\n" + "   ".repeat(first);
        for (let i = 1; i <= days; i++) cal += String(i).padStart(2, " ") + ((first + i) % 7 === 0 ? "\n" : " ");
        write(cal); break;
      }
      case "uptime": write(t("终端运行秒数: ", "Terminal uptime (seconds): ") + Math.floor((Date.now() - started) / 1000)); break;
      case "env": write("USER=guest\nHOME=~\nSHELL=web-zsh\nLANG=" + data.lang); break;
      case "printenv": {
        const env: Record<string, string> = { USER: "guest", HOME: "~", SHELL: "web-zsh", LANG: data.lang };
        write(arg ? env[arg] || "" : Object.entries(env).map(([k, v]) => k + "=" + v).join("\n")); break;
      }
      case "which": case "type":
        if (commands.includes(arg) || aliases[arg]) write(arg + ": shell builtin");
        else write(t("命令不存在。", "Command not found."), "shell-error"); break;
      case "alias":
        if (!arg) Object.entries(aliases).forEach(([k, v]) => write(k + "='" + v + "'"));
        else {
          const match = arg.match(/^([a-z][a-z0-9_]*)=(.+)$/i);
          if (match && commands.includes(match[2].split(" ")[0]) && match[1] !== match[2].split(" ")[0] && !commands.includes(match[1])) aliases[match[1]] = match[2];
          else write("alias name='command' (" + t("仅支持已有命令", "existing commands only") + ")", "shell-error");
        } break;
      case "unalias": if (arg in aliases) delete aliases[arg]; else write("unalias: " + arg + ": not found", "shell-error"); break;
      case "basename": write(arg.split("/").filter(Boolean).pop() || "/"); break;
      case "dirname": write(arg.includes("/") ? arg.replace(/\/+$/, "").split("/").slice(0, -1).join("/") || "/" : "."); break;
      case "wc": case "head": case "tail": case "grep": {
        if (cmd === "grep") {
          const [query, name] = words;
          if (!query || !name) { write("grep <word> <file>", "shell-error"); break; }
          const content = readFile(name);
          if (content === undefined) write("grep: " + name + ": not found", "shell-error");
          else write(content.split("\n").filter(l => l.includes(query)).join("\n"));
          break;
        }
        const value = file(); if (value === undefined) break;
        const lines = value.split("\n");
        if (cmd === "wc") write(lines.length + " " + value.trim().split(/\s+/).length + " " + new TextEncoder().encode(value).length);
        else {
          const n = Math.max(1, Math.min(100, Number(words.find(w => /^-\d+$/.test(w))?.slice(1)) || 10));
          write((cmd === "head" ? lines.slice(0, n) : lines.slice(-n)).join("\n"));
        } break;
      }
      case "sort": write([...words].sort().join("\n")); break;
      case "uniq": write(words.filter((w, i) => i === 0 || w !== words[i - 1]).join("\n")); break;
      case "rev": write(arg.split(/\s+/).map(w => Array.from(w).reverse().join("")).join(" ")); break;
      case "seq": {
        const start = words.length > 1 ? Number(words[0]) : 1, end = Number(words.length > 1 ? words[1] : words[0]);
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start || end - start > 200) write("seq [start] end (max 201)", "shell-error");
        else write(Array.from({ length: end - start + 1 }, (_, i) => String(start + i)).join("\n")); break;
      }
      case "expr": {
        const [a, op, b] = words, x = Number(a), y = Number(b);
        if (words.length !== 3 || !Number.isFinite(x) || !Number.isFinite(y) || !["+", "-", "*", "/", "%"].includes(op) || (["/", "%"].includes(op) && y === 0)) write("expr <number> +|-|*|/|% <number>", "shell-error");
        else write(String(op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : op === "/" ? Math.trunc(x / y) : x % y)); break;
      }
      case "exit": write(t("终端仍可继续使用。", "Terminal remains available.")); break;
      default: write("zsh: command not found: " + cmd + "  (help)", "shell-error");
    }
  };
  const completePool = (before: string): { prefix: string; matches: string[] } => {
    const prefix = before.match(/\S*$/)?.[0] || "";
    const isArgument = /\s/.test(before.slice(0, before.length - prefix.length));
    let pool: string[];
    if (isArgument) {
      const slash = prefix.lastIndexOf("/");
      const base = slash >= 0 ? prefix.slice(0, slash + 1) : "";
      const dir = resolve(base || ".");
      const children = dir === "~" ? ["about/", "blog/", "projects/"]
        : dir === "~/blog" ? data.posts.map(p => p.slug + ".md")
        : dir === "~/about" ? ["README.md"]
        : dir === "~/projects" ? data.projects.map(p => p.name) : [];
      pool = children.map(name => base + name);
    } else pool = [...commands, ...Object.keys(aliases)];
    return { prefix, matches: [...new Set(pool.filter(x => x.startsWith(prefix)))].sort() };
  };
  let suggestion = "";
  const highlight = root.querySelector<HTMLElement>(".shell-highlight")!;
  const updateHighlight = () => {
    const value = input.value;
    const match = value.match(/^(\s*)(\S+)(.*)$/);
    highlight.replaceChildren();
    suggestion = "";
    input.removeAttribute("aria-invalid");
    if (!match) return;
    const [, space, cmd, rest] = match;
    const valid = commands.includes(cmd) || Object.hasOwn(aliases, cmd);
    highlight.append(space);
    const token = document.createElement("span");
    token.className = valid ? "shell-valid" : "shell-invalid";
    token.textContent = cmd;
    highlight.append(token);
    for (const part of rest.split(/(\s+)/)) {
      if (part.startsWith("-") && part.length > 1) {
        const option = document.createElement("span");
        option.className = "shell-option"; option.textContent = part; highlight.append(option);
      } else highlight.append(part);
    }
    if (!valid) input.setAttribute("aria-invalid", "true");
    if (input.selectionStart === value.length && input.selectionEnd === value.length && !/\s$/.test(value)) {
      const previous = [...history].reverse().find(h => h.startsWith(value) && h.length > value.length);
      const { prefix, matches } = completePool(value);
      const candidate = matches.find(m => m.length > prefix.length);
      suggestion = previous ? previous.slice(value.length) : candidate ? candidate.slice(prefix.length) : "";
      if (suggestion) {
        const ghost = document.createElement("span");
        ghost.className = "shell-suggestion"; ghost.textContent = suggestion; highlight.append(ghost);
      }
    }
  };
  const syncScroll = () => { highlight.style.transform = "translateX(" + -input.scrollLeft + "px)"; };
  input.addEventListener("input", updateHighlight);
  input.addEventListener("scroll", syncScroll);
  input.addEventListener("click", updateHighlight);
  input.addEventListener("keyup", e => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) updateHighlight(); });
  if (window.matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
  form.addEventListener("submit", e => {
    e.preventDefault(); run(input.value); input.value = ""; updateHighlight();
    requestAnimationFrame(() => input.scrollIntoView({ block: "nearest" }));
  });
  root.querySelectorAll<HTMLButtonElement>("[data-shell-command]").forEach(btn => btn.addEventListener("click", () => {
    run(btn.dataset.shellCommand || ""); input.focus(); updateHighlight();
  }));
  input.addEventListener("keydown", e => {
    if (e.isComposing) return;
    if (e.key === "ArrowRight" && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
        suggestion && input.selectionStart === input.value.length && input.selectionEnd === input.value.length) {
      e.preventDefault(); input.value += suggestion; updateHighlight();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      if (cursor === history.length) draft = input.value;
      cursor = Math.max(0, Math.min(history.length, cursor + (e.key === "ArrowUp" ? -1 : 1)));
      input.value = cursor === history.length ? draft : history[cursor];
      updateHighlight();
    } else if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const end = input.selectionStart ?? input.value.length;
      const before = input.value.slice(0, end);
      const { prefix, matches } = completePool(before);
      if (!matches.length) return;
      let completion = matches[0];
      for (const item of matches.slice(1)) {
        let n = 0;
        while (n < completion.length && completion[n] === item[n]) n++;
        completion = completion.slice(0, n);
      }
      if (matches.length === 1 || completion.length > prefix.length) {
        const replacement = completion + (matches.length === 1 && !completion.endsWith("/") ? " " : "");
        input.setRangeText(replacement, end - prefix.length, end, "end");
        updateHighlight();
      } else {
        write(matches.join("  "), "shell-tree");
        requestAnimationFrame(() => input.scrollIntoView({ block: "nearest" }));
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault(); output.replaceChildren();
    } else if (e.ctrlKey && e.key.toLowerCase() === "c" && input.value) {
      e.preventDefault(); write(input.value + "^C"); input.value = ""; updateHighlight();
    }
  });
}
