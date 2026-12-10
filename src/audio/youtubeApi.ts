export interface YouTubeRadioTrack {
  videoId: string;
  title: string;
  artist: string;
  durationSec: number;
  durationLabel: string;
  thumbnailUrl: string | null;
}

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';

export function sanitizeTrackText(input: string, maxLen = 72): string {
  // Strip control characters and normalize whitespace for safe React text rendering
  const cleaned = input.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Unknown Track';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1)}…` : cleaned;
}

export function formatArtistName(channelTitle: string): string {
  const withoutTopic = channelTitle.replace(/\s*-\s*Topic$/i, '').trim();
  return sanitizeTrackText(withoutTopic || 'YouTube Music', 44);
}

export function parseIso8601DurationSeconds(iso: string): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso.trim());
  if (!match) return 0;
  const hours = Number(match[1] ?? 0);
  const mins = Number(match[2] ?? 0);
  const secs = Number(match[3] ?? 0);
  return hours * 3600 + mins * 60 + secs;
}

export function formatDurationClock(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '--:--';
  const clamped = Math.floor(totalSeconds);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function validateHttpsThumbnail(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    if (
      parsed.hostname.endsWith('.ggpht.com') ||
      parsed.hostname.endsWith('.ytimg.com')
    ) {
      return parsed.toString();
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

interface ChannelsListResponse {
  items?: Array<{
    contentDetails?: {
      relatedPlaylists?: {
        likes?: string;
      };
    };
  }>;
}

interface PlaylistItemsResponse {
  nextPageToken?: string;
  items?: Array<{
    snippet?: {
      title?: string;
      videoOwnerChannelTitle?: string;
      channelTitle?: string;
      thumbnails?: {
        medium?: { url?: string };
        default?: { url?: string };
      };
      resourceId?: {
        videoId?: string;
      };
    };
    contentDetails?: {
      videoId?: string;
    };
  }>;
}

interface VideosListResponse {
  items?: Array<{
    id?: string;
    contentDetails?: {
      duration?: string;
    };
  }>;
}

async function fetchYouTubeJson<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Session expired. Please sign in with Google again.');
    }
    if (res.status === 403) {
      throw new Error('YouTube permission denied or API quota exceeded.');
    }
    throw new Error(`YouTube API error (${res.status})`);
  }
  return (await res.json()) as T;
}

/**
 * Fetches tracks strictly from the authenticated user's YouTube Liked playlist (`LL`),
 * resolving track title, artist, and duration without exposing any API key UI.
 */
export async function fetchUserLikedMusicTracks(
  accessToken: string,
  maxTracks = 80,
): Promise<YouTubeRadioTrack[]> {
  const channelData = await fetchYouTubeJson<ChannelsListResponse>(
    `${YOUTUBE_API_BASE}/channels?part=contentDetails&mine=true`,
    accessToken,
  );
  const likesPlaylistId =
    channelData.items?.[0]?.contentDetails?.relatedPlaylists?.likes || 'LL';

  const tracks: YouTubeRadioTrack[] = [];
  const seenIds = new Set<string>();
  let pageToken: string | undefined;

  while (tracks.length < maxTracks) {
    const params = new URLSearchParams({
      part: 'snippet,contentDetails',
      playlistId: likesPlaylistId,
      maxResults: String(Math.min(50, maxTracks - tracks.length)),
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const page = await fetchYouTubeJson<PlaylistItemsResponse>(
      `${YOUTUBE_API_BASE}/playlistItems?${params.toString()}`,
      accessToken,
    );

    for (const item of page.items ?? []) {
      const videoId =
        item.contentDetails?.videoId || item.snippet?.resourceId?.videoId || '';
      const rawTitle = item.snippet?.title ?? '';
      if (
        !videoId ||
        seenIds.has(videoId) ||
        rawTitle === 'Deleted video' ||
        rawTitle === 'Private video'
      ) {
        continue;
      }
      seenIds.add(videoId);

      const rawArtist =
        item.snippet?.videoOwnerChannelTitle ||
        item.snippet?.channelTitle ||
        'YouTube Music';

      tracks.push({
        videoId,
        title: sanitizeTrackText(rawTitle, 72),
        artist: formatArtistName(rawArtist),
        durationSec: 0,
        durationLabel: '--:--',
        thumbnailUrl: validateHttpsThumbnail(
          item.snippet?.thumbnails?.medium?.url ??
            item.snippet?.thumbnails?.default?.url,
        ),
      });

      if (tracks.length >= maxTracks) break;
    }

    if (!page.nextPageToken || (page.items?.length ?? 0) === 0) {
      break;
    }
    pageToken = page.nextPageToken;
  }

  // Enrich track durations in batches of 50
  for (let i = 0; i < tracks.length; i += 50) {
    const batch = tracks.slice(i, i + 50);
    const ids = batch.map((t) => t.videoId).join(',');
    if (!ids) continue;
    try {
      const details = await fetchYouTubeJson<VideosListResponse>(
        `${YOUTUBE_API_BASE}/videos?part=contentDetails&id=${encodeURIComponent(ids)}`,
        accessToken,
      );
      const durationMap = new Map<string, number>();
      for (const v of details.items ?? []) {
        if (v.id && v.contentDetails?.duration) {
          durationMap.set(v.id, parseIso8601DurationSeconds(v.contentDetails.duration));
        }
      }
      for (const track of batch) {
        const sec = durationMap.get(track.videoId) ?? 0;
        track.durationSec = sec;
        track.durationLabel = formatDurationClock(sec);
      }
    } catch {
      // Non-fatal: track playback still works without pre-fetched duration labels
    }
  }

  return tracks;
}
