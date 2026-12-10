interface YTPlayer {
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  setVolume: (volume: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | string,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTGlobal> | null = null;

function ensureYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube Player requires browser DOM'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube IFrame API failed to expose window.YT'));
      }
    };

    const existing = document.querySelector('script[data-yt-iframe-api="1"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.dataset.ytIframeApi = '1';
      script.onerror = () => {
        apiPromise = null;
        reject(new Error('Failed to load YouTube IFrame Player API'));
      };
      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

export interface YouTubePlayerCallbacks {
  onPlaying?: () => void;
  onPaused?: () => void;
  onBuffering?: () => void;
  onEnded?: () => void;
  onError?: (code: number) => void;
}

export class YouTubeAudioDeck {
  private player: YTPlayer | null = null;
  private hostEl: HTMLDivElement | null = null;
  private ready = false;
  private pendingVideoId: string | null = null;
  private pendingAutoPlay = false;
  private volume = 72;
  private initPromise: Promise<void> | null = null;

  constructor(private readonly callbacks: YouTubePlayerCallbacks) {}

  private async ensurePlayer(initialVideoId?: string): Promise<void> {
    if (this.player && this.ready) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const YT = await ensureYouTubeIframeApi();
      if (typeof document === 'undefined') return;

      if (!this.hostEl) {
        const container = document.createElement('div');
        container.setAttribute('aria-hidden', 'true');
        container.style.position = 'fixed';
        container.style.width = '1px';
        container.style.height = '1px';
        container.style.left = '-9999px';
        container.style.bottom = '0';
        container.style.opacity = '0.001';
        container.style.pointerEvents = 'none';
        const mount = document.createElement('div');
        container.appendChild(mount);
        document.body.appendChild(container);
        this.hostEl = container;

        await new Promise<void>((resolve) => {
          this.player = new YT.Player(mount, {
            width: 1,
            height: 1,
            videoId: initialVideoId || undefined,
            playerVars: {
              autoplay: 0,
              controls: 0,
              disablekb: 1,
              fs: 0,
              modestbranding: 1,
              playsinline: 1,
              rel: 0,
            },
            events: {
              onReady: () => {
                this.ready = true;
                this.player?.setVolume(this.volume);
                if (this.pendingVideoId) {
                  if (this.pendingAutoPlay) {
                    this.player?.loadVideoById(this.pendingVideoId);
                  } else {
                    this.player?.cueVideoById(this.pendingVideoId);
                  }
                  this.pendingVideoId = null;
                }
                resolve();
              },
              onStateChange: (ev) => {
                if (ev.data === YT.PlayerState.PLAYING) {
                  this.callbacks.onPlaying?.();
                } else if (ev.data === YT.PlayerState.PAUSED) {
                  this.callbacks.onPaused?.();
                } else if (ev.data === YT.PlayerState.BUFFERING) {
                  this.callbacks.onBuffering?.();
                } else if (ev.data === YT.PlayerState.ENDED) {
                  this.callbacks.onEnded?.();
                }
              },
              onError: (ev) => {
                this.callbacks.onError?.(ev.data);
              },
            },
          });
        });
      }
    })();

    return this.initPromise;
  }

  public async loadTrack(videoId: string, autoplay: boolean): Promise<void> {
    this.pendingVideoId = videoId;
    this.pendingAutoPlay = autoplay;
    await this.ensurePlayer(videoId);
    if (this.ready && this.player && this.pendingVideoId === videoId) {
      this.pendingVideoId = null;
      if (autoplay) {
        this.player.loadVideoById(videoId);
      } else {
        this.player.cueVideoById(videoId);
      }
    }
  }

  public play(): void {
    this.pendingAutoPlay = true;
    if (this.ready) {
      this.player?.playVideo();
    }
  }

  public pause(): void {
    this.pendingAutoPlay = false;
    if (this.ready) {
      this.player?.pauseVideo();
    }
  }

  public setVolume(percent: number): void {
    this.volume = Math.min(100, Math.max(0, Math.round(percent)));
    if (this.ready) {
      this.player?.setVolume(this.volume);
    }
  }

  public getProgress(): { currentTime: number; duration: number } {
    if (!this.ready || !this.player) return { currentTime: 0, duration: 0 };
    return {
      currentTime: this.player.getCurrentTime() || 0,
      duration: this.player.getDuration() || 0,
    };
  }

  public dispose(): void {
    try {
      this.player?.destroy();
    } catch {
      // ignore destroy errors on teardown
    }
    this.player = null;
    this.ready = false;
    this.initPromise = null;
    if (this.hostEl && this.hostEl.parentNode) {
      this.hostEl.parentNode.removeChild(this.hostEl);
    }
    this.hostEl = null;
  }
}
