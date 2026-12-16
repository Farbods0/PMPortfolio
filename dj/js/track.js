(() => {
    const trackContainer = document.getElementById('latest-music-tracks');
    if (!trackContainer) return;

    const ENDPOINT = '/.netlify/functions/soundcloud-mixes';
    const FETCH_TIMEOUT_MS = 3500;

    // Static fallback matching Hybrid Crate (1 Latest + 2 Most Played full mixes, excluding non-mix clips)
    const FALLBACK_MIXES = [
        {
            id: '2287209695',
            title: 'Party Mix Volume #33 (Kaskade, Tiesto, John Summit, Danny Avila, Alok)',
            slotType: 'latest',
            tag: 'Latest Drop',
            plays: 44,
            durationMin: 77,
            createdAt: '2026-03-20T02:25:10Z',
        },
        {
            id: '1438807573',
            title: 'Party Mix Volume #24',
            slotType: 'popular',
            tag: 'Most Played',
            plays: 192,
            durationMin: 61,
            createdAt: '2023-02-03T05:16:51Z',
        },
        {
            id: '2054831012',
            title: 'Party Mix Volume #32 (John Summit, Rufus du Sol, Dom Dolla, Cloonee, Danny Avila, Meduza)',
            slotType: 'popular',
            tag: 'Most Played',
            plays: 175,
            durationMin: 59,
            createdAt: '2025-03-15T04:52:55Z',
        },
    ];

    const buildEmbedUrl = (id) =>
        `https://w.soundcloud.com/player/?url=${encodeURIComponent(
            `https://api.soundcloud.com/tracks/${id}`
        )}&color=%23a855f7&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=true`;

    const formatDateLabel = (iso) => {
        if (!iso) return '';
        const dt = new Date(iso);
        if (Number.isNaN(dt.getTime())) return '';
        return dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    };

    const formatRightMeta = (mix) => {
        const parts = [];
        if (mix.slotType === 'latest') {
            const dateLabel = formatDateLabel(mix.createdAt);
            if (dateLabel) parts.push(dateLabel);
        } else if (Number.isFinite(mix.plays) && mix.plays > 0) {
            parts.push(`${mix.plays.toLocaleString('en-US')} plays`);
        }
        if (Number.isFinite(mix.durationMin) && mix.durationMin > 0) {
            parts.push(`${mix.durationMin} min`);
        }
        return parts.join(' \u00b7 ');
    };

    const renderSkeletons = () => {
        const frag = document.createDocumentFragment();
        for (let i = 0; i < 3; i += 1) {
            const card = document.createElement('article');
            card.className = 'dj-mix-card';
            card.setAttribute('aria-hidden', 'true');

            const meta = document.createElement('div');
            meta.className = 'dj-mix-meta';
            const tag = document.createElement('span');
            tag.className = `dj-mix-tag ${i === 0 ? 'is-latest' : 'is-popular'}`;
            tag.textContent = i === 0 ? 'Latest Drop' : 'Most Played';
            meta.appendChild(tag);

            const box = document.createElement('div');
            box.className = 'dj-mix-skeleton';

            card.append(meta, box);
            frag.appendChild(card);
        }
        trackContainer.replaceChildren(frag);
    };

    const renderMixes = (mixes) => {
        const frag = document.createDocumentFragment();

        mixes.slice(0, 3).forEach((mix, idx) => {
            const card = document.createElement('article');
            card.className = 'dj-mix-card';

            const meta = document.createElement('div');
            meta.className = 'dj-mix-meta';

            const tagEl = document.createElement('span');
            tagEl.className = `dj-mix-tag ${mix.slotType === 'latest' ? 'is-latest' : 'is-popular'}`;
            tagEl.textContent = mix.tag || (mix.slotType === 'latest' ? 'Latest Drop' : 'Most Played');

            const statsEl = document.createElement('span');
            statsEl.textContent = formatRightMeta(mix);

            meta.append(tagEl, statsEl);

            const iframe = document.createElement('iframe');
            iframe.src = buildEmbedUrl(mix.id);
            iframe.loading = 'lazy';
            iframe.allow = 'autoplay; encrypted-media';
            iframe.title = mix.title || `DJ FJ SoundCloud Mix ${idx + 1}`;

            card.append(meta, iframe);
            frag.appendChild(card);
        });

        trackContainer.replaceChildren(frag);
    };

    const loadMixes = async () => {
        renderSkeletons();
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
            const res = await fetch(ENDPOINT, { signal: controller.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            if (!Array.isArray(data?.mixes) || data.mixes.length === 0) {
                throw new Error('Empty mixes payload');
            }
            renderMixes(data.mixes);
        } catch {
            renderMixes(FALLBACK_MIXES);
        } finally {
            window.clearTimeout(timer);
        }
    };

    loadMixes();
})();
