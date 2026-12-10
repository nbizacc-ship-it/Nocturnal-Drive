import { useGameStore } from '../game/stateMachine';
import { fetchUserLikedMusicTracks } from './youtubeApi';
import {
  getInMemoryYouTubeToken,
  initYouTubeAuthListener,
  signInWithGoogleYouTube,
  signOutYouTube,
} from './youtubeAuth';
import { YouTubeAudioDeck } from './youtubePlayer';

/**
 * Coordinates Google OAuth, the user's YouTube Liked playlist queue,
 * and the analog car dashboard stereo deck (no FM bands or radio static).
 */
export class CarRadioController {
  private deck: YouTubeAudioDeck;
  private unsubAuth: (() => void) | null = null;
  private disposed = false;

  constructor() {
    this.deck = new YouTubeAudioDeck({
      onPlaying: () => {
        useGameStore.getState().setRadio({
          playbackState: 'playing',
          error: null,
        });
      },
      onPaused: () => {
        const s = useGameStore.getState().radio;
        if (s.playbackState !== 'loading') {
          useGameStore.getState().setRadio({ playbackState: 'paused' });
        }
      },
      onBuffering: () => {
        useGameStore.getState().setRadio({ playbackState: 'buffering' });
      },
      onEnded: () => {
        void this.nextTrack(true);
      },
      onError: () => {
        // Skip restricted/unembeddable videos cleanly to the next liked track
        const s = useGameStore.getState().radio;
        if (s.tracks.length > 1) {
          void this.nextTrack(s.powerOn);
        } else {
          useGameStore.getState().setRadio({
            playbackState: 'error',
            error: 'Current YouTube track cannot play in embedded stereo.',
          });
        }
      },
    });
  }

  public init(): void {
    const settings = useGameStore.getState().settings;
    this.deck.setVolume(settings.radioVolume);
    useGameStore.getState().setRadio({ powerOn: settings.radioPower });

    this.unsubAuth = initYouTubeAuthListener(
      (user, accessToken) => {
        if (this.disposed) return;
        const current = useGameStore.getState().radio;
        useGameStore.getState().setRadio({
          userName: user.displayName,
          userEmail: user.email,
          authStatus: accessToken ? 'connected' : 'needs-token',
          error: accessToken
            ? null
            : current.tracks.length > 0
              ? null
              : 'Reconnect Google to refresh your Liked Music access.',
        });
        if (accessToken && current.tracks.length === 0) {
          void this.loadLikedPlaylist(accessToken);
        }
      },
      () => {
        if (this.disposed) return;
        useGameStore.getState().setRadio({
          authStatus: 'signed-out',
          userName: null,
          userEmail: null,
          tracks: [],
          currentIndex: 0,
          playbackState: 'idle',
          error: null,
        });
      },
    );
  }

  public async signInAndLoad(): Promise<void> {
    const store = useGameStore.getState();
    store.setRadio({ authStatus: 'signing-in', error: null });
    try {
      const { user, accessToken } = await signInWithGoogleYouTube();
      if (this.disposed) return;
      store.setRadio({
        authStatus: 'connected',
        userName: user.displayName,
        userEmail: user.email,
        error: null,
      });
      await this.loadLikedPlaylist(accessToken);
    } catch (err) {
      if (this.disposed) return;
      const msg =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      useGameStore.getState().setRadio({
        authStatus: 'error',
        error: msg,
      });
    }
  }

  private async loadLikedPlaylist(accessToken: string): Promise<void> {
    const store = useGameStore.getState();
    store.setRadio({ authStatus: 'loading-tracks', error: null });
    try {
      const tracks = await fetchUserLikedMusicTracks(accessToken, 80);
      if (this.disposed) return;
      if (tracks.length === 0) {
        store.setRadio({
          authStatus: 'connected',
          tracks: [],
          currentIndex: 0,
          error: 'No playable tracks found in your YouTube Liked playlist.',
        });
        return;
      }
      store.setRadio({
        authStatus: 'connected',
        tracks,
        currentIndex: 0,
        error: null,
      });
      const autoPlay = useGameStore.getState().radio.powerOn;
      await this.deck.loadTrack(tracks[0].videoId, autoPlay);
    } catch (err) {
      if (this.disposed) return;
      const msg =
        err instanceof Error ? err.message : 'Could not load YouTube Liked playlist.';
      store.setRadio({
        authStatus: 'error',
        error: msg,
      });
    }
  }

  public async refreshPlaylist(): Promise<void> {
    const token = getInMemoryYouTubeToken();
    if (!token) {
      await this.signInAndLoad();
      return;
    }
    await this.loadLikedPlaylist(token);
  }

  public async signOut(): Promise<void> {
    this.deck.pause();
    await signOutYouTube();
    useGameStore.getState().updateSettings({ radioPower: false });
    useGameStore.getState().setRadio({
      authStatus: 'signed-out',
      userName: null,
      userEmail: null,
      tracks: [],
      currentIndex: 0,
      powerOn: false,
      playbackState: 'idle',
      error: null,
    });
  }

  public async togglePower(): Promise<void> {
    const state = useGameStore.getState();
    const nextPower = !state.radio.powerOn;
    state.updateSettings({ radioPower: nextPower });
    state.setRadio({ powerOn: nextPower });

    if (!nextPower) {
      this.deck.pause();
      state.setRadio({ playbackState: 'paused' });
      return;
    }

    const { tracks, currentIndex } = useGameStore.getState().radio;
    if (tracks.length > 0) {
      const track = tracks[currentIndex] ?? tracks[0];
      await this.deck.loadTrack(track.videoId, true);
      this.deck.play();
    }
  }

  public async togglePlayPause(): Promise<void> {
    const radio = useGameStore.getState().radio;
    if (!radio.powerOn) {
      await this.togglePower();
      return;
    }
    if (radio.playbackState === 'playing' || radio.playbackState === 'buffering') {
      this.deck.pause();
      useGameStore.getState().setRadio({ playbackState: 'paused' });
    } else if (radio.tracks.length > 0) {
      const track = radio.tracks[radio.currentIndex] ?? radio.tracks[0];
      await this.deck.loadTrack(track.videoId, true);
      this.deck.play();
    }
  }

  public async nextTrack(forceAutoPlay?: boolean): Promise<void> {
    const radio = useGameStore.getState().radio;
    if (radio.tracks.length === 0) return;

    let nextIdx = (radio.currentIndex + 1) % radio.tracks.length;
    if (radio.shuffle && radio.tracks.length > 1) {
      nextIdx = Math.floor(Math.random() * radio.tracks.length);
      if (nextIdx === radio.currentIndex) {
        nextIdx = (radio.currentIndex + 1) % radio.tracks.length;
      }
    }

    const shouldPlay = forceAutoPlay ?? radio.powerOn;
    useGameStore.getState().updateSettings({ radioPower: shouldPlay });
    useGameStore.getState().setRadio({
      currentIndex: nextIdx,
      powerOn: shouldPlay,
      playbackState: shouldPlay ? 'loading' : 'paused',
    });
    await this.deck.loadTrack(radio.tracks[nextIdx].videoId, shouldPlay);
  }

  public async prevTrack(): Promise<void> {
    const radio = useGameStore.getState().radio;
    if (radio.tracks.length === 0) return;

    const prevIdx =
      (radio.currentIndex + radio.tracks.length - 1) % radio.tracks.length;
    const shouldPlay = radio.powerOn;
    useGameStore.getState().setRadio({
      currentIndex: prevIdx,
      playbackState: shouldPlay ? 'loading' : 'paused',
    });
    await this.deck.loadTrack(radio.tracks[prevIdx].videoId, shouldPlay);
  }

  public toggleShuffle(): void {
    const radio = useGameStore.getState().radio;
    useGameStore.getState().setRadio({ shuffle: !radio.shuffle });
  }

  public setVolume(volumePercent: number): void {
    const clamped = Math.min(100, Math.max(0, Math.round(volumePercent)));
    useGameStore.getState().updateSettings({ radioVolume: clamped });
    this.deck.setVolume(clamped);
  }

  public async startOnDriveEntry(): Promise<void> {
    const radio = useGameStore.getState().radio;
    if (radio.tracks.length === 0) return;
    if (radio.powerOn && radio.playbackState !== 'playing') {
      const track = radio.tracks[radio.currentIndex] ?? radio.tracks[0];
      await this.deck.loadTrack(track.videoId, true);
      this.deck.play();
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubAuth?.();
    this.unsubAuth = null;
    this.deck.dispose();
  }
}

export const radioController = new CarRadioController();
