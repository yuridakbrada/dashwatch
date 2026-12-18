/* Compatibilidade com notícias antigas que ainda referenciam scripts.js. */
if (decodeURIComponent(window.location.pathname).startsWith("/notícias/")) {
    const normalizer = document.createElement("script");
    normalizer.src = "/news.js";
    document.head.appendChild(normalizer);
}
