(() => {
    const body = document.body;
    const toggleBtn = document.querySelector('.navbar-toggler');
    const closeBtns = document.querySelectorAll('.closeIcon');
    const collapseMenu = document.querySelector('.navbar-collapse');
    const topBtn = document.querySelector('.top-btn');

    // Legacy #loading guard
    const loadingEl = document.getElementById('loading');
    if (loadingEl) {
        loadingEl.remove();
    }

    // Mobile drawer controls (bypasses Bootstrap's height-collapsing transition so the full-screen drawer opens reliably on iOS/mobile)
    const openMobileMenu = () => {
        if (!collapseMenu) return;
        collapseMenu.classList.remove('collapsing');
        collapseMenu.style.height = '';
        collapseMenu.classList.add('show');
        body.classList.add('mobile-menu-open');
        body.style.overflow = 'hidden';
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
    };

    const closeMobileMenu = () => {
        if (!collapseMenu) return;
        collapseMenu.classList.remove('show', 'collapsing');
        collapseMenu.style.height = '';
        body.classList.remove('mobile-menu-open');
        body.style.overflow = '';
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    };

    // Intercept mobile drawer & dropdown clicks at window capture phase (above document) so Bootstrap's delegated listeners never conflict
    window.addEventListener(
        'click',
        (e) => {
            if (window.innerWidth >= 992) return;

            const clickedToggler = toggleBtn && e.target.closest('.navbar-toggler');
            if (clickedToggler && collapseMenu) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                if (collapseMenu.classList.contains('show')) {
                    closeMobileMenu();
                } else {
                    openMobileMenu();
                }
                return;
            }

            const clickedDrop = collapseMenu && e.target.closest('.navbar-collapse [data-bs-toggle="dropdown"]');
            if (clickedDrop) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                const menu = clickedDrop.nextElementSibling;
                if (!menu) return;
                const willOpen = !menu.classList.contains('show');
                menu.classList.toggle('show', willOpen);
                clickedDrop.classList.toggle('show', willOpen);
                clickedDrop.setAttribute('aria-expanded', String(willOpen));
            }
        },
        true
    );

    closeBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            closeMobileMenu();
        });
    });

    if (collapseMenu) {
        collapseMenu.querySelectorAll('a:not([data-bs-toggle="dropdown"])').forEach((link) => {
            link.addEventListener('click', () => {
                if (window.innerWidth < 992) closeMobileMenu();
            });
        });
    }

    window.addEventListener('resize', () => {
        if (window.innerWidth >= 992 && collapseMenu && collapseMenu.classList.contains('show')) {
            closeMobileMenu();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && collapseMenu && collapseMenu.classList.contains('show')) {
            closeMobileMenu();
        }
    });

    // Scroll-to-top button & sticky header state
    if (topBtn) {
        topBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // Top reading progress bar (GPU scaleX)
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let progressBar = null;
    if (!prefersReducedMotion) {
        progressBar = document.createElement('div');
        progressBar.className = 'fj-scroll-progress';
        progressBar.setAttribute('aria-hidden', 'true');
        document.body.appendChild(progressBar);
    }

    const handleScroll = () => {
        const y = window.scrollY || document.documentElement.scrollTop || 0;
        if (topBtn) {
            const showTop = y > 420;
            topBtn.classList.toggle('is-visible', showTop);
            topBtn.style.opacity = showTop ? '1' : '0';
            topBtn.style.pointerEvents = showTop ? 'auto' : 'none';
        }
        if (progressBar) {
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const ratio = Math.min(1, Math.max(0, y / maxScroll));
            progressBar.style.transform = `scaleX(${ratio})`;
        }
        body.classList.toggle('sticky-header', y > 24);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    // Animated stat count-up ([data-countup])
    const countupEls = document.querySelectorAll('[data-countup]');
    if (countupEls.length > 0 && !prefersReducedMotion && 'IntersectionObserver' in window) {
        const animateCounter = (el) => {
            const target = parseFloat(el.dataset.countup);
            if (!Number.isFinite(target)) return;
            const prefix = el.dataset.prefix || '';
            const suffix = el.dataset.suffix || '';
            const duration = 850;
            const start = performance.now();

            const tick = (now) => {
                const t = Math.min(1, (now - start) / duration);
                const eased = 1 - Math.pow(1 - t, 3);
                const current = Math.round(target * eased);
                el.textContent = `${prefix}${current}${suffix}`;
                if (t < 1) {
                    requestAnimationFrame(tick);
                } else {
                    el.textContent = `${prefix}${target}${suffix}`;
                }
            };
            requestAnimationFrame(tick);
        };

        const countObserver = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        animateCounter(entry.target);
                        obs.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.25 }
        );
        countupEls.forEach((el) => countObserver.observe(el));
    }

    // Lightweight GPU scroll-reveal ([data-reveal])
    const revealEls = document.querySelectorAll('[data-reveal]');
    if (revealEls.length > 0) {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReduced || !('IntersectionObserver' in window)) {
            revealEls.forEach((el) => el.classList.add('is-revealed'));
        } else {
            const revealObserver = new IntersectionObserver(
                (entries, obs) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            const delay = entry.target.dataset.revealDelay;
                            if (delay) {
                                entry.target.style.setProperty('--reveal-delay', `${delay}ms`);
                            }
                            entry.target.classList.add('is-revealed');
                            obs.unobserve(entry.target);
                        }
                    });
                },
                { rootMargin: '0px 0px -32px 0px', threshold: 0.01 }
            );
            revealEls.forEach((el) => revealObserver.observe(el));
        }
    }

    // Smart background video controller (desktop-only, reduced-motion-aware, pauses offscreen)
    const smartVideos = document.querySelectorAll('video[data-smart-video]');
    if (smartVideos.length > 0) {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        const saveData = Boolean(conn && (conn.saveData || /^(slow-2g|2g|3g)$/.test(conn.effectiveType || '')));

        if (!prefersReduced && !saveData && window.innerWidth >= 768) {
            smartVideos.forEach((video) => {
                if (video.dataset.src && !video.getAttribute('src')) {
                    video.src = video.dataset.src;
                    video.load();
                }
                video.play().catch(() => {});

                if ('IntersectionObserver' in window) {
                    const vidObserver = new IntersectionObserver(
                        (entries) => {
                            entries.forEach((entry) => {
                                if (entry.isIntersecting) {
                                    video.play().catch(() => {});
                                } else {
                                    video.pause();
                                }
                            });
                        },
                        { threshold: 0.05 }
                    );
                    vidObserver.observe(video);
                }
            });
        }
    }

    // Shared copy-to-clipboard helper for [data-copy-text] buttons
    const trackEvent = (eventName, params = {}) => {
        if (typeof window.gtag === 'function') {
            window.gtag('event', eventName, params);
        }
    };

    document.querySelectorAll('[data-copy-text]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const text = btn.dataset.copyText;
            if (!text) return;
            try {
                await navigator.clipboard.writeText(text);
            } catch {
                const tmp = document.createElement('input');
                tmp.value = text;
                document.body.appendChild(tmp);
                tmp.select();
                document.execCommand('copy');
                document.body.removeChild(tmp);
            }
            trackEvent('copy_contact_info', {
                copy_target: text.includes('@') ? 'email' : 'other',
                source_page: window.location.pathname
            });
            const labelEl = btn.querySelector('[data-copy-label]');
            const prev = labelEl ? labelEl.textContent : '';
            btn.classList.add('is-copied');
            if (labelEl && btn.dataset.copiedText) {
                labelEl.textContent = btn.dataset.copiedText;
            } else if (labelEl) {
                labelEl.textContent = 'Copied!';
            }
            setTimeout(() => {
                btn.classList.remove('is-copied');
                if (labelEl) labelEl.textContent = prev;
            }, 2000);
        });
    });

    // GA4 custom event tracking across portfolio sections
    const classifyPlatform = (href) => {
        if (href.startsWith('mailto:')) return 'email';
        if (href.startsWith('tel:')) return 'phone';
        try {
            const host = new URL(href, window.location.origin).hostname.replace(/^www\./, '').toLowerCase();
            if (host.includes('linkedin.com')) return 'linkedin';
            if (host.includes('instagram.com')) return 'instagram';
            if (host.includes('tiktok.com')) return 'tiktok';
            if (host.includes('twitch.tv')) return 'twitch';
            if (host.includes('soundcloud.com')) return 'soundcloud';
            if (host.includes('mixcloud.com')) return 'mixcloud';
            if (host.includes('spotify.com')) return 'spotify';
            if (host.includes('youtube.com') || host.includes('youtu.be')) return 'youtube';
            if (host.includes('github.com')) return 'github';
            if (host.includes('visa.com')) return 'visa';
            return host;
        } catch {
            return 'external';
        }
    };

    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[href]');
        if (link) {
            const rawHref = link.getAttribute('href') || '';
            const label = (link.getAttribute('aria-label') || link.textContent || '').trim().slice(0, 80);

            if (/\.pdf(\?|$)/i.test(rawHref) || link.hasAttribute('download')) {
                const fileName = decodeURIComponent(rawHref.split('/').pop().split('?')[0] || 'resume.pdf');
                trackEvent('resume_download', {
                    file_name: fileName,
                    cta_label: label || 'Download Resume',
                    source_page: window.location.pathname
                });
            } else if (rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
                trackEvent('outbound_click', {
                    link_platform: classifyPlatform(rawHref),
                    link_domain: rawHref.startsWith('mailto:') ? 'mailto' : 'tel',
                    cta_label: label
                });
            } else if (/^https?:\/\//i.test(rawHref)) {
                try {
                    const url = new URL(rawHref);
                    if (url.hostname !== window.location.hostname) {
                        trackEvent('outbound_click', {
                            link_platform: classifyPlatform(rawHref),
                            link_domain: url.hostname.replace(/^www\./, ''),
                            cta_label: label
                        });
                    }
                } catch {
                    // Ignore malformed URLs
                }
            }

            const worldCard = link.closest('.world-card');
            if (worldCard) {
                const titleEl = worldCard.querySelector('h3');
                trackEvent('world_card_click', {
                    section_name: (titleEl ? titleEl.textContent : label).trim()
                });
            }

            const bentoTile = link.closest('[data-bento-category]');
            if (bentoTile) {
                trackEvent('recipe_category_click', {
                    recipe_category: bentoTile.dataset.bentoCategory || label
                });
            }
        }

        const stageBtn = e.target.closest('[data-stage-btn]');
        if (stageBtn) {
            trackEvent('dj_tab_select', {
                dj_tab: stageBtn.dataset.stageBtn || ''
            });
        }

        const topicPill = e.target.closest('.topic-pill[data-topic]');
        if (topicPill) {
            trackEvent('contact_topic_select', {
                contact_topic: topicPill.dataset.topic || ''
            });
        }
    });

    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', () => {
            const topicInput = document.getElementById('contact-topic');
            trackEvent('contact_submit', {
                contact_topic: topicInput ? topicInput.value : 'Unknown'
            });
        });
    }

    // Track individual recipe page views cleanly
    const recipeMatch = window.location.pathname.match(/^\/cooking\/recipes\/([^/]+)\/?$/);
    if (recipeMatch && recipeMatch[1]) {
        trackEvent('recipe_view', {
            recipe_name: recipeMatch[1]
        });
    }

    // Track scroll depth milestones (25%, 50%, 75%, 90%)
    const scrollMilestones = [25, 50, 75, 90];
    const firedMilestones = new Set();
    const checkScrollMilestones = () => {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        if (docHeight <= 0) return;
        const pct = Math.round(((window.scrollY || 0) / docHeight) * 100);
        for (const m of scrollMilestones) {
            if (pct >= m && !firedMilestones.has(m)) {
                firedMilestones.add(m);
                trackEvent('scroll_depth', {
                    scroll_percent: m,
                    source_page: window.location.pathname
                });
            }
        }
    };
    window.addEventListener('scroll', checkScrollMilestones, { passive: true });
})();
