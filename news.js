/* Acesso seguro ao armazenamento: evita que restrições do navegador interrompam o restante do script. */
function dwStorageGet(key) {
    try { return window.localStorage.getItem(key); }
    catch (error) { console.warn("[DashWatch] Não foi possível ler o armazenamento local:", error); return null; }
}
function dwStorageSet(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (error) { console.warn("[DashWatch] Não foi possível salvar no armazenamento local:", error); return false; }
}

/* Padronização global das páginas de notícias com a estrutura real do index.html. */
(function normalizeArticleLayout() {
    // Remove os estilos antigos embutidos e garante o CSS editorial atual em todas as notícias.
    document.querySelectorAll("style").forEach(style => style.remove());
    let articleStyles = document.querySelector('link[rel="stylesheet"][href*="article.css"]');
    if (!articleStyles) {
        articleStyles = document.createElement("link");
        articleStyles.rel = "stylesheet";
        articleStyles.href = "../../article.css";
        document.head.appendChild(articleStyles);
    }

    // A folha oficial do index é carregada por último para que o header use exatamente o mesmo CSS.
    let homeStyles = document.querySelector('link[rel="stylesheet"][href*="style.css"]');
    if (!homeStyles) {
        homeStyles = document.createElement("link");
        homeStyles.rel = "stylesheet";
        homeStyles.href = "../../../style.css";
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
                    <a class="group-project group-project-dashwatch active" href="../../../" aria-current="page">DASH<span>WATCH</span></a>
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
                <a href="../../../index.html" class="logo" aria-label="DashWatch">
                    DASH<span>WATCH</span>
                </a>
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
                    <a href="#" data-categoria="Competição">COMPETIÇÃO</a>
                    <a href="#" data-categoria="Níveis">NÍVEIS</a>
                    <a href="#" data-categoria="Comunidade">COMUNIDADE</a>
                    <a href="#" data-categoria="Atualizações">ATUALIZAÇÕES</a>
                    <a href="#" data-categoria="Ferramentas">FERRAMENTAS</a>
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
const themeToggle = document.getElementById("theme-toggle");
const searchInput = document.getElementById("search-input");
const searchResults = document.getElementById("search-results");
const categoriesButton = document.getElementById("categoriesButton");
const categoriesMenu = document.getElementById("categoriesMenu");

function applyArticleTheme(theme) {
    const dark = theme === "dark";
    document.body.classList.toggle("dark-mode", dark);
    const icon = themeToggle?.querySelector("img");
    if (icon) icon.src = "../../../assets/" + (dark ? "sol.svg" : "lua.svg");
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
fetch("../../../noticias.json")
    .then(response => response.ok ? response.json() : [])
    .then(items => { articleNews = Array.isArray(items) ? items : []; })
    .catch(() => { articleNews = []; });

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
        const image = item.imagem ? '<img src="../../../' + item.imagem.replace(/^\/+/, "") + '" alt="">' : "";
        const href = "../../../" + String(item.url || "").replace(/^\/+/, "");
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
            wrapper.insertAdjacentHTML("beforeend", '<button class="share-button share-whatsapp" type="button" data-share-whatsapp aria-label="Compartilhar no WhatsApp">WhatsApp</button>');
        }
        if (!wrapper.querySelector("[data-share-discord]")) {
            wrapper.insertAdjacentHTML("beforeend", '<button class="share-button share-discord" type="button" data-share-discord aria-label="Copiar notícia para compartilhar no Discord">Discord</button>');
        }
        if (!wrapper.querySelector("[data-share-article]")) {
            wrapper.insertAdjacentHTML("beforeend", '<button class="share-button" type="button" data-share-article><span aria-hidden="true">↗</span> Compartilhar</button>');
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
        const message = intro + "\\n\\n" + title + " — " + url;

        if (whatsappButton) {
            const whatsappURL = "https://wa.me/?text=" + encodeURIComponent(message);
            window.open(whatsappURL, "_blank", "noopener,noreferrer");
            return;
        }

        if (discordButton) {
            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(message);
                    const original = discordButton.textContent;
                    discordButton.textContent = "Copiado!";
                    window.setTimeout(() => { discordButton.textContent = original; }, 1800);
                } else {
                    window.prompt("Copie o título e o link para compartilhar no Discord:", message);
                }
            } catch (error) {
                console.error("[DashWatch] Falha ao copiar para o Discord:", error);
                window.prompt("Copie o título e o link para compartilhar no Discord:", message);
            }
            return;
        }

        const shareData = { title, text: intro + "\\n\\n" + title, url };
        try {
            if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
                await navigator.share(shareData);
            } else if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(message);
                const original = nativeButton.innerHTML;
                nativeButton.textContent = "Link copiado!";
                window.setTimeout(() => { nativeButton.innerHTML = original; }, 1800);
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
