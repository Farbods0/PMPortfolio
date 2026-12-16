const SOUNDCLOUD_PROFILE_URL = 'https://soundcloud.com/farbodjahan';
const FALLBACK_USER_ID = '6060033';
const MIN_MIX_DURATION_MS = 20 * 60 * 1000;
const MAX_PAGES = 5;

// Non-mix uploads explicitly excluded from automated selection
const EXCLUDED_TRACK_IDS = new Set(['58318545']);
const EXCLUDED_TITLE_RE = /\bcut\s+version\b.*dash\s+berlin/i;

const FETCH_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (compatible; FarbodJahanPortfolio/1.0)',
    Accept: 'application/json, text/html;q=0.9',
};

async function fetchText(url) {
    const res = await fetch(url, { headers: FETCH_HEADERS });
    if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    return res.text();
}

async function fetchJson(url) {
    const res = await fetch(url, { headers: FETCH_HEADERS });
    if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    return res.json();
}

function extractHydration(html) {
    const match = html.match(/window\.__sc_hydration\s*=\s*(\[[\s\S]*?\]);<\/script>/);
    if (!match) {
        throw new Error('SoundCloud hydration payload not found');
    }
    const items = JSON.parse(match[1]);
    const apiClient = items.find((item) => item?.hydratable === 'apiClient')?.data;
    const user = items.find((item) => item?.hydratable === 'user')?.data;

    if (!apiClient?.id) {
        throw new Error('SoundCloud client ID not found in hydration');
    }

    return {
        clientId: apiClient.id,
        userId: String(user?.id || FALLBACK_USER_ID),
    };
}

async function fetchAllUserTracks(userId, clientId) {
    const tracks = [];
    let nextUrl = `https://api-v2.soundcloud.com/users/${encodeURIComponent(
        userId
    )}/tracks?client_id=${encodeURIComponent(clientId)}&limit=100&linked_partitioning=1`;

    for (let page = 0; page < MAX_PAGES && nextUrl; page += 1) {
        const data = await fetchJson(nextUrl);
        if (Array.isArray(data.collection)) {
            tracks.push(...data.collection);
        }
        if (data.next_href) {
            const sep = data.next_href.includes('?') ? '&' : '?';
            nextUrl = data.next_href.includes('client_id=')
                ? data.next_href
                : `${data.next_href}${sep}client_id=${encodeURIComponent(clientId)}`;
        } else {
            nextUrl = null;
        }
    }

    return tracks;
}

export function isEligibleMix(track) {
    if (!track || !track.id) return false;
    if (track.sharing === 'private') return false;
    const id = String(track.id);
    if (EXCLUDED_TRACK_IDS.has(id)) return false;
    if (EXCLUDED_TITLE_RE.test(track.title || '')) return false;
    if ((Number(track.duration) || 0) < MIN_MIX_DURATION_MS) return false;
    return true;
}

function formatMix(track, slotType) {
    return {
        id: String(track.id),
        title: String(track.title || 'DJ FJ Mix'),
        slotType,
        tag: slotType === 'latest' ? 'Latest Drop' : 'Most Played',
        plays: Number(track.playback_count) || 0,
        durationMin: Math.round((Number(track.duration) || 0) / 60000),
        createdAt: track.created_at || null,
        permalinkUrl: track.permalink_url || SOUNDCLOUD_PROFILE_URL,
    };
}

export function selectHybridMixes(tracks) {
    const eligible = tracks.filter(isEligibleMix);
    if (eligible.length === 0) return [];

    const byNewest = [...eligible].sort(
        (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    const latest = byNewest[0];
    const latestId = String(latest.id);

    const byPlays = [...eligible]
        .filter((track) => String(track.id) !== latestId)
        .sort((a, b) => {
            const playDiff = (Number(b.playback_count) || 0) - (Number(a.playback_count) || 0);
            if (playDiff !== 0) return playDiff;
            return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        });

    return [formatMix(latest, 'latest'), ...byPlays.slice(0, 2).map((t) => formatMix(t, 'popular'))];
}

export default async function handler() {
    try {
        const html = await fetchText(SOUNDCLOUD_PROFILE_URL);
        const { clientId, userId } = extractHydration(html);
        const allTracks = await fetchAllUserTracks(userId, clientId);
        const mixes = selectHybridMixes(allTracks);

        if (mixes.length === 0) {
            throw new Error('No eligible mixes found');
        }

        return new Response(
            JSON.stringify({
                mixes,
                totalEligibleMixes: allTracks.filter(isEligibleMix).length,
                updatedAt: new Date().toISOString(),
            }),
            {
                status: 200,
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Cache-Control': 'public, max-age=300',
                    'Netlify-CDN-Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
                },
            }
        );
    } catch (err) {
        return new Response(
            JSON.stringify({
                error: err instanceof Error ? err.message : 'Unable to load SoundCloud mixes',
            }),
            {
                status: 502,
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Cache-Control': 'no-store',
                },
            }
        );
    }
}
