/* Acesso seguro ao armazenamento: evita que restrições do navegador interrompam o restante do script. */
function dwStorageGet(key) {
    try { return window.localStorage.getItem(key); }
    catch (error) { console.warn("[DashWatch] Não foi possível ler o armazenamento local:", error); return null; }
}
function dwStorageSet(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (error) { console.warn("[DashWatch] Não foi possível salvar no armazenamento local:", error); return false; }
}

/* Caminhos relativos para notícias antigas (ano/mês) e novas (ano/mês/dia). */
const DW_ARTICLE_DEPTH = Math.max(3, location.pathname.split("/").filter(Boolean).length - 1);
const DW_ARTICLE_ROOT = "../".repeat(DW_ARTICLE_DEPTH);
const DW_ARTICLE_SECTION = "../".repeat(Math.max(1, DW_ARTICLE_DEPTH - 1));

/* Padronização global das páginas de notícias com a estrutura real do index.html. */
(function normalizeArticleLayout() {
    // Remove os estilos antigos embutidos e garante o CSS editorial atual em todas as notícias.
    document.querySelectorAll("style").forEach(style => style.remove());
    let articleStyles = document.querySelector('link[rel="stylesheet"][href*="article.css"]');
    if (!articleStyles) {
        articleStyles = document.createElement("link");
        articleStyles.rel = "stylesheet";
        document.head.appendChild(articleStyles);
    }
    // Evita cache antigo e garante que o CSS editorial atualizado seja usado.
    articleStyles.href = DW_ARTICLE_SECTION + "article.css?v=20261227-2";

    // A folha oficial do index é carregada por último para que o header use exatamente o mesmo CSS.
    let homeStyles = document.querySelector('link[rel="stylesheet"][href*="style.css"]');
    if (!homeStyles) {
        homeStyles = document.createElement("link");
        homeStyles.rel = "stylesheet";
        homeStyles.href = DW_ARTICLE_ROOT + "style.css";
        document.head.appendChild(homeStyles);
    } else {
        homeStyles.remove();
        document.head.appendChild(homeStyles);
    }
    // Converte estruturas antigas para o mesmo esqueleto semântico usado nas notícias atuais.
    const existingMain = document.querySelector("main");
    let articleElement = document.querySelector("main > article") || document.querySelector("main article") || document.querySelector("article");
    if (existingMain && !articleElement) {
        const normalizedArticle = document.createElement("article");
        while (existingMain.firstChild) normalizedArticle.appendChild(existingMain.firstChild);
        existingMain.appendChild(normalizedArticle);
        articleElement = normalizedArticle;
    } else if (articleElement && !articleElement.closest("main")) {
        const normalizedMain = document.createElement("main");
        articleElement.parentNode.insertBefore(normalizedMain, articleElement);
        normalizedMain.appendChild(articleElement);
    }
    // Remove a quebra de linha antiga que criava um vão entre o botão de retorno e a categoria.
    document.querySelectorAll("main article .back").forEach(link => {
        let next = link.nextSibling;
        while (next && next.nodeType === Node.TEXT_NODE && !next.textContent.trim()) next = next.nextSibling;
        if (next?.nodeType === Node.ELEMENT_NODE && next.tagName === "BR") next.remove();
    });

    document.querySelectorAll(".article-body").forEach(element => {
        element.classList.remove("article-body");
        element.classList.add("body");
    });
    document.querySelectorAll(".article-image").forEach(element => {
        element.classList.remove("article-image");
        element.classList.add("image");
    });

    if (!document.querySelector(".group-bar")) {
        const groupBar = document.createElement("nav");
        groupBar.className = "group-bar";
        groupBar.setAttribute("aria-label", "Projetos do Grupo DashWatch");
        groupBar.innerHTML = `
            <div class="group-bar-inner">
                                <div class="group-projects">
                    <a class="group-project group-project-dashwatch active" href="${DW_ARTICLE_ROOT}" aria-current="page">DASH<span>WATCH</span></a>
                    <span class="group-project group-project-quadros" title="QUADROS. — revista em desenvolvimento">QUADROS.</span>
                </div>
            </div>`;
        document.body.insertBefore(groupBar, document.body.firstChild);
    }

    const oldHeader = document.querySelector("header");
    if (oldHeader) {
        oldHeader.outerHTML = `
<header class="site-header">
    <div class="header-top">
        <div class="header-inner">
            <div class="brand-block">
                <a href="${DW_ARTICLE_ROOT}index.html" class="logo" aria-label="DashWatch">
                    DASH<span>WATCH</span>
                </a>
                <div class="masthead-tagline">Notícia em sua mão!</div>
            </div>
            <div class="header-actions">
                <div class="search-control">
                    <div class="search-box">
                        <img class="header-svg-icon search-svg-icon" src="${DW_ARTICLE_ROOT}assets/pesquisa.svg" alt="" aria-hidden="true">
                        <input type="search" id="search-input" placeholder="Pesquisar notícias..." aria-label="Pesquisar notícias" autocomplete="off">
                    </div>
                    <div class="search-results" id="search-results" role="list" aria-live="polite"></div>
                </div>
                <button id="theme-toggle" aria-label="Alternar tema" title="Alternar tema" type="button"><img class="header-svg-icon theme-svg-icon" src="${DW_ARTICLE_ROOT}assets/lua.svg" alt="" aria-hidden="true"></button>
                <button id="ativar-notificacoes" type="button" aria-label="Ativar notificações" title="Ativar notificações"><img class="header-svg-icon" src="${DW_ARTICLE_ROOT}assets/sino.svg" alt="" aria-hidden="true"></button>
                <a id="apoia-se" class="header-support-link" href="https://apoia.se/dashwatch" aria-label="Apoie o DashWatch" title="Apoia-se"><img class="header-svg-icon support-svg-icon" src="${DW_ARTICLE_ROOT}assets/moedas.svg" alt="" aria-hidden="true"></a>
            </div>
        </div>
    </div>
    <nav class="main-nav">
        <div class="nav-inner">
            <a href="${DW_ARTICLE_ROOT}index.html#destaque">DESTAQUE</a>
            <div class="dropdown">
                <button class="dropdown-button" id="categoriesButton" aria-expanded="false" aria-controls="categoriesMenu">
                    CATEGORIAS
                    <img class="arrow-icon" src="${DW_ARTICLE_ROOT}assets/seta.svg" alt="" aria-hidden="true">
                </button>
                <div class="dropdown-menu" id="categoriesMenu" hidden>
                    <a href="#" data-categoria="Competição">COMPETIÇÃO</a>
                    <a href="#" data-categoria="Níveis">NÍVEIS</a>
                    <a href="#" data-categoria="Comunidade">COMUNIDADE</a>
                    <a href="#" data-categoria="Atualizações">ATUALIZAÇÕES</a>
                    <a href="#" data-categoria="Ferramentas">FERRAMENTAS</a>
                    <a href="#" data-categoria="Música">MÚSICA</a>
                </div>
            </div>
        </div>
    </nav>
</header>`;
    }

    document.querySelectorAll("#theme-toggle").forEach(button => {
        if (!button.closest(".site-header")) button.remove();
    });

    // Notícias novas já inicializam o SDK no próprio HTML; só inicializa aqui nas antigas.
    if (!document.querySelector('script[src*="OneSignalSDK.page.js"]')) {
        window.OneSignalDeferred = window.OneSignalDeferred || [];
        window.OneSignalDeferred.push(async function(OneSignal) {
            await OneSignal.init({
                appId: "c0e9507b-bb6b-410f-84c3-4b2d24dc207e",
                serviceWorkerPath: "/push/onesignal/OneSignalSDKWorker.js",
                serviceWorkerParam: { scope: "/push/onesignal/" },
                notifyButton: { enable: false }
            });
            const button = document.getElementById("ativar-notificacoes");
            button?.addEventListener("click", async () => {
                await OneSignal.Notifications.requestPermission();
                await OneSignal.User.PushSubscription.optIn();
            });
        });
        const sdk = document.createElement("script");
        sdk.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
        sdk.defer = true;
        document.head.appendChild(sdk);
    }
})();

// Corrige o retorno ao portal: notícias em /notícias/AAAA/MM/DD/ precisam subir quatro níveis.
document.querySelectorAll('a.back[href]').forEach(link => {
    link.href = "/index.html";
});

const themeToggle = document.getElementById("theme-toggle");
const searchInput = document.getElementById("search-input");
const searchResults = document.getElementById("search-results");
const categoriesButton = document.getElementById("categoriesButton");
const categoriesMenu = document.getElementById("categoriesMenu");

function applyArticleTheme(theme) {
    const dark = theme === "dark";
    document.body.classList.toggle("dark-mode", dark);
    const icon = themeToggle?.querySelector("img");
    if (icon) icon.src = DW_ARTICLE_ROOT + "assets/" + (dark ? "sol.svg" : "lua.svg");
    themeToggle?.setAttribute("aria-label", dark ? "Ativar tema claro" : "Ativar tema escuro");
}
applyArticleTheme(dwStorageGet("theme") === "dark" ? "dark" : "light");
themeToggle?.addEventListener("click", () => {
    const next = document.body.classList.contains("dark-mode") ? "light" : "dark";
    dwStorageSet("theme", next);
    applyArticleTheme(next);
});

categoriesButton?.addEventListener("click", event => {
    event.stopPropagation();
    const open = categoriesButton.getAttribute("aria-expanded") === "true";
    categoriesButton.setAttribute("aria-expanded", String(!open));
    if (categoriesMenu) categoriesMenu.hidden = open;
});
document.addEventListener("click", event => {
    if (!event.target.closest(".dropdown")) {
        categoriesButton?.setAttribute("aria-expanded", "false");
        if (categoriesMenu) categoriesMenu.hidden = true;
    }
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        categoriesButton?.setAttribute("aria-expanded", "false");
        if (categoriesMenu) categoriesMenu.hidden = true;
        searchResults?.classList.remove("active");
    }
});

let articleNews = [];
fetch(DW_ARTICLE_ROOT + "noticias.json")
    .then(response => response.ok ? response.json() : [])
    .then(items => {
        articleNews = Array.isArray(items) ? items : [];
        const currentPath = decodeURIComponent(window.location.pathname).split("/").filter(Boolean).join("/");
        const currentArticle = articleNews.find(item => String(item.url || "").split("/").filter(Boolean).join("/") === currentPath);
        if (currentArticle) {
            const published = document.querySelector(".info span:first-child");
            if (published && currentArticle.data) {
                const [year, month, day] = currentArticle.data.split("-").map(Number);
                const date = new Date(year, month - 1, day);
                const formatted = new Intl.DateTimeFormat("pt-BR", {
                    day: "numeric", month: "long", year: "numeric"
                }).format(date);
                const publishedText = "Publicado em " + formatted +
                    (currentArticle.hora ? " às " + currentArticle.hora : "");
                // Atualiza somente o texto da publicação, preservando o indicador de edição.
                const firstTextNode = Array.from(published.childNodes).find(node => node.nodeType === Node.TEXT_NODE);
                if (firstTextNode) {
                    firstTextNode.textContent = publishedText + " ";
                } else {
                    published.insertBefore(document.createTextNode(publishedText + " "), published.firstChild);
                }
                if (currentArticle.editado && !published.querySelector(".edited-label") &&
                    !published.textContent.includes("(editado)")) {
                    published.appendChild(document.createTextNode("(editado)"));
                }
            }
        }
        // Rankings Rated+ e Pemonlist dentro das notícias da categoria Competição.
        if (currentArticle && normalizeArticleSearch(currentArticle.categoria) === "competicao") {
            inserirRankingsCompeticao();
        }
        const authorStrong = document.querySelector(".info strong");
        if (currentArticle?.autor && authorStrong) {
            authorStrong.textContent = currentArticle.autorNome || authorStrong.textContent || currentArticle.autor;
            let authorLink = authorStrong.closest("a");
            if (!authorLink) {
                authorLink = document.createElement("a");
                authorStrong.replaceWith(authorLink);
                authorLink.appendChild(authorStrong);
            }
            authorLink.href = DW_ARTICLE_ROOT + "autores/?autor=" + encodeURIComponent(currentArticle.autor);
        }
    })
    .catch(() => { articleNews = []; });


/* Rankings Rated+ e Pemonlist em faixas horizontais deslizantes. */
function inserirRankingsCompeticao() {
    inserirFaixaRanking({
        id: "pointercrate-ranking",
        titulo: "Top 50 Rated+",
        subtitulo: "Os níveis mais difíceis do Geometry Dash",
        linkTitulo: "https://pointercrate.com/ratedplus/",
        textoLink: "VER RANKING ↗",
        arquivo: "competicao/top50.json",
        aria: "Top 50 Rated+ da Pointercrate"
    });
    inserirFaixaRanking({
        id: "pemonlist-ranking",
        titulo: "Top 50 Pemonlist",
        subtitulo: "Os platformer demons mais difíceis",
        linkTitulo: "https://pemonlist.com/",
        textoLink: "VER RANKING ↗",
        arquivo: "competicao/pemonlist.json",
        aria: "Top 50 da Pemonlist"
    });
}

function inserirFaixaRanking(config) {
    const article = document.querySelector("main article");
    const category = article?.querySelector(".category");
    if (!article || !category || article.querySelector("#" + config.id)) return;

    const faixa = document.createElement("section");
    faixa.className = "pointercrate-ranking";
    faixa.id = config.id;

    const heading = document.createElement("div");
    heading.className = "pointercrate-ranking-heading";

    const titleGroup = document.createElement("div");
    titleGroup.className = "pointercrate-ranking-title-group";

    const eyebrow = document.createElement("span");
    eyebrow.className = "pointercrate-ranking-eyebrow";
    eyebrow.textContent = config.id === "pointercrate-ranking" ? "GEOMETRY DASH · DEMONLIST" : "GEOMETRY DASH · PLATFORMER";

    const title = document.createElement("h2");
    title.textContent = config.titulo;

    const subtitle = document.createElement("p");
    subtitle.className = "pointercrate-ranking-subtitle";
    subtitle.textContent = config.subtitulo;

    titleGroup.append(eyebrow, title, subtitle);

    const source = document.createElement("a");
    source.className = "pointercrate-ranking-source";
    source.href = config.linkTitulo;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.textContent = config.textoLink;
    heading.append(titleGroup, source);

    const viewport = document.createElement("div");
    viewport.className = "pointercrate-marquee";
    viewport.setAttribute("role", "region");
    viewport.setAttribute("aria-label", config.aria);

    const track = document.createElement("div");
    track.className = "pointercrate-track";

    faixa.append(heading, viewport);
    viewport.appendChild(track);

    if (config.id === "pemonlist-ranking") {
        const rated = article.querySelector("#pointercrate-ranking");
        if (rated) rated.insertAdjacentElement("afterend", faixa);
        else category.insertAdjacentElement("beforebegin", faixa);
    } else {
        category.insertAdjacentElement("beforebegin", faixa);
    }

    fetch(DW_ARTICLE_ROOT + config.arquivo)
        .then(response => {
            if (!response.ok) throw new Error("Falha ao carregar " + config.arquivo);
            return response.json();
        })
        .then(levels => {
            if (!Array.isArray(levels) || levels.length !== 50) {
                throw new Error(config.arquivo + " não contém exatamente 50 níveis.");
            }

            const createGroup = () => {
                const group = document.createElement("div");
                group.className = "pointercrate-group";
                group.setAttribute("aria-hidden", "true");

                levels.forEach(level => {
                    const card = document.createElement("div");
                    card.className = "pointercrate-card";

                    const position = document.createElement("span");
                    position.className = "pointercrate-position";
                    position.textContent = "#" + String(level.posicao).padStart(2, "0");

                    const movement = document.createElement("span");
                    movement.className = "pointercrate-movement";
                    const previous = Number(level.posicaoAnterior);
                    const current = Number(level.posicao);
                    if (Number.isFinite(previous) && previous > 0 && previous !== current) {
                        if (previous > current) {
                            movement.classList.add("is-up");
                            movement.textContent = "▲";
                            movement.setAttribute("aria-label", "Subiu " + (previous - current) + " posições");
                        } else {
                            movement.classList.add("is-down");
                            movement.textContent = "▼";
                            movement.setAttribute("aria-label", "Caiu " + (current - previous) + " posições");
                        }
                    } else if (Number.isFinite(previous) && previous === current) {
                        movement.classList.add("is-stable");
                        movement.textContent = "—";
                        movement.setAttribute("aria-label", "Manteve a posição");
                    } else {
                        movement.classList.add("is-unknown");
                        movement.textContent = "·";
                        movement.setAttribute("aria-label", "Sem histórico de posição");
                    }

                    const details = document.createElement("div");
                    details.className = "pointercrate-ranking-details";

                    const name = config.id === "pointercrate-ranking" && level.url
                        ? document.createElement("a") : document.createElement("span");
                    name.className = "pointercrate-level";
                    name.textContent = level.nome;
                    if (name.tagName === "A") {
                        name.href = level.url;
                        name.target = "_blank";
                        name.rel = "noopener noreferrer";
                    }

                    const creator = config.id === "pointercrate-ranking" && level.urlCriador
                        ? document.createElement("a") : document.createElement("span");
                    creator.className = "pointercrate-creator";
                    creator.textContent = level.criador;
                    if (creator.tagName === "A") {
                        creator.href = level.urlCriador;
                        creator.target = "_blank";
                        creator.rel = "noopener noreferrer";
                    }

                    details.append(name, creator);
                    card.append(position, movement, details);
                    group.appendChild(card);
                });
                return group;
            };

            track.append(createGroup(), createGroup());
        })
        .catch(error => {
            console.error("[DashWatch] Não foi possível montar " + config.titulo + ":", error);
            faixa.remove();
        });
}

function normalizeArticleSearch(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function renderArticleSearch(items) {
    if (!searchResults) return;
    searchResults.classList.add("active");
    if (!items.length) {
        searchResults.innerHTML = '<div class="search-empty">Nenhuma notícia encontrada.</div>';
        return;
    }
    searchResults.innerHTML = items.slice(0, 8).map(item => {
        const image = item.imagem ? '<img src="' + DW_ARTICLE_ROOT + item.imagem.replace(/^\/+/, "") + '" alt="">' : "";
        const href = DW_ARTICLE_ROOT + String(item.url || "").replace(/^\/+/, "");
        const title = String(item.titulo || "Sem título").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
        const category = String(item.categoria || "GERAL").replace(/[&<>"']/g, "");
        return '<article class="search-result"><a class="search-result-link" href="' + href + '">' + image +
            '<div><div class="search-result-category">' + category + '</div><h3>' + title + '</h3>' +
            '<div class="search-result-date">' + (item.data || "") + '</div></div></a></article>';
    }).join("");
}
searchInput?.addEventListener("input", () => {
    const term = normalizeArticleSearch(searchInput.value.trim());
    if (!term) { searchResults?.classList.remove("active"); return; }
    const found = articleNews.filter(item => normalizeArticleSearch([
        item.titulo, item.descricao, item.categoria, item.autor,
        ...(Array.isArray(item.tags) ? item.tags : [])
    ].join(" ")).includes(term));
    renderArticleSearch(found);
});
document.addEventListener("click", event => {
    if (!event.target.closest(".search-control")) searchResults?.classList.remove("active");
});
document.querySelectorAll("[data-categoria]").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();
        if (searchInput) {
            searchInput.value = link.dataset.categoria || "";
            searchInput.dispatchEvent(new Event("input"));
            searchInput.focus();
        }
        categoriesButton?.setAttribute("aria-expanded", "false");
        if (categoriesMenu) categoriesMenu.hidden = true;
    });
});

// Compartilhamento por plataforma nas páginas de notícias.
(function setupArticleSharing() {
    function addShareButtons() {
        const article = document.querySelector("main article");
        if (!article) return;
        let wrapper = article.querySelector(".article-share");
        if (!wrapper) {
            const firstMedia = article.querySelector(".image-wrapper");
            if (!firstMedia) return;
            wrapper = document.createElement("div");
            wrapper.className = "article-share";
            firstMedia.parentNode.insertBefore(wrapper, firstMedia);
        }
        if (!wrapper.querySelector("[data-share-whatsapp]")) {
            wrapper.insertAdjacentHTML("beforeend", '<button class="share-button share-whatsapp" type="button" data-share-whatsapp aria-label="Compartilhar no WhatsApp"><svg class="share-brand-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.52 3.48A11.86 11.86 0 0 0 12.08 0C5.5 0 .15 5.34.15 11.92c0 2.1.55 4.15 1.6 5.96L.05 24l6.28-1.65a11.9 11.9 0 0 0 5.74 1.46h.01c6.57 0 11.92-5.35 11.92-11.93 0-3.18-1.24-6.17-3.48-8.4ZM12.08 21.8a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.87 9.87 0 1 1 8.38 4.62Zm5.42-7.4c-.3-.15-1.77-.87-2.05-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.47-.88-.78-1.48-1.75-1.65-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.48.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z"/></svg></button>');
        }
        if (!wrapper.querySelector("[data-share-discord]")) {
            wrapper.insertAdjacentHTML("beforeend", '<button class="share-button share-discord" type="button" data-share-discord aria-label="Copiar notícia para compartilhar no Discord"><svg class="share-brand-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.73 5.02A19.4 19.4 0 0 0 14.9 3.5l-.6 1.22a18 18 0 0 0-4.6 0L9.1 3.5a19.3 19.3 0 0 0-4.83 1.52C1.2 9.5.37 13.88.78 18.2a19.5 19.5 0 0 0 5.93 3l1.28-2.08a12.7 12.7 0 0 1-2.02-.98l.5-.39c3.9 1.8 8.14 1.8 12 0l.51.39c-.65.39-1.33.72-2.03.98l1.28 2.08a19.4 19.4 0 0 0 5.94-3c.5-5.02-.86-9.36-4.44-13.18ZM8.8 15.7c-1.16 0-2.1-1.06-2.1-2.36s.92-2.36 2.1-2.36 2.12 1.07 2.1 2.36c0 1.3-.93 2.36-2.1 2.36Zm6.4 0c-1.16 0-2.1-1.06-2.1-2.36s.92-2.36 2.1-2.36 2.12 1.07 2.1 2.36c0 1.3-.92 2.36-2.1 2.36Z"/></svg></button>');
        }
        if (!wrapper.querySelector("[data-share-article]")) {
            wrapper.insertAdjacentHTML("beforeend", '<button class="share-button share-native" type="button" data-share-article><svg class="share-brand-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7a3.3 3.3 0 0 0 0-1.39l7.05-4.11A3 3 0 1 0 15 5c0 .23.03.46.08.67L8.03 9.78a3 3 0 1 0 0 4.44l7.12 4.16c-.05.19-.07.4-.07.62a2.92 2.92 0 1 0 2.92-2.92Z"/></svg></button>');
        }
    }

    addShareButtons();

    document.addEventListener("click", async event => {
        const whatsappButton = event.target.closest("[data-share-whatsapp]");
        const discordButton = event.target.closest("[data-share-discord]");
        const nativeButton = event.target.closest("[data-share-article]");
        if (!whatsappButton && !discordButton && !nativeButton) return;

        const title = document.querySelector("main article h1")?.textContent?.trim() || document.title;
        const url = window.location.href;
        const intro = "Leia esta notícia que eu encontrei aqui!";
        const message = intro + "\n\n" + title + "\n\n" + url;
        const discordMessage = intro + "\n\n[" + title + "](" + url + ")";

        if (whatsappButton) {
            const whatsappURL = "https://wa.me/?text=" + encodeURIComponent(message);
            window.open(whatsappURL, "_blank", "noopener,noreferrer");
            return;
        }

        if (discordButton) {
            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(discordMessage);
                    const originalTitle = discordButton.title;
                    discordButton.title = "Copiado!";
                    window.setTimeout(() => { discordButton.title = originalTitle; }, 1800);
                } else {
                    window.prompt("Copie a mensagem para compartilhar no Discord:", discordMessage);
                }
            } catch (error) {
                console.error("[DashWatch] Falha ao copiar para o Discord:", error);
                window.prompt("Copie a mensagem para compartilhar no Discord:", discordMessage);
            }
            return;
        }

        const shareData = { title, text: intro + "\n\n" + title, url };
        try {
            if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
                await navigator.share(shareData);
            } else if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(message);
                const originalTitle = nativeButton.title;
                nativeButton.title = "Link copiado!";
                window.setTimeout(() => { nativeButton.title = originalTitle; }, 1800);
            } else {
                window.prompt("Copie a mensagem para compartilhar:", message);
            }
        } catch (error) {
            if (error?.name !== "AbortError") console.error("[DashWatch] Falha ao compartilhar:", error);
        }
    });
})();

document.addEventListener("DOMContentLoaded", () => {
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("theme-ready")));
});

// =========================================
// TUTORIAL DE TRADUÇÃO DO NAVEGADOR
// =========================================
(function iniciarAjudaDeTraducao() {
    const idioma = (navigator.language || navigator.userLanguage || "pt-BR").toLowerCase();
    const jaDispensou = dwStorageGet("dashwatch-translation-dismissed") === "1";

    // O portal já está em português: não há motivo para exibir o aviso.
    if (idioma.startsWith("pt") || jaDispensou) return;

    let nomeIdioma = idioma;
    try {
        nomeIdioma = new Intl.DisplayNames(["pt-BR"], { type: "language" }).of(idioma) || idioma;
    } catch (_) {}

    const aviso = document.createElement("section");
    aviso.className = "dw-translate-prompt";
    aviso.setAttribute("aria-label", "Ajuda para traduzir o DashWatch");
    aviso.innerHTML = `
        <h2>🌐 Percebemos o seu idioma!</h2>
        <p>Seu navegador está configurado em <strong>${nomeIdioma}</strong>. Deseja aprender a traduzir automaticamente o DashWatch?</p>
        <div class="dw-translate-actions">
            <button class="dw-primary" type="button" data-translate-start>Ativar tradução</button>
            <button type="button" data-translate-dismiss>Continuar em português</button>
        </div>
    `;
    document.body.appendChild(aviso);

    const fecharAviso = () => aviso.remove();

    aviso.querySelector("[data-translate-dismiss]").addEventListener("click", () => {
        dwStorageSet("dashwatch-translation-dismissed", "1");
        fecharAviso();
    });

    aviso.querySelector("[data-translate-start]").addEventListener("click", () => {
        fecharAviso();
        abrirSelecaoDeNavegador();
    });

    function abrirSelecaoDeNavegador() {
        const overlay = document.createElement("div");
        overlay.className = "dw-translate-overlay";
        overlay.innerHTML = `
            <section class="dw-translate-dialog" role="dialog" aria-modal="true" aria-labelledby="dw-translate-title">
                <div class="dw-translate-kicker">DashWatch · Tradução</div>
                <h2 id="dw-translate-title">Qual navegador você utiliza?</h2>
                <p>Escolha seu navegador para ver as instruções de tradução automática.</p>
                <div class="dw-browser-choices">
                    <button class="dw-browser-choice" type="button" data-browser="chromium">Chromium</button>
                    <button class="dw-browser-choice" type="button" data-browser="edge">Edge</button>
                    <button class="dw-browser-choice" type="button" data-browser="firefox">Firefox</button>
                </div>
                <div class="dw-translate-actions">
                    <button type="button" data-translate-close>Fechar</button>
                </div>
            </section>
        `;
        document.body.appendChild(overlay);

        overlay.querySelector("[data-translate-close]").addEventListener("click", () => overlay.remove());
        overlay.addEventListener("click", event => {
            if (event.target === overlay) overlay.remove();
        });

        overlay.querySelectorAll("[data-browser]").forEach(button => {
            button.addEventListener("click", () => mostrarTutorial(overlay, button.dataset.browser));
        });
    }

    function mostrarTutorial(overlay, navegador) {
        const tutoriais = {
            chromium: {
                nome: "Chromium (Chrome e similares)",
                passos: [
                    "Abra o menu de três pontos do navegador.",
                    "Selecione “Traduzir…” ou “Traduzir para português”. Em alguns navegadores, a opção também aparece ao clicar com o botão direito na página.",
                    "Escolha português como idioma de destino.",
                    "Se aparecer a opção, marque para sempre traduzir páginas em " + nomeIdioma + "."
                ],
                nota: "A disponibilidade e o nome da opção variam entre Chrome, Chromium, Brave e outros navegadores baseados em Chromium."
            },
            edge: {
                nome: "Microsoft Edge",
                passos: [
                    "Procure o ícone de tradução na barra de endereços quando a página estiver aberta.",
                    "Clique nele e escolha português como idioma de destino.",
                    "Se desejar, abra as opções de tradução e escolha traduzir sempre páginas neste idioma."
                ],
                nota: "Se o ícone não aparecer, abra Configurações → Idiomas e ative a oferta de tradução de páginas que não estejam em um idioma que você lê."
            },
            firefox: {
                nome: "Mozilla Firefox",
                passos: [
                    "Clique no ícone de tradução na barra de endereços, quando ele aparecer.",
                    "Escolha o idioma de origem e português como idioma de destino.",
                    "Clique em “Traduzir” para exibir a página no idioma escolhido."
                ],
                nota: "O tradutor integrado depende da versão do Firefox e dos idiomas disponíveis. Se o ícone não aparecer, atualize o navegador e confira se a tradução de páginas está disponível."
            }
        };

        const tutorial = tutoriais[navegador];
        if (!tutorial) return;

        const passos = tutorial.passos.map(passo => "<li>" + passo + "</li>").join("");
        overlay.querySelector(".dw-translate-dialog").innerHTML = `
            <div class="dw-translate-kicker">DashWatch · Tradução</div>
            <h2>${tutorial.nome}</h2>
            <ol class="dw-translate-steps">${passos}</ol>
            <div class="dw-translate-note">${tutorial.nota}</div>
            <div class="dw-translate-actions">
                <button type="button" data-translate-back>Voltar</button>
                <button class="dw-primary" type="button" data-translate-done>Entendi</button>
            </div>
        `;

        overlay.querySelector("[data-translate-back]").addEventListener("click", () => {
            overlay.remove();
            abrirSelecaoDeNavegador();
        });
        overlay.querySelector("[data-translate-done]").addEventListener("click", () => {
            dwStorageSet("dashwatch-translation-dismissed", "1");
            overlay.remove();
        });
    }

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            document.querySelectorAll(".dw-translate-overlay").forEach(element => element.remove());
        }
    });
})();
