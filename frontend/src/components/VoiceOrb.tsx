import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic, MicOff, Volume2, Loader2, CheckCircle2, AlertCircle, WifiOff,
  ShieldAlert, X, Send, MessageSquare
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { VoiceTurnResponse, VoiceUIAction } from '../types';
import { Button } from './ui/Button';

type OrbState = 'idle' | 'listening' | 'processing' | 'speaking' | 'success' | 'error' | 'offline' | 'confirming';

interface ChatMessage {
  id: string;
  role: 'user' | 'vani';
  text: string;
}

export const VoiceOrb: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [orbState, setOrbState] = useState<OrbState>(navigator.onLine ? 'idle' : 'offline');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [stagedAction, setStagedAction] = useState<Record<string, any> | null>(null);
  const [metrics, setMetrics] = useState<{ asr_ms: number; tts_ms: number; total_ms: number } | null>(null);
  const [sessionId] = useState(() => `sess_${Date.now()}`);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, drawerOpen]);

  useEffect(() => {
    const onOnline = () => setOrbState((s) => (s === 'offline' ? 'idle' : s));
    const onOffline = () => setOrbState('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Optional "Hey Vani" wake-word listener (Web Speech API)
  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;

    let recognition: any = null;
    let active = true;

    const startWakeListener = () => {
      if (!active) return;
      if (localStorage.getItem('grocery_erp_wake_word') !== 'true') return;
      if (orbState !== 'idle' && orbState !== 'success') return;

      try {
        recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-IN';
        recognition.onresult = (event: any) => {
          const latest = event.results[event.results.length - 1]?.[0]?.transcript?.toLowerCase() || '';
          if (latest.includes('hey vani') || latest.includes('vani')) {
            recognition.stop();
            startRecording();
          }
        };
        recognition.onerror = () => {};
        recognition.onend = () => {
          if (active && localStorage.getItem('grocery_erp_wake_word') === 'true' && orbState === 'idle') {
            setTimeout(() => {
              try { recognition?.start(); } catch {}
            }, 500);
          }
        };
        recognition.start();
      } catch {}
    };

    const onToggle = () => {
      if (recognition) {
        try { recognition.stop(); } catch {}
      }
      startWakeListener();
    };

    startWakeListener();
    window.addEventListener('vani:wake-toggle', onToggle);
    return () => {
      active = false;
      window.removeEventListener('vani:wake-toggle', onToggle);
      if (recognition) {
        try { recognition.stop(); } catch {}
      }
    };
  }, [orbState]);

  const getAudioContext = () => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  const stopPlayback = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {}
      sourceNodeRef.current = null;
    }
  };

  const playBase64Audio = async (b64: string, nextState: OrbState = 'idle') => {
    if (!b64) {
      setOrbState(nextState);
      return;
    }
    stopPlayback();
    setOrbState('speaking');
    try {
      const ctx = getAudioContext();
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      sourceNodeRef.current = source;
      source.onended = () => {
        sourceNodeRef.current = null;
        setOrbState(nextState);
      };
      source.start(0);
    } catch {
      setOrbState(nextState);
    }
  };

  const executeUIActions = (actions?: VoiceUIAction[]) => {
    if (!actions || actions.length === 0) return;
    for (const act of actions) {
      if (act.type === 'NAVIGATE' && act.route) {
        navigate(act.route);
      } else if (act.type === 'CHANGE_LANGUAGE' && act.lang) {
        i18n.changeLanguage(act.lang);
        localStorage.setItem('grocery_erp_lang', act.lang);
        api.updateUserLanguage(act.lang).catch(() => {});
      } else if (act.type === 'OPEN_MODAL' && act.modal) {
        window.dispatchEvent(new CustomEvent('vani:open-modal', { detail: { modal: act.modal } }));
      }
    }
  };

  const appendMessage = (role: 'user' | 'vani', text: string) => {
    if (!text) return;
    setMessages((prev) => [...prev, { id: `${Date.now()}_${Math.random()}`, role, text }]);
  };

  const handleAIResponse = (res: VoiceTurnResponse) => {
    appendMessage('vani', res.reply_text);
    if (res.metrics) setMetrics(res.metrics);
    executeUIActions(res.ui_actions);

    if (res.requires_confirmation && res.staged_action) {
      setStagedAction(res.staged_action);
      playBase64Audio(res.reply_audio_b64, 'confirming');
    } else {
      setStagedAction(null);
      queryClient.invalidateQueries();
      playBase64Audio(res.reply_audio_b64, 'success');
    }
  };

  const clearVad = () => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
  };

  const startRecording = async () => {
    stopPlayback();
    clearVad();
    setErrorMsg('');
    setDrawerOpen(true);

    if (!navigator.onLine) {
      setOrbState('offline');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const mr = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        clearVad();
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        await processAudio(blob);
      };
      mediaRecorderRef.current = mr;
      mr.start(250);
      setOrbState('listening');

      // Lightweight VAD: auto-stop after 1.2s of silence once speech is detected
      try {
        const ctx = getAudioContext();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        let speechDetected = false;
        let silenceMs = 0;

        vadTimerRef.current = window.setInterval(() => {
          if (mediaRecorderRef.current?.state !== 'recording') {
            clearVad();
            return;
          }
          analyser.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          if (rms > 0.025) {
            speechDetected = true;
            silenceMs = 0;
          } else if (speechDetected) {
            silenceMs += 100;
            if (silenceMs >= 1200) {
              stopRecording();
            }
          }
        }, 100);
      } catch {}
    } catch (err: any) {
      setErrorMsg(err?.message || 'Microphone access denied');
      setOrbState('error');
    }
  };

  const stopRecording = () => {
    clearVad();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setOrbState('processing');
    }
  };

  const processAudio = async (blob: Blob) => {
    setOrbState('processing');
    try {
      const res: VoiceTurnResponse = await api.voiceTurn(blob, sessionId, i18n.language);
      appendMessage('user', res.transcript);
      handleAIResponse(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Voice processing failed');
      setOrbState('error');
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = textInput.trim();
    if (!msg || orbState === 'processing') return;
    setTextInput('');
    setErrorMsg('');
    appendMessage('user', msg);
    setOrbState('processing');
    try {
      const res = await api.aiChat(msg, sessionId, i18n.language);
      handleAIResponse(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Chat failed');
      setOrbState('error');
    }
  };

  const handleConfirm = async (answer: 'yes' | 'no') => {
    if (!stagedAction) return;
    setOrbState('processing');
    try {
      const res = await api.voiceConfirm(answer, stagedAction);
      appendMessage('vani', res.reply_text);
      setStagedAction(null);
      queryClient.invalidateQueries();
      playBase64Audio(res.reply_audio_b64, answer === 'yes' ? 'success' : 'idle');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Confirmation failed');
      setOrbState('error');
    }
  };

  const handleOrbClick = () => {
    if (orbState === 'listening') {
      stopRecording();
    } else if (orbState === 'speaking') {
      stopPlayback();
      startRecording();
    } else if (orbState === 'processing') {
      return;
    } else {
      startRecording();
    }
  };

  const orbStyles: Record<OrbState, string> = {
    idle: 'bg-green-700 hover:bg-green-800 text-white border-green-800',
    listening: 'bg-red-600 hover:bg-red-700 text-white border-red-700',
    processing: 'bg-amber-600 text-white border-amber-700',
    speaking: 'bg-emerald-600 text-white border-emerald-700',
    success: 'bg-green-700 text-white border-green-800',
    error: 'bg-red-700 text-white border-red-800',
    offline: 'bg-slate-600 text-white border-slate-700',
    confirming: 'bg-amber-600 text-white border-amber-700',
  };

  const renderIcon = () => {
    switch (orbState) {
      case 'listening':
        return <MicOff className="w-8 h-8" />;
      case 'processing':
        return <Loader2 className="w-8 h-8 animate-spin" />;
      case 'speaking':
        return <Volume2 className="w-8 h-8" />;
      case 'success':
        return <CheckCircle2 className="w-8 h-8" />;
      case 'error':
        return <AlertCircle className="w-8 h-8" />;
      case 'offline':
        return <WifiOff className="w-8 h-8" />;
      case 'confirming':
        return <ShieldAlert className="w-8 h-8" />;
      default:
        return <Mic className="w-8 h-8" />;
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3" aria-live="polite">
      {/* Slide-out ChatGPT-style Transcript Drawer */}
      {drawerOpen && (
        <div className="w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col max-h-[70vh]">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between shrink-0">
            <div>
              <p className="text-sm font-semibold text-slate-900">{t('voice.title')}</p>
              <p className="text-[11px] text-slate-500">Gemini Flash + Sarvam (TA / HI / EN / Tanglish)</p>
            </div>
            <button
              onClick={() => {
                stopPlayback();
                setDrawerOpen(false);
              }}
              aria-label="Close voice assistant"
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Live Status Banner */}
          <div className="px-4 pt-2.5 shrink-0">
            <div className="text-xs font-medium text-green-800 bg-green-50 border border-green-200 rounded-lg px-3 py-1.5">
              {orbState === 'idle' && t('voice.idle')}
              {orbState === 'listening' && t('voice.listening')}
              {orbState === 'processing' && t('voice.processing')}
              {orbState === 'speaking' && t('voice.speaking')}
              {orbState === 'confirming' && t('voice.confirming')}
              {orbState === 'success' && 'Ready'}
              {orbState === 'error' && (errorMsg || 'Error occurred')}
              {orbState === 'offline' && 'Offline — Voice requires internet'}
            </div>
          </div>

          {/* Conversation History */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[160px]">
            {messages.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-6">
                Try: &ldquo;Inniku sales evlo?&rdquo; or &ldquo;Open POS page and switch to Hindi&rdquo;
              </p>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-green-700 text-white'
                      : 'bg-slate-100 text-slate-900 border border-slate-200'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {stagedAction && orbState === 'confirming' && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-amber-900">
                  Confirm Action: {stagedAction.name || stagedAction.action}
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="primary" onClick={() => handleConfirm('yes')} className="flex-1">
                    {t('common.confirm')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleConfirm('no')} className="flex-1">
                    {t('common.cancel')}
                  </Button>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Text Input Bar */}
          <form onSubmit={handleSendText} className="p-3 border-t border-slate-200 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={t('voice.placeholder')}
              className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600 min-h-[38px]"
            />
            <Button type="submit" size="sm" disabled={!textInput.trim() || orbState === 'processing'}>
              <Send className="w-3.5 h-3.5" />
            </Button>
          </form>

          {metrics && (
            <p className="px-4 pb-2 text-[10px] text-slate-400 text-right">
              ASR: {metrics.asr_ms}ms · TTS: {metrics.tts_ms}ms · Total: {metrics.total_ms}ms
            </p>
          )}
        </div>
      )}

      {/* Floating Controls: Chat toggle + 88px Voice Orb */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={() => setDrawerOpen((o) => !o)}
          aria-label="Toggle Vani Chat Drawer"
          className="w-11 h-11 rounded-full bg-white border border-slate-300 shadow-md flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <MessageSquare className="w-5 h-5" />
        </button>

        <div className="relative">
          {orbState === 'listening' && (
            <span className="absolute inset-0 rounded-full bg-red-500 orb-pulse pointer-events-none" />
          )}
          <button
            onClick={handleOrbClick}
            aria-label="Vani Voice Assistant"
            title={t('voice.title')}
            className={`relative w-[88px] h-[88px] rounded-full border-2 shadow-lg flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer ${orbStyles[orbState]}`}
          >
            {renderIcon()}
            <span className="text-[10px] font-semibold uppercase mt-1 tracking-wider">
              {orbState === 'listening' ? 'Stop' : orbState === 'processing' ? 'Wait' : 'Vani'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
