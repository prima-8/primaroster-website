import './style.css';

document.addEventListener('DOMContentLoaded', async () => {
  const menuToggle = document.getElementById('mobile-menu');
  const navLinks = document.querySelector('.nav-links');

  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      menuToggle.classList.toggle('is-active');
      navLinks.classList.toggle('active');
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        menuToggle.classList.remove('is-active');
        navLinks.classList.remove('active');
      });
    });
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        currentObserver.unobserve(entry.target);
      }
    });
  });
  const observeAnimations = (root = document) => {
    root.querySelectorAll('.fade-in, .slide-in-left, .slide-in-right')
      .forEach((element) => observer.observe(element));
  };

  // Observe the server-rendered blog immediately; don't wait for article JSON imports.
  observeAnimations();

  const blogListContainer = document.getElementById('blog-list');
  const articleContainer = document.getElementById('article-container');
  const modules = import.meta.glob('./src/content/blog/*.json');

  // Production blog cards are pre-rendered at build time. Keep this parallel
  // loader only for the Vite dev page, where the static generator hasn't run.
  if (blogListContainer && blogListContainer.children.length === 0) {
    const blogArticles = await Promise.all(
      Object.entries(modules).map(async ([path, load]) => {
        const mod = await load();
        const id = path.split('/').pop().replace('.json', '');
        return { id, ...mod.default };
      }),
    );
    blogArticles.sort((a, b) => new Date(b.date) - new Date(a.date));

    blogListContainer.innerHTML = blogArticles.map((article, index) => {
      const loading = index === 0 ? 'eager' : 'lazy';
      const priority = index === 0 ? 'high' : 'auto';
      return `
        <div class="product-card fade-in" style="transition-delay:${index * 0.05}s">
          <a href="/artikel/${encodeURIComponent(article.id)}/">
            <div class="product-img-wrapper">
              <img src="${article.image}" alt="${article.title}" loading="${loading}" decoding="async" fetchpriority="${priority}" width="1024" height="576">
            </div>
            <div class="product-info">
              <span class="category">${article.date}</span>
              <h2 style="font-size:1.2rem">${article.title}</h2>
              <p>${article.excerpt}</p>
              <span class="btn btn-outline btn-sm" style="margin-top:10px">Baca Selengkapnya</span>
            </div>
          </a>
        </div>
      `;
    }).join('');
    observeAnimations(blogListContainer);
  }

  // Legacy query-page fallback only imports the requested post, never all posts.
  if (articleContainer) {
    const articleId = new URLSearchParams(window.location.search).get('id');
    if (!articleId) {
      window.location.replace('/blog');
      return;
    }

    const decodedId = decodeURIComponent(articleId);
    const modulePath = Object.keys(modules).find((path) =>
      path.endsWith(`/${decodedId}.json`),
    );
    const mod = modulePath ? await modules[modulePath]() : null;
    const article = mod ? { id: decodedId, ...mod.default } : null;

    if (!article) {
      articleContainer.innerHTML = '<div class="article-header"><h1>Artikel tidak ditemukan.</h1><a href="/blog" class="btn btn-primary mt-2">Kembali ke Blog</a></div>';
      observeAnimations(articleContainer);
      return;
    }

    const canonicalUrl = `${window.location.origin}/artikel/${encodeURIComponent(article.id)}/`;
    const setMeta = (attribute, key, content) => {
      let tag = document.head.querySelector(`meta[${attribute}="${key}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attribute, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    document.title = `${article.title} | Prima Roster`;
    setMeta('name', 'description', article.excerpt);
    setMeta('property', 'og:type', 'article');
    setMeta('property', 'og:site_name', 'Prima Roster');
    setMeta('property', 'og:title', `${article.title} | Prima Roster`);
    setMeta('property', 'og:description', article.excerpt);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:image', new URL(article.image, window.location.origin).href);
    setMeta('name', 'twitter:card', 'summary_large_image');

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    articleContainer.innerHTML = `
      <div class="article-header">
        <div class="article-meta">Diterbitkan pada: <time datetime="${article.date}">${article.date}</time></div>
        <h1>${article.title}</h1>
      </div>
      <div class="article-featured-image">
        <img src="${article.image}" alt="${article.title}" decoding="async" width="1024" height="576">
      </div>
      <div class="article-content">
        ${article.content}
        <div class="text-center mt-4">
          <a href="/blog" class="btn btn-outline">← Kembali ke Blog</a>
        </div>
      </div>
    `;
    observeAnimations(articleContainer);
  }
});
