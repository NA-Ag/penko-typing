import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';

export interface MultiplayerPlayer {
  id: number;
  name: string;
  progress: number; // 0 to 100
  wpm: number;
  score: number;
  isFinished: boolean;
  color: string;
}

export interface MultiplayerSession {
  ydoc: Y.Doc;
  provider: WebrtcProvider;
  roomId: string;
  awareness: any;
}

class MultiplayerService {
  private session: MultiplayerSession | null = null;
  private onPlayersUpdate: ((players: MultiplayerPlayer[]) => void) | null = null;
  private onGameStartSignal: ((seed: number) => void) | null = null;

  public generateRoomId(): string {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  public getSession() {
    return this.session;
  }

  public initSession(
    roomId: string,
    playerName: string,
    onPlayersUpdate: (players: MultiplayerPlayer[]) => void,
    onGameStartSignal?: (seed: number) => void
  ) {
    this.cleanup();
    this.onPlayersUpdate = onPlayersUpdate;
    this.onGameStartSignal = onGameStartSignal || null;

    const ydoc = new Y.Doc();
    const provider = new WebrtcProvider(roomId, ydoc, {
      signaling: [
        'wss://signaling.yjs.dev',
        'wss://y-webrtc-signaling-eu.herokuapp.com',
        'wss://y-webrtc-signaling-us.herokuapp.com',
      ],
      filterBcConns: true,
    });

    const awareness = provider.awareness;
    const colors = ['#06b6d4', '#c084fc', '#f43f5e', '#fbbf24', '#34d399', '#3b82f6'];
    const userColor = colors[Math.floor(Math.random() * colors.length)];

    awareness.setLocalStateField('user', {
      name: playerName.toUpperCase().slice(0, 3) || 'PNK',
      progress: 0,
      wpm: 0,
      score: 0,
      isFinished: false,
      color: userColor,
    });

    // Listen for peer awareness updates
    awareness.on('change', () => {
      const states = Array.from(awareness.getStates().entries());
      const players: MultiplayerPlayer[] = states
        .map(([clientId, state]: [number, any]) => {
          if (state && state.user) {
            return {
              id: clientId,
              name: state.user.name,
              progress: state.user.progress || 0,
              wpm: state.user.wpm || 0,
              score: state.user.score || 0,
              isFinished: state.user.isFinished || false,
              color: state.user.color || '#06b6d4',
            };
          }
          return null;
        })
        .filter((p): p is MultiplayerPlayer => p !== null);

      if (this.onPlayersUpdate) {
        this.onPlayersUpdate(players);
      }
    });

    // Listen for custom start signals
    const ymap = ydoc.getMap('control');
    ymap.observe((event) => {
      const startSeed = ymap.get('startSeed');
      if (startSeed !== undefined && this.onGameStartSignal) {
        this.onGameStartSignal(startSeed as number);
      }
    });

    this.session = {
      ydoc,
      provider,
      roomId,
      awareness,
    };
  }

  public updateLocalProgress(progress: number, wpm: number, score: number, isFinished: boolean) {
    if (!this.session) return;
    const current = this.session.awareness.getLocalState();
    if (current && current.user) {
      this.session.awareness.setLocalStateField('user', {
        ...current.user,
        progress,
        wpm,
        score,
        isFinished,
      });
    }
  }

  public broadcastStartSignal() {
    if (!this.session) return;
    const ymap = this.session.ydoc.getMap('control');
    const randomSeed = Math.floor(Math.random() * 1000000);
    ymap.set('startSeed', randomSeed);
  }

  public cleanup() {
    if (this.session) {
      try {
        this.session.provider.disconnect();
        this.session.provider.destroy();
      } catch (e) {
        console.error('Failed to cleanup WebRTC connection', e);
      }
      this.session = null;
    }
    this.onPlayersUpdate = null;
    this.onGameStartSignal = null;
  }
}

export const multiplayerService = new MultiplayerService();
export default multiplayerService;
