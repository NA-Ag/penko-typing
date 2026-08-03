import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { multiplayerService, MultiplayerPlayer } from '../services/multiplayerService';
import { InterfaceLanguage } from '../types';

interface MultiplayerDialogProps {
  uiLanguage: InterfaceLanguage;
  playerName: string;
  onClose: () => void;
  onJoinSession: (roomId: string, initialPlayers: MultiplayerPlayer[]) => void;
}

const LOCALIZED_MP: Record<InterfaceLanguage, Record<string, string>> = {
  [InterfaceLanguage.ENGLISH]: {
    title: "MULTIPLAYER DUEL",
    host: "HOST MATCH",
    join: "JOIN MATCH",
    roomId: "ROOM ID",
    enterRoomId: "ENTER 6-DIGIT CODE",
    playerName: "PLAYER INITIALS",
    status: "STATUS",
    connected: "CONNECTED PLAYERS",
    scan: "SCAN QR CODE",
    start: "START DUEL",
    close: "CLOSE",
    waiting: "WAITING FOR HOST TO START..."
  },
  [InterfaceLanguage.SPANISH]: {
    title: "DUELO MULTIJUGADOR",
    host: "CREAR PARTIDA",
    join: "UNIRSE A PARTIDA",
    roomId: "ID DE SALA",
    enterRoomId: "CÓDIGO DE 6 DÍGITOS",
    playerName: "INICIALES DEL JUGADOR",
    status: "ESTADO",
    connected: "JUGADORES CONECTADOS",
    scan: "ESCANEAR CÓDIGO QR",
    start: "INICIAR DUELO",
    close: "CERRAR",
    waiting: "ESPERANDO AL ANFITRIÓN..."
  }
};

export const MultiplayerDialog: React.FC<MultiplayerDialogProps> = ({
  uiLanguage,
  playerName,
  onClose,
  onJoinSession
}) => {
  const t = LOCALIZED_MP[uiLanguage] || LOCALIZED_MP[InterfaceLanguage.ENGLISH];

  const [activeTab, setActiveTab] = useState<'host' | 'join'>('host');
  const [roomId, setRoomId] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [players, setPlayers] = useState<MultiplayerPlayer[]>([]);
  const [scanActive, setScanActive] = useState(false);
  const [localName, setLocalName] = useState(playerName || 'PNK');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Auto-generate Host Room ID
  useEffect(() => {
    if (activeTab === 'host') {
      const generated = multiplayerService.generateRoomId();
      setRoomId(generated);
      
      // Generate QR Code
      const joinLink = `${window.location.origin}?room=${generated}`;
      QRCode.toDataURL(joinLink, { margin: 2, scale: 5 })
        .then(url => setQrUrl(url))
        .catch(err => console.error(err));

      // Init session as host
      multiplayerService.initSession(
        generated,
        localName,
        (updatedPlayers) => setPlayers(updatedPlayers),
        (seed) => {
          // Trigger battle session starting
          onJoinSession(generated, multiplayerService.getSession()?.awareness.getLocalState());
        }
      );
    } else {
      setRoomId('');
      setPlayers([]);
      multiplayerService.cleanup();
    }
  }, [activeTab, localName]);

  // Join Room logic
  const handleJoinSubmit = () => {
    if (roomId.trim().length === 6) {
      const targetRoom = roomId.toUpperCase().trim();
      multiplayerService.initSession(
        targetRoom,
        localName,
        (updatedPlayers) => setPlayers(updatedPlayers),
        () => {
          onJoinSession(targetRoom, []);
        }
      );
    }
  };

  // Trigger Match for everyone
  const handleStartDuel = () => {
    multiplayerService.broadcastStartSignal();
  };

  // QR Code camera scanning
  const startCamera = async () => {
    setScanActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.play();
        animationFrameRef.current = requestAnimationFrame(scanFrame);
      }
    } catch (err) {
      console.error('Camera access failed', err);
      setScanActive(false);
    }
  };

  const stopCamera = () => {
    setScanActive(false);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
  };

  const scanFrame = () => {
    if (videoRef.current && canvasRef.current && scanActive) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');

      if (ctx && video.readyState === video.HAVE_CURRENT_DATA) {
        canvas.height = video.videoHeight;
        canvas.width = video.videoWidth;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code) {
          // Detected URL: e.g. http://localhost:3000/?room=ABCDEF
          const urlParams = new URLSearchParams(code.data.substring(code.data.indexOf('?')));
          const roomParam = urlParams.get('room');
          if (roomParam && roomParam.length === 6) {
            setRoomId(roomParam.toUpperCase());
            stopCamera();
            // Connect to scanned room ID
            multiplayerService.initSession(
              roomParam.toUpperCase(),
              localName,
              (updatedPlayers) => setPlayers(updatedPlayers),
              () => {
                onJoinSession(roomParam.toUpperCase(), []);
              }
            );
            return;
          }
        }
      }
      animationFrameRef.current = requestAnimationFrame(scanFrame);
    }
  };

  // Cleanup on close
  const handleClose = () => {
    stopCamera();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="glass-panel w-full max-w-xl p-6 rounded-2xl border border-cyan-500/20 shadow-[0_0_50px_rgba(34,211,238,0.25)] flex flex-col max-h-[90vh] overflow-y-auto">
        
        {/* Title */}
        <h2 className="text-center font-retro text-2xl text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 to-cyan-500 glow-text mb-6">
          {t.title}
        </h2>

        {/* Local Name Input */}
        <div className="mb-4">
          <label className="block text-cyan-400 font-retro text-[9px] uppercase tracking-wider mb-2">{t.playerName}</label>
          <input
            type="text"
            maxLength={3}
            value={localName}
            onChange={(e) => setLocalName(e.target.value.toUpperCase().trim())}
            className="w-full bg-slate-900 border border-cyan-500/20 rounded-xl px-4 py-2.5 text-center text-xl font-retro text-amber-400 focus:outline-none focus:border-cyan-500 uppercase"
            placeholder="PNK"
          />
        </div>

        {/* Host/Join Selector Tabs */}
        <div className="grid grid-cols-2 gap-2 mb-6">
          <button
            onClick={() => setActiveTab('host')}
            className={`py-3 font-retro text-xs rounded-xl border transition ${
              activeTab === 'host'
                ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                : 'bg-slate-900 border-slate-800 text-cyan-400 hover:text-white'
            }`}
          >
            {t.host}
          </button>
          <button
            onClick={() => setActiveTab('join')}
            className={`py-3 font-retro text-xs rounded-xl border transition ${
              activeTab === 'join'
                ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                : 'bg-slate-900 border-slate-800 text-cyan-400 hover:text-white'
            }`}
          >
            {t.join}
          </button>
        </div>

        {/* HOST PANEL */}
        {activeTab === 'host' && (
          <div className="flex flex-col items-center space-y-4">
            <div className="bg-slate-950/60 p-4 border border-cyan-500/10 rounded-xl text-center w-full">
              <span className="text-[10px] font-retro text-slate-500 block mb-1">{t.roomId}</span>
              <span className="text-4xl font-retro text-cyan-400 font-bold tracking-widest">{roomId}</span>
            </div>

            {qrUrl && (
              <div className="p-3 bg-white rounded-xl border-4 border-cyan-500 shadow-lg">
                <img src={qrUrl} alt="Room QR Link" className="w-40 h-40" />
              </div>
            )}
          </div>
        )}

        {/* JOIN PANEL */}
        {activeTab === 'join' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase().trim())}
                className="flex-1 bg-slate-900 border border-cyan-500/20 rounded-xl px-4 py-3 text-center text-2xl font-retro text-cyan-300 focus:outline-none focus:border-cyan-500 uppercase tracking-widest"
                placeholder={t.enterRoomId}
              />
              <button
                onClick={handleJoinSubmit}
                className="px-6 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-retro text-xs rounded-xl border border-cyan-400 transition"
              >
                JOIN
              </button>
            </div>

            {/* QR Scanner Trigger */}
            <div className="flex flex-col items-center">
              {!scanActive ? (
                <button
                  onClick={startCamera}
                  className="w-full py-3 bg-slate-900 border border-slate-800 hover:border-cyan-500/50 text-cyan-400 font-retro text-xs rounded-xl transition"
                >
                  📷 {t.scan}
                </button>
              ) : (
                <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border border-cyan-500/30">
                  <video ref={videoRef} className="w-full h-full object-cover" />
                  <canvas ref={canvasRef} className="hidden" />
                  <button
                    onClick={stopCamera}
                    className="absolute top-2 right-2 bg-red-600/80 text-white px-3 py-1 rounded text-xs"
                  >
                    CANCEL
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CONNECTED PEERS LIST */}
        {players.length > 0 && (
          <div className="mt-6 border-t border-cyan-500/10 pt-6">
            <h4 className="font-retro text-[10px] text-slate-500 uppercase tracking-wider mb-3">
              {t.connected} ({players.length})
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {players.map(p => (
                <div key={p.id} className="flex items-center gap-2 p-2 bg-slate-950/40 border border-slate-900 rounded-lg">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                  <span className="font-retro text-xs text-slate-200">{p.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CONTROL ACTIONS */}
        <div className="mt-6 flex gap-4 pt-4 border-t border-cyan-500/10">
          <button
            onClick={handleClose}
            className="flex-1 py-3.5 bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/20 font-retro text-xs rounded-xl transition"
          >
            {t.close}
          </button>
          
          {activeTab === 'host' && (
            <button
              onClick={handleStartDuel}
              disabled={players.length < 2}
              className={`flex-1 py-3.5 text-slate-950 font-retro text-xs rounded-xl transition ${
                players.length >= 2
                  ? 'bg-amber-500 hover:bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.4)] border border-amber-400'
                  : 'bg-slate-800 text-slate-600 border-transparent cursor-not-allowed'
              }`}
            >
              {t.start}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
export default MultiplayerDialog;
