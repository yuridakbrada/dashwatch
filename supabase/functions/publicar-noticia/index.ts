const GITHUB_OWNER = "yuridakbrada";
const GITHUB_REPO = "dashwatch";
const GITHUB_BRANCH = "main";
const USER_ID = "3705d4ab-4f17-45cf-8a0e-593295143f68";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const GITHUB_TOKEN = Deno.env.get("GITHUB_TOKEN")!;

const allowedOrigins = ["https://dashwatch.news", "https://www.dashwatch.news"];

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && allowedOrigins.includes(origin) ? origin : "https://dashwatch.news",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-upload-action, x-file-name, x-file-size",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResponse(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
  });
}

function escapeHTML(value: unknown): string {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function safeURL(value: unknown): string {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" ? url.href : "";
  } catch { return ""; }
}

function isArticleAsset(value: unknown): boolean {
  return /^\.\.\/\.\.\/\.\.\/assets\/[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(String(value ?? "").trim());
}

function safeArticleAsset(value: unknown): string {
  const raw = String(value ?? "").trim();
  return isArticleAsset(raw) ? raw : safeURL(raw);
}

function catalogImage(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (isArticleAsset(raw)) return raw.slice(9);
  return safeURL(raw);
}

function slugify(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function decodeBase64(value: string): string {
  const binary = atob(value.replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
}

function githubHeaders() {
  return {
    "Authorization": `Bearer ${GITHUB_TOKEN}`,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function githubPath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function getGitHubFile(path: string) {
  const response = await fetch(
    `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${githubPath(path)}?ref=${GITHUB_BRANCH}`,
    { headers: githubHeaders() },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub não conseguiu ler ${path}: ${response.status}`);
  return await response.json();
}

async function getOrCreateMediaRelease() {
  const tag = "dashwatch-media";
  const base = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases`;
  let response = await fetch(`${base}/tags/${tag}`, { headers: githubHeaders() });
  if (response.status === 404) {
    response = await fetch(base, {
      method: "POST",
      headers: { ...githubHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({
        tag_name: tag,
        target_commitish: GITHUB_BRANCH,
        name: "Mídias do DashWatch",
        body: "Arquivos de imagem e vídeo utilizados nas notícias do DashWatch.",
        draft: false,
        prerelease: true,
      }),
    });
    if (response.status === 422) response = await fetch(`${base}/tags/${tag}`, { headers: githubHeaders() });
  }
  if (!response.ok) throw new Error(`GitHub não conseguiu acessar o lançamento de mídias: ${response.status}`);
  const release = await response.json();
  if (!release.upload_url || !release.id) throw new Error("O GitHub não retornou o endereço de envio do lançamento.");
  return release;
}

async function saveGitHubFile(path: string, content: string, message: string) {
  const existing = await getGitHubFile(path);
  const body: Record<string, unknown> = {
    message, content: encodeBase64(content), branch: GITHUB_BRANCH,
  };
  if (existing?.sha) body.sha = existing.sha;
  const response = await fetch(
    `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${githubPath(path)}`,
    {
      method: "PUT",
      headers: { ...githubHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  if (!response.ok) throw new Error(`GitHub não conseguiu salvar ${path}: ${await response.text()}`);
  return await response.json();
}

async function readNews(): Promise<any[]> {
  const file = await getGitHubFile("noticias.json");
  if (!file?.content) throw new Error("Não foi possível encontrar noticias.json no GitHub.");
  const parsed = JSON.parse(decodeBase64(file.content));
  if (!Array.isArray(parsed)) throw new Error("O noticias.json não contém uma lista válida.");
  return parsed;
}

async function writeNews(news: any[], message: string) {
  await saveGitHubFile("noticias.json", JSON.stringify(news, null, 2) + "\n", message);
}

async function callAuthorProfiles(authorization: string, action: string, targetId?: string, profile?: any) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/dashwatch_author_profiles`, {
    method: "POST",
    headers: {
      "Authorization": authorization,
      "apikey": SUPABASE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_action: action,
      p_target_id: targetId ?? null,
      p_profile: profile ?? null,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || data?.hint || "Não foi possível acessar os perfis privados dos autores.");
  }
  return data;
}

function cleanAuthorProfile(input: any): any {
  const nome = String(input?.nome ?? "").trim().slice(0, 80);
  const nickname = slugify(String(input?.nickname ?? "").trim()).slice(0, 40);
  const fotoRaw = String(input?.foto ?? "").trim();
  const foto = fotoRaw ? safeURL(fotoRaw) : "";
  const bio = String(input?.bio ?? "").trim().slice(0, 600);
  if (!nome || !nickname) throw new Error("Preencha nome e nickname do autor.");
  if (fotoRaw && !foto) throw new Error("A foto precisa ter um endereço HTTPS válido.");
  return { nome, nickname, foto, bio };
}

function getYouTubeId(value: string): string {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    let id = "";
    if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    else if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v") ?? "";
      else id = url.pathname.match(/^\/(shorts|embed|live)\/([^/]+)/)?.[2] ?? "";
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : "";
  } catch { return ""; }
}

function normalizeMediaURL(value: unknown): string {
  try {
    const url = new URL(String(value ?? ""));
    if (url.protocol !== "https:") return "";
    if (url.hostname === "github.com") {
      const releaseAsset = url.pathname.match(/^\/yuridakbrada\/dashwatch\/releases\/download\/[^/]+\/[^/]+$/);
      if (releaseAsset) return url.href;
      const match = url.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/);
      if (!match) return "";
      url.hostname = "raw.githubusercontent.com";
      url.pathname = `/${match[1]}/${match[2]}/${match[3]}/${match[4]}`;
      return url.href;
    }
        if (url.hostname === "raw.githubusercontent.com") return url.href;
    const storageHost = new URL(SUPABASE_URL).hostname;
    if (url.hostname === storageHost && url.pathname.startsWith("/storage/v1/object/public/midias-noticias/")) {
      return url.href;
    }
    return "";
  } catch { return ""; }
}

function parseArticleBody(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  const blocks: any[] = [];
  let listItems: string[] = [];
  const flushList = () => {
    if (listItems.length) blocks.push({ tipo: "lista", itens: listItems });
    listItems = [];
  };
  for (const rawLine of String(value ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) { flushList(); continue; }
    if (/^-\s+/.test(line)) {
      listItems.push(line.replace(/^-\s+/, "").trim());
      continue;
    }
    flushList();
    const marker = line[0];
    const content = line.slice(1).trim();
    if (marker === "¶") blocks.push({ tipo: "paragrafo", texto: content });
    else if (marker === "§") blocks.push({ tipo: "titulo", texto: content });
    else if (marker === "❝") blocks.push({ tipo: "citacao", texto: content });
    else if (marker === "▧" || marker === "▶") {
      const separator = content.indexOf("|");
      blocks.push({
        tipo: marker === "▧" ? "imagem" : "midia",
        url: (separator === -1 ? content : content.slice(0, separator)).trim(),
        legenda: separator === -1 ? "" : content.slice(separator + 1).trim()
      });
    } else blocks.push({ tipo: "paragrafo", texto: line });
  }
  flushList();
  return blocks;
}

function renderInline(value: unknown): string {
  return escapeHTML(value ?? "").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

function renderBlock(block: any): string {
  const type = String(block?.tipo ?? "");
  const text = renderInline(block?.texto ?? "");
  const caption = escapeHTML(block?.legenda ?? "");
  if (type === "titulo") return `<h2>${text}</h2>`;
  if (type === "citacao") return `<blockquote><p>${text}</p></blockquote>`;
  if (type === "paragrafo") return `<p>${text}</p>`;
  if (type === "lista" && Array.isArray(block?.itens)) {
    return `<ul>${block.itens.map((item: unknown) => `<li>${renderInline(item)}</li>`).join("")}</ul>`;
  }
  if (type === "imagem" || type === "midia") {
    const original = String(block?.url ?? "");
    const youtubeId = type === "midia" ? getYouTubeId(original) : "";
    if (youtubeId) return `<div class="image-wrapper"><div class="image"><iframe src="https://www.youtube-nocookie.com/embed/${youtubeId}" title="${caption || "Vídeo do YouTube"}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>${caption ? `<div class="caption">${caption}</div>` : ""}</div>`;
    const url = type === "imagem" ? safeArticleAsset(original) : normalizeMediaURL(original);
    if (!url) return "";
    const path = url.startsWith("https://") ? new URL(url).pathname.toLowerCase() : url.split("?")[0].toLowerCase();
    const videoTypes: Record<string, string> = { ".mp4": "video/mp4", ".webm": "video/webm", ".ogg": "video/ogg" };
    const ext = Object.keys(videoTypes).find(e => path.endsWith(e));
    if (ext) return `<div class="image-wrapper"><div class="image"><video controls playsinline preload="metadata"><source src="${escapeHTML(url)}" type="${videoTypes[ext]}">Seu navegador não suporta vídeo HTML5.</video></div>${caption ? `<div class="caption">${caption}</div>` : ""}</div>`;
    if ([".png", ".jpg", ".jpeg", ".webp", ".gif"].some(e => path.endsWith(e))) {
      return `<div class="image-wrapper"><div class="image"><img src="${escapeHTML(url)}" alt="${caption}" loading="lazy"></div>${caption ? `<div class="caption">${caption}</div>` : ""}</div>`;
    }
  }
  return "";
}

function renderSources(sources: any[]): string {
  if (!Array.isArray(sources) || !sources.length) return "";
  const items = sources.map(source => {
    if (typeof source === "string") return escapeHTML(source);
    const name = escapeHTML(source?.nome ?? "Fonte");
    const url = safeURL(source?.url);
    return url ? `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${name}</a>` : name;
  });
  return `<div class="source"><strong>Fontes:</strong><br>${items.join("<br>")}</div>`;
}

function buildArticle(article: any, authorProfile: any): string {
  const title = escapeHTML(article.titulo);
  const description = escapeHTML(article.descricao);
  const category = escapeHTML(article.categoria);
  const coverOriginal = safeArticleAsset(article.imagem);
  const coverURL = coverOriginal ? normalizeMediaURL(coverOriginal) || coverOriginal : "";
  const coverVideo = String(article.video ?? "").trim();
  const caption = escapeHTML(article.legendaVideo ?? article.legenda ?? "");
  const author = escapeHTML(authorProfile?.nome ?? "yuridakbrada");
  const dateParts = String(article.data).split("-");
  const months = ["", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const formattedDate = dateParts.length === 3 ? `${dateParts[2]} de ${months[Number(dateParts[1])] ?? ""} de ${dateParts[0]}` : article.data;
  const formattedTime = /^\d{2}:\d{2}$/.test(String(article.hora ?? "")) ? String(article.hora) : "";
  const editedDate = article.ultimaEdicao ? new Date(article.ultimaEdicao) : null;
  const editedAtISO = editedDate && Number.isFinite(editedDate.getTime()) ? editedDate.toISOString() : "";
  const editedAtFallback = editedAtISO
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(editedDate)
    : "";
  const editedMeta = article.editado && editedAtISO
    ? ` <span class="edited-label">(editado há <time class="edited-time" datetime="${editedAtISO}" data-edited-at>${escapeHTML(editedAtFallback)}</time>)</span>`
    : article.editado ? " (editado)" : "";
  const authorSlug = encodeURIComponent(String(authorProfile?.nickname ?? article.autor ?? "yuridakbrada").trim());
  const authorURL = `../../../autores/?autor=${authorSlug}`;
  const body = parseArticleBody(article.corpo).map(renderBlock).join("\n");
  const sources = renderSources(article.fontes ?? []);
  let cover = "";
  if (coverVideo) {
    cover = renderBlock({ tipo: "midia", url: coverVideo, legenda: article.legendaVideo ?? article.legenda ?? "" });
  } else if (coverURL) {
    // A imagem também pode ser a mídia principal da notícia.
    cover = renderBlock({ tipo: "imagem", url: coverURL, legenda: article.legendaVideo ?? article.legenda ?? "" });
    if (!cover) {
      const legacyPath = coverURL.startsWith("https://") ? new URL(coverURL).pathname.toLowerCase() : coverURL.split("?")[0].toLowerCase();
      if (/\.(mp4|webm|ogg)$/.test(legacyPath)) {
        cover = renderBlock({ tipo: "midia", url: coverURL, legenda: article.legenda ?? "" });
      }
    }
  }
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | DashWatch</title>
<link rel="shortcut icon" href="../../../assets/dashwatch_favicon.png" type="image/x-icon"><link rel="stylesheet" href="../../article.css"><link rel="stylesheet" href="../../../style.css"></head>
<body>
<nav class="group-bar" aria-label="Projetos DashWatch">
  <div class="group-bar-inner">
        <div class="group-projects">
      <a class="group-project group-project-dashwatch active" href="../../../" aria-current="page">DASH<span>WATCH</span></a>
      <span class="group-project group-project-quadros" title="QUADROS. — revista em desenvolvimento">QUADROS.</span>
    </div>
  </div>
</nav>
<header class="site-header">
  <div class="header-top">
    <div class="header-inner">
      <div class="brand-block">
        <a href="/" class="logo" aria-label="DashWatch">\n                    DASH<span>WATCH</span>\n                </a>
        <div class="masthead-tagline">Notícia em sua mão!</div>
      </div>
      <div class="header-actions">
        <div class="search-control">
          <div class="search-box">
            <img class="header-svg-icon search-svg-icon" src="../../../assets/pesquisa.svg" alt="" aria-hidden="true">
            <input type="search" id="search-input" placeholder="Pesquisar notícias..." aria-label="Pesquisar notícias" autocomplete="off">
          </div>
          <div class="search-results" id="search-results" role="list" aria-live="polite"></div>
        </div>
        <button id="theme-toggle" aria-label="Alternar tema" title="Alternar tema" type="button"><img class="header-svg-icon theme-svg-icon" src="../../../assets/lua.svg" alt="" aria-hidden="true"></button>
        <button id="ativar-notificacoes" type="button" aria-label="Ativar notificações" title="Ativar notificações"><img class="header-svg-icon" src="../../../assets/sino.svg" alt="" aria-hidden="true"></button>
        <a id="apoia-se" class="header-support-link" href="https://apoia.se/dashwatch" aria-label="Apoie o DashWatch" title="Apoia-se"><img class="header-svg-icon support-svg-icon" src="../../../assets/moedas.svg" alt="" aria-hidden="true"></a>
      </div>
    </div>
  </div>
  <nav class="main-nav">
    <div class="nav-inner">
      <a href="../../../index.html#destaque">DESTAQUE</a>
      <div class="dropdown">
        <button class="dropdown-button" id="categoriesButton" aria-expanded="false" aria-controls="categoriesMenu">
          CATEGORIAS
          <img class="arrow-icon" src="../../../assets/seta.svg" alt="" aria-hidden="true">
        </button>
        <div class="dropdown-menu" id="categoriesMenu" hidden>
          <a href="../../../index.html#ultimas" data-categoria="Competição">COMPETIÇÃO</a>
          <a href="../../../index.html#ultimas" data-categoria="Níveis">NÍVEIS</a>
          <a href="../../../index.html#ultimas" data-categoria="Comunidade">COMUNIDADE</a>
          <a href="../../../index.html#ultimas" data-categoria="Atualizações">ATUALIZAÇÕES</a>
          <a href="../../../index.html#ultimas" data-categoria="Ferramentas">FERRAMENTAS</a>
        </div>
      </div>
    </div>
  </nav>
</header>
<script src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js" defer></script>
<script>
window.OneSignalDeferred = window.OneSignalDeferred || [];
OneSignalDeferred.push(async function(OneSignal) {
  await OneSignal.init({
    appId: "c0e9507b-bb6b-410f-84c3-4b2d24dc207e",
    serviceWorkerPath: "/push/onesignal/OneSignalSDKWorker.js",
    serviceWorkerParam: { scope: "/push/onesignal/" },
    notifyButton: { enable: false }
  });
  const button = document.getElementById("ativar-notificacoes");
  if (button) button.addEventListener("click", async () => {
    await OneSignal.Notifications.requestPermission();
    await OneSignal.User.PushSubscription.optIn();
  });
});
</script>
<main><article><a class="back" href="../../../index.html">← VOLTAR PARA O PORTAL</a><br><div class="category">${category}</div><h1>${title}</h1><p class="subtitle">${description}</p>
<div class="info"><span>Publicado em ${formattedDate}${formattedTime ? ` às ${formattedTime}` : ""}${editedMeta}</span><span class="dot">•</span><span>Por <strong><a href="${authorURL}">${author}</a></strong></span></div>
${cover}<div class="body">${body}</div>${sources}</article></main>
<footer><strong>DashWatch</strong><br>Notícias de Geometry Dash · ${dateParts[0]}</footer><script src="../../../news.js"></script>
<script>
(() => {
  const editedElement = document.querySelector("[data-edited-at]");
  if (!editedElement) return;
  const editedDate = new Date(editedElement.dateTime);
  if (Number.isNaN(editedDate.getTime())) return;
  const units = [
    { seconds: 31536000, singular: "ano", plural: "anos" },
    { seconds: 2592000, singular: "mês", plural: "meses" },
    { seconds: 86400, singular: "dia", plural: "dias" },
    { seconds: 3600, singular: "hora", plural: "horas" },
    { seconds: 60, singular: "minuto", plural: "minutos" }
  ];
  function refreshEditedTime() {
    const elapsed = Math.floor((Date.now() - editedDate.getTime()) / 1000);
    if (elapsed < 60) {
      editedElement.textContent = elapsed < 0 ? "agora" : "menos de 1 minuto";
      return;
    }
    const unit = units.find(item => elapsed >= item.seconds) || units[units.length - 1];
    const amount = Math.floor(elapsed / unit.seconds);
    editedElement.textContent = amount + " " + (amount === 1 ? unit.singular : unit.plural);
  }
  refreshEditedTime();
  window.setInterval(refreshEditedTime, 60000);
})();
</script></body></html>`;
}

function validArticleInput(article: any): string | null {
  if (typeof article.titulo !== "string" || !article.titulo.trim() ||
      typeof article.descricao !== "string" || !article.descricao.trim() ||
      typeof article.categoria !== "string" || !article.categoria.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(String(article.data))) {
    return "Preencha título, descrição, categoria e data corretamente.";
  }
  const bodyBlocks = parseArticleBody(article.corpo);
  if (!bodyBlocks.length || bodyBlocks.every(block => !String(block.texto ?? block.url ?? "").trim())) {
    return "Adicione o conteúdo da notícia.";
  }
  if (article.imagem && !safeURL(article.imagem) && !isArticleAsset(article.imagem)) return "A miniatura precisa ter um endereço HTTPS válido ou apontar para a pasta assets.";
  if (article.imagem) {
    const rawImage = safeArticleAsset(article.imagem);
    const imagePath = rawImage.startsWith("https://") ? new URL(rawImage).pathname.toLowerCase() : rawImage.toLowerCase();
    if (/\.(mp4|webm|ogg)$/.test(imagePath)) return "O campo imagem do JSON aceita apenas miniaturas estáticas. Coloque o vídeo no campo de vídeo principal.";
  }
  if (article.video) {
    const videoURL = String(article.video).trim();
    const youtubeId = getYouTubeId(videoURL);
    const hostedVideo = normalizeMediaURL(videoURL);
    const hostedPath = hostedVideo ? new URL(hostedVideo).pathname.toLowerCase() : "";
    if (!youtubeId && (!hostedVideo || !/\.(mp4|webm|ogg)$/.test(hostedPath))) {
      return "O vídeo principal precisa ser um link do YouTube ou um arquivo MP4, WebM ou OGG hospedado no GitHub ou no Supabase Storage.";
    }
  }
  return null;
}

function validArticlePath(value: unknown): string {
  const path = String(value ?? "");
  return /^notícias\/\d{4}\/\d{2}\/[a-z0-9-]+\.html$/.test(path) ? path : "";
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return jsonResponse({ erro: "Método não permitido." }, 405, headers);

  try {
    if (!SUPABASE_URL || !SUPABASE_KEY || !GITHUB_TOKEN) throw new Error("Configuração de ambiente incompleta.");
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return jsonResponse({ erro: "Sessão não informada." }, 401, headers);

    const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { "Authorization": authorization, "apikey": SUPABASE_KEY },
    });
    if (!userResponse.ok) return jsonResponse({ erro: "Sessão inválida." }, 401, headers);
    const user = await userResponse.json();
    const isFileUpload = req.headers.get("x-upload-action") === "upload-release";
    const request = isFileUpload ? {} : await req.json();
    const action = isFileUpload ? "upload-release" : String(request.acao ?? "publicar");
    const profileData = await callAuthorProfiles(authorization, "perfil");
    const isOwner = Boolean(profileData.is_owner);
    const authors = Array.isArray(profileData.autores) ? profileData.autores : [];
    const profile = profileData.perfil ?? null;

    if (action === "perfil") {
      return jsonResponse(profileData, 200, headers);
    }

    if (action === "salvar_perfil") {
      const targetId = isOwner ? String(request.user_id ?? user.id) : user.id;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetId)) {
        return jsonResponse({ erro: "ID de usuário inválido." }, 400, headers);
      }
      const clean = cleanAuthorProfile(request);
      const existing = authors.find(item => item.user_id === targetId) || (profile?.user_id === targetId ? profile : null);
      const previousNickname = existing?.nickname;
      const saved = await callAuthorProfiles(authorization, "salvar_perfil", targetId, clean);

      if (existing && previousNickname && previousNickname !== clean.nickname) {
        const news = await readNews();
        let changed = false;
        news.forEach(item => {
          if (item.autor === previousNickname) {
            item.autor = clean.nickname;
            item.autorNome = clean.nome;
            changed = true;
          }
        });
        if (changed) await writeNews(news, `Atualiza autoria de ${clean.nome}`);
      } else if (existing) {
        const news = await readNews();
        let changed = false;
        news.forEach(item => {
          if (item.autor === clean.nickname && item.autorNome !== clean.nome) {
            item.autorNome = clean.nome;
            changed = true;
          }
        });
        if (changed) await writeNews(news, `Atualiza nome de autoria: ${clean.nome}`);
      }
      return jsonResponse(saved, 200, headers);
    }

    if (!profile) {
      return jsonResponse({ erro: "Sua conta ainda não foi autorizada. Envie o ID exibido no painel ao responsável pelo DashWatch." }, 403, headers);
    }

    if (action === "upload-release") {
      const contentType = String(req.headers.get("content-type") ?? "").toLowerCase();
      const extensionByType: Record<string, string> = {
        "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
        "video/mp4": "mp4", "video/webm": "webm", "video/ogg": "ogg",
      };
      const extension = extensionByType[contentType];
      const fileSize = Number(req.headers.get("x-file-size") ?? req.headers.get("content-length") ?? 0);
      if (!extension) return jsonResponse({ erro: "Formato não permitido. Use JPG, PNG, WebP, GIF, MP4, WebM ou OGG." }, 400, headers);
      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > 100 * 1024 * 1024) {
        return jsonResponse({ erro: "O arquivo precisa ter até 100 MB." }, 400, headers);
      }
      if (!req.body) return jsonResponse({ erro: "O arquivo não foi recebido." }, 400, headers);

      const originalName = decodeURIComponent(req.headers.get("x-file-name") ?? "midia");
      const baseName = originalName.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70) || "midia";
      const assetName = `${baseName}-${crypto.randomUUID()}.${extension}`;
      const release = await getOrCreateMediaRelease();
      const uploadBase = String(release.upload_url).replace(/\{\?.*$/, "");
      const uploadURL = new URL(uploadBase);
      uploadURL.searchParams.set("name", assetName);
      const uploadResponse = await fetch(uploadURL, {
        method: "POST",
        headers: { ...githubHeaders(), "Content-Type": contentType },
        body: req.body,
      });
      const asset = await uploadResponse.json().catch(() => ({}));
      if (!uploadResponse.ok) {
        console.error("Falha ao enviar mídia ao GitHub Releases:", asset);
        return jsonResponse({ erro: "O GitHub recusou o arquivo. Verifique as permissões do token e tente novamente." }, 502, headers);
      }
      if (!asset.browser_download_url) throw new Error("O GitHub não retornou o link público do arquivo.");
      return jsonResponse({ sucesso: true, url: asset.browser_download_url, nome: asset.name }, 200, headers);
    }

    if (action === "listar") {
      const news = await readNews();
      const visibleNews = isOwner ? news : news.filter(item => item.autor === profile.nickname);
      return jsonResponse({ sucesso: true, noticias: visibleNews }, 200, headers);
    }

    if (action === "destaque") {
      if (!isOwner) return jsonResponse({ erro: "Somente o administrador principal pode alterar os destaques." }, 403, headers);
      const path = validArticlePath(request.url);
      const position = Number(request.destaque);
      if (!path || !Number.isInteger(position) || position < 0 || position > 6) {
        return jsonResponse({ erro: "Notícia ou posição de destaque inválida." }, 400, headers);
      }
      const news = await readNews();
      const target = news.find(item => item.url === path);
      if (!target) return jsonResponse({ erro: "Notícia não encontrada." }, 404, headers);
      if (position !== 0) news.forEach(item => { if (item.url !== path && Number(item.destaque) === position) delete item.destaque; });
      if (position === 0) delete target.destaque;
      else target.destaque = position;
      await writeNews(news, `Atualiza destaque: ${target.titulo}`);
      return jsonResponse({ sucesso: true, mensagem: "Destaques atualizados." }, 200, headers);
    }

    if (action === "editar") {
      const path = validArticlePath(request.url);
      if (!path) return jsonResponse({ erro: "Endereço da notícia inválido." }, 400, headers);
      const validationError = validArticleInput(request);
      if (validationError) return jsonResponse({ erro: validationError }, 400, headers);
      const news = await readNews();
      const entry = news.find(item => item.url === path);
      if (!entry) return jsonResponse({ erro: "Notícia não encontrada no catálogo." }, 404, headers);
      if (!isOwner && entry.autor !== profile.nickname) return jsonResponse({ erro: "Você só pode editar notícias publicadas por sua conta." }, 403, headers);
      const existingArticle = await getGitHubFile(path);
      if (!existingArticle) return jsonResponse({ erro: "O arquivo HTML desta notícia não foi encontrado." }, 404, headers);

      const articleAuthor = authors.find(item => item.nickname === entry.autor) ?? profile;
      const updatedEntry = {
        ...entry,
        titulo: request.titulo.trim(),
        descricao: request.descricao.trim(),
        categoria: request.categoria.trim(),
        autor: entry.autor || articleAuthor.nickname,
        autorNome: entry.autorNome || articleAuthor.nome,
        data: request.data,
        hora: String(request.hora ?? ""),
        editado: true,
        ultimaEdicao: new Date().toISOString(),
        imagem: catalogImage(request.imagem),
        video: String(request.video ?? "").trim(),
        legendaVideo: String(request.legendaVideo ?? "").trim(),
        tags: Array.isArray(request.tags) ? request.tags : [],
      };
      const updatedArticle = {
        ...updatedEntry,
        corpo: parseArticleBody(request.corpo),
        fontes: Array.isArray(request.fontes) ? request.fontes : [],
      };
      const html = buildArticle(updatedArticle, articleAuthor);
      await saveGitHubFile(path, html, `Edita notícia: ${request.titulo}`);
      Object.assign(entry, updatedEntry);
      await writeNews(news, `Atualiza catálogo após edição: ${request.titulo}`);
      return jsonResponse({ sucesso: true, mensagem: "Notícia atualizada com sucesso!", url: path }, 200, headers);
    }

    if (action !== "publicar") return jsonResponse({ erro: "Ação desconhecida." }, 400, headers);
    const validationError = validArticleInput(request);
    if (validationError) return jsonResponse({ erro: validationError }, 400, headers);

    const slug = slugify(request.titulo);
    if (!slug) return jsonResponse({ erro: "Não foi possível criar o endereço da notícia." }, 400, headers);
    const [year, month] = request.data.split("-");
    const articlePath = `notícias/${year}/${month}/${slug}.html`;
    if (await getGitHubFile(articlePath)) return jsonResponse({ erro: "Já existe uma notícia com esse endereço. Altere o título." }, 409, headers);

    const news = await readNews();
    if (news.some(item => item.url === articlePath)) return jsonResponse({ erro: "Essa notícia já está cadastrada no noticias.json." }, 409, headers);
    const entry = {
      titulo: request.titulo.trim(), descricao: request.descricao.trim(), categoria: request.categoria.trim(),
      autor: profile.nickname, autorNome: profile.nome, data: request.data, hora: String(request.hora ?? ""), url: articlePath,
      imagem: catalogImage(request.imagem), video: String(request.video ?? "").trim(),
      legendaVideo: String(request.legendaVideo ?? "").trim(), tags: Array.isArray(request.tags) ? request.tags : [],
    };
    await saveGitHubFile(articlePath, buildArticle(request, profile), `Publica notícia: ${request.titulo}`);
    news.unshift(entry);
    await writeNews(news, `Atualiza noticias.json: ${request.titulo}`);
    return jsonResponse({ sucesso: true, mensagem: "Notícia publicada com sucesso!", url: articlePath }, 200, headers);
  } catch (error) {
    console.error(error);
    return jsonResponse({ erro: error instanceof Error ? error.message : "Erro interno ao administrar notícias." }, 500, headers);
  }
});
