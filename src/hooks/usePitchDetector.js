import { useEffect, useRef, useState } from 'react';
import useGameStore from '../store/gameStore';

const IS_SAFARI =
  typeof navigator !== 'undefined' &&
  /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);

export function usePitchDetector(onPitchDetected, noiseThreshold = 0.005) {
  const [status, setStatus] = useState('idle');
  const gameState = useGameStore(s => s.gameState);

  const callbackRef = useRef(onPitchDetected);
  const audioContextRef = useRef(null);
  const streamRef = useRef(null);
  const analyserRef = useRef(null);
  const isRunning = useRef(false);
  const isStartingRef = useRef(false);
  const activeRef = useRef(true);
  const rafRef = useRef(null);
  const thresholdRef = useRef(noiseThreshold);

  useEffect(() => {
    callbackRef.current = onPitchDetected;
  }, [onPitchDetected]);

  useEffect(() => {
    thresholdRef.current = noiseThreshold;
  }, [noiseThreshold]);

  useEffect(() => {
    activeRef.current = true;
    const { setMicStatus, setMicStarter } = useGameStore.getState().actions;

    const updateStatus = (nextStatus, errorMsg = null) => {
      if (!activeRef.current) return;
      setStatus(nextStatus);
      setMicStatus(nextStatus, errorMsg);
    };

    const releaseStream = () => {
      isRunning.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach(track => {
          // Avoid re-entering the "ended" handler when we stop it ourselves.
          track.onended = null;
          try { track.stop(); } catch (e) {}
        });
      }
      streamRef.current = null;
      analyserRef.current = null;

      const ctx = audioContextRef.current;
      audioContextRef.current = null;
      if (ctx) ctx.close().catch(() => {});
    };

    const handleTrackEnded = () => {
      if (!activeRef.current) return;
      releaseStream();
      updateStatus(
        'error',
        'Microphone disconnected. In Safari check macOS Privacy & Security → Microphone, then tap Retry.'
      );
    };

    function loop() {
      if (!isRunning.current || !analyserRef.current || !audioContextRef.current) return;

      const track = streamRef.current?.getAudioTracks?.()[0];
      if (!track || track.readyState === 'ended') {
        releaseStream();
        updateStatus(
          'error',
          'Microphone disconnected. In Safari check macOS Privacy & Security → Microphone, then tap Retry.'
        );
        return;
      }

      const analyser = analyserRef.current;
      const bufferLength = analyser.frequencyBinCount;
      let dataArray;
      if (typeof analyser.getFloatFrequencyData === 'function') {
        dataArray = new Float32Array(bufferLength);
        analyser.getFloatFrequencyData(dataArray);
      } else {
        // Older Safari fallback.
        const byteData = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(byteData);
        dataArray = new Float32Array(bufferLength);
        for (let i = 0; i < bufferLength; i++) {
          dataArray[i] = byteData[i] > 0 ? 20 * Math.log10(byteData[i] / 255) : -100;
        }
      }

      const sampleRate = audioContextRef.current.sampleRate;
      const fftSize = analyser.fftSize;

      // Scan for peaks in the frequency range of the Kalimba (100Hz to 2000Hz)
      const minBin = Math.floor(100 * fftSize / sampleRate);
      const maxBin = Math.min(bufferLength - 1, Math.ceil(2000 * fftSize / sampleRate));

      const peaks = [];
      const thresholdDB = useGameStore.getState().decibelThreshold || -46;

      for (let i = minBin; i <= maxBin; i++) {
        const val = dataArray[i];
        if (val > thresholdDB && val > dataArray[i - 1] && val > dataArray[i + 1]) {
          const alpha = dataArray[i - 1];
          const beta = dataArray[i];
          const gamma = dataArray[i + 1];
          const denom = alpha - 2 * beta + gamma;
          const p = denom !== 0 ? (0.5 * (alpha - gamma)) / denom : 0;
          const interpBin = i + p;
          const freq = interpBin * sampleRate / fftSize;

          if (!peaks.some(pk => Math.abs(pk.freq - freq) < 12)) {
            peaks.push({ freq, db: val });
          }
        }
      }

      peaks.sort((a, b) => b.db - a.db);
      const topPeaks = peaks.slice(0, 3);
      const topPitches = topPeaks.map(p => p.freq);
      const dominantFreq = topPeaks[0]?.freq || 0;
      const dominantDb = topPeaks[0]?.db ?? -100;

      if (callbackRef.current && isRunning.current) {
        callbackRef.current(dominantFreq, topPitches, dominantDb, topPeaks);
      }

      if (isRunning.current) {
        rafRef.current = requestAnimationFrame(loop);
      }
    }

    async function startMic() {
      // Reuse a healthy stream; otherwise fully release before re-acquiring.
      if (streamRef.current && audioContextRef.current) {
        const track = streamRef.current.getAudioTracks?.()[0];
        if (track && track.readyState === 'live') {
          if (audioContextRef.current.state === 'suspended') {
            // Do not await: Safari may keep this promise pending until the
            // next user gesture; the stream can be acquired meanwhile.
            audioContextRef.current.resume().catch(() => {});
          }
          if (!isRunning.current) {
            isRunning.current = true;
            loop();
          }
          updateStatus('ready');
          return;
        }
        releaseStream();
      }

      if (isStartingRef.current) return;
      isStartingRef.current = true;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        isStartingRef.current = false;
        updateStatus('error', 'Microphone requires HTTPS or localhost.');
        return;
      }

      updateStatus('initializing');

      let localCtx = null;
      let stream = null;

      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        localCtx = new AudioContext();
        if (localCtx.state === 'suspended') {
          // Fire-and-forget: awaiting resume() can hang in Safari/WebKit
          // until a later user gesture.
          localCtx.resume().catch(() => {});
        }

        // Safari's default processing is more reliable on macOS than forcing
        // all three DSP switches off. Chrome/Firefox prefer the raw input.
        const constraints = IS_SAFARI
          ? { audio: true }
          : {
              audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false
              }
            };

        stream = await navigator.mediaDevices.getUserMedia(constraints);

        if (!activeRef.current) {
          stream.getTracks().forEach(t => t.stop());
          localCtx.close().catch(() => {});
          isStartingRef.current = false;
          return;
        }

        const tracks = stream.getAudioTracks?.() || [];
        if (!tracks.length) {
          throw new Error('The microphone did not provide an audio track.');
        }

        const analyser = localCtx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.4;
        const source = localCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        audioContextRef.current = localCtx;
        streamRef.current = stream;
        analyserRef.current = analyser;
        tracks[0].onended = handleTrackEnded;

        isStartingRef.current = false;
        updateStatus('ready');
        isRunning.current = true;
        loop();
      } catch (err) {
        if (stream) stream.getTracks().forEach(t => { t.onended = null; t.stop(); });
        if (localCtx) localCtx.close().catch(() => {});
        isStartingRef.current = false;

        const isPermission =
          err?.name === 'NotAllowedError' ||
          err?.name === 'PermissionDeniedError' ||
          err?.name === 'SecurityError';
        const isBusy =
          err?.name === 'NotReadableError' ||
          err?.name === 'TrackStartError' ||
          err?.name === 'AbortError';

        if (isPermission) {
          console.warn('Microphone permission not granted:', err.message);
          updateStatus(
            'denied',
            'Allow the microphone for this site in Safari Settings → Websites → Microphone, then Retry.'
          );
        } else if (isBusy) {
          console.warn('Microphone busy or unavailable:', err);
          updateStatus(
            'error',
            'Microphone is busy or unavailable. Check macOS Privacy & Security → Microphone, close other audio apps, then Retry.'
          );
        } else {
          console.warn('Microphone initialization failed:', err);
          updateStatus('error', err?.message || 'Microphone unavailable');
        }
      }
    }

    setMicStarter(startMic);

    // Auto-start silently only if microphone permission was already granted
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'microphone' })
        .then((perm) => {
          if (!activeRef.current) return;
          if (perm.state === 'granted') {
            startMic();
          } else if (perm.state === 'denied') {
            updateStatus('denied', 'Microphone permission is blocked in browser settings.');
          }
          perm.onchange = () => {
            if (!activeRef.current) return;
            if (perm.state === 'granted') startMic();
            else if (perm.state === 'denied') updateStatus('denied', 'Microphone permission is blocked.');
          };
        })
        .catch(() => {});
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        isRunning.current = false;
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        if (audioContextRef.current && audioContextRef.current.state === 'running') {
          audioContextRef.current.suspend().catch(() => {});
        }
        return;
      }

      if (document.visibilityState !== 'visible') return;

      // Safari can end a capture when the tab/window is backgrounded.
      const track = streamRef.current?.getAudioTracks?.()[0];
      if (streamRef.current && (!track || track.readyState === 'ended')) {
        releaseStream();
        updateStatus('initializing');
        startMic();
        return;
      }

      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().then(() => {
          if (activeRef.current && !isRunning.current) {
            isRunning.current = true;
            loop();
          }
        }).catch(() => {});
      } else if (!isRunning.current) {
        isRunning.current = true;
        loop();
      }
    };

    const resumeContext = () => {
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('click', resumeContext);
    window.addEventListener('touchstart', resumeContext);

    return () => {
      activeRef.current = false;
      releaseStream();
      setMicStarter(null);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('click', resumeContext);
      window.removeEventListener('touchstart', resumeContext);
    };
  }, []);

  // Auto-prompt once when entering tuning or playing while still idle
  useEffect(() => {
    const micStatus = useGameStore.getState().micStatus;
    if ((gameState === 'tuning' || gameState === 'playing') && micStatus === 'idle') {
      useGameStore.getState().actions.requestMic();
    }
  }, [gameState]);

  return { status };
}
