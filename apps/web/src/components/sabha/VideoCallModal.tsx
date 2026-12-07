import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mic, MicOff, MonitorUp, PhoneOff, Send, Video, VideoOff, X } from "lucide-react";

interface VideoCallModalProps {
  roomId: string;
  title: string;
  displayName: string;
  onClose: () => void;
}

export function VideoCallModal({ roomId, title, displayName, onClose }: VideoCallModalProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [status, setStatus] = useState("Connecting call room…");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatLog, setChatLog] = useState<Array<{ sender: string; text: string }>>([]);

  useEffect(() => {
    let active = true;
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/rtc/${encodeURIComponent(roomId)}`);
    wsRef.current = ws;

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    pcRef.current = pc;

    pc.ontrack = (ev) => {
      if (remoteVideoRef.current && ev.streams[0]) {
        remoteVideoRef.current.srcObject = ev.streams[0];
        setStatus("Connected Live");
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "ice", candidate: ev.candidate }));
      }
    };

    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        stream.getTracks().forEach((t) => pc.addTrack(t, stream));
        setStatus("Ready · Share room link for partner to join");
      })
      .catch(() => {
        setStatus("Audio/Camera permission not granted · Live Chat & Screen Share ready");
      });

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "peer_joined") {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          ws.send(JSON.stringify({ type: "offer", sdp: offer, to: msg.peer_id }));
        } else if (msg.type === "offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ws.send(JSON.stringify({ type: "answer", sdp: answer, to: msg.from }));
        } else if (msg.type === "answer") {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        } else if (msg.type === "ice" && msg.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } else if (msg.type === "chat") {
          setChatLog((prev) => [...prev, { sender: msg.sender || "Partner", text: msg.text }]);
        } else if (msg.type === "peer_left") {
          setStatus("Partner left the room");
        }
      } catch {
        // ignore transient signaling messages
      }
    };

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      pc.close();
      ws.close();
    };
  }, [roomId]);

  const toggleMic = () => {
    const next = !micOn;
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicOn(next);
  };

  const toggleCam = () => {
    const next = !camOn;
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCamOn(next);
  };

  const toggleScreenShare = async () => {
    const pc = pcRef.current;
    if (!pc || !navigator.mediaDevices?.getDisplayMedia) return;
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = screen.getVideoTracks()[0];
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender && screenTrack) {
        await sender.replaceTrack(screenTrack);
        if (localVideoRef.current) localVideoRef.current.srcObject = screen;
        setSharingScreen(true);
        screenTrack.onended = () => {
          const camTrack = streamRef.current?.getVideoTracks()[0];
          if (camTrack && sender) void sender.replaceTrack(camTrack);
          if (localVideoRef.current && streamRef.current) localVideoRef.current.srcObject = streamRef.current;
          setSharingScreen(false);
        };
      }
    } catch {
      // user cancelled screen picker
    }
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || wsRef.current?.readyState !== WebSocket.OPEN) return;
    const text = chatInput.trim();
    wsRef.current.send(JSON.stringify({ type: "chat", sender: displayName, text }));
    setChatLog((prev) => [...prev, { sender: "You", text }]);
    setChatInput("");
  };

  const joinUrl = `${window.location.origin}/#/feed?call=${encodeURIComponent(roomId)}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-3xl border border-gold/60 bg-[var(--bg-panel)] p-5 space-y-4 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <div className="text-xs font-bold text-[var(--brand-gold)]">
              Chanikya Live Video &amp; Screen Share · {status}
            </div>
            <h2 className="font-heading text-base font-bold text-[var(--ink-primary)]">{title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(joinUrl).catch(() => undefined);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] text-xs font-semibold text-[var(--brand-gold)] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Room Link Copied!" : "Copy Invite Link"}
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[1.7fr_1fr]">
          <div className="relative rounded-2xl overflow-hidden bg-black border border-[var(--border-subtle)] h-72 sm:h-80 flex items-center justify-center">
            <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <div className="absolute bottom-3 right-3 w-32 h-24 rounded-xl overflow-hidden border-2 border-[var(--brand-gold)] bg-zinc-900 shadow-lg">
              <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 flex flex-col h-72 sm:h-80">
            <div className="text-xs font-bold text-[var(--ink-primary)] pb-2 border-b border-[var(--border-subtle)]">
              In-Call Notes &amp; Links
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 py-2 text-xs">
              {chatLog.length === 0 ? (
                <p className="text-[11px] text-[var(--ink-muted)]">Share quotes, product links, or specs during the call…</p>
              ) : (
                chatLog.map((c, idx) => (
                  <div key={idx}>
                    <strong className="text-[var(--brand-gold)]">{c.sender}: </strong>
                    <span className="text-[var(--ink-primary)]">{c.text}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={sendChat} className="flex gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type message…"
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
              />
              <button type="submit" className="p-2 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={toggleMic}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
              micOn ? "border-[var(--border-strong)] bg-[var(--bg-canvas)]" : "border-red-500 bg-red-600 text-white"
            }`}
          >
            {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            {micOn ? "Mic On" : "Muted"}
          </button>
          <button
            type="button"
            onClick={toggleCam}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
              camOn ? "border-[var(--border-strong)] bg-[var(--bg-canvas)]" : "border-red-500 bg-red-600 text-white"
            }`}
          >
            {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
            {camOn ? "Camera On" : "Camera Off"}
          </button>
          <button
            type="button"
            onClick={() => void toggleScreenShare()}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
              sharingScreen ? "border-gold bg-gold/20 text-gold" : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            }`}
          >
            <MonitorUp className="w-4 h-4 text-[var(--brand-gold)]" />
            {sharingScreen ? "Sharing Screen" : "Share Screen"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-red-600 text-white text-xs font-bold cursor-pointer hover:bg-red-700"
          >
            <PhoneOff className="w-4 h-4" /> End Call
          </button>
        </div>
      </div>
    </div>
  );
}
