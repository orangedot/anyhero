import { useEffect, useRef, useState } from 'react';
import useGameStore from '../store/gameStore';

export function usePitchDetector(onPitchDetected, noiseThreshold = 0.005) {
  const [status, setStatus] = useState('initializing');
  
  const callbackRef = useRef(onPitchDetected);
  const audioContextRef = useRef(null);
  const streamRef = useRef(null);
  const analyserRef = useRef(null);
  const isRunning = useRef(false);

  const thresholdRef = useRef(noiseThreshold);

  useEffect(() => {
    callbackRef.current = onPitchDetected;
  }, [onPitchDetected]);

  useEffect(() => {
    thresholdRef.current = noiseThreshold;
  }, [noiseThreshold]);

  useEffect(() => {
    let active = true;

    async function startMic() {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const localCtx = new AudioContext();
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: { 
            echoCancellation: false, 
            noiseSuppression: false, 
            autoGainControl: false 
          } 
        });
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          localCtx.close();
          return;
        }
        audioContextRef.current = localCtx;
        streamRef.current = stream;

        // Use high-resolution FFT size for sub-Hz accuracy via interpolation
        const analyser = localCtx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.4; // smooth spectrum peaks slightly
        const source = localCtx.createMediaStreamSource(stream);
        source.connect(analyser);
        analyserRef.current = analyser;

        console.log('FFT Local Polyphonic Detector Initialized');
        setStatus('ready');
        isRunning.current = true;
        loop();
      } catch (err) {
        console.error("FFT initialization failed:", err);
        if (active) setStatus('error');
      }
    }

    function loop() {
      if (!isRunning.current || !analyserRef.current || !audioContextRef.current) return;

      const bufferLength = analyserRef.current.frequencyBinCount;
      const dataArray = new Float32Array(bufferLength);
      analyserRef.current.getFloatFrequencyData(dataArray);

      const sampleRate = audioContextRef.current.sampleRate;
      const fftSize = analyserRef.current.fftSize;

      // Scan for peaks in the frequency range of the Kalimba (e.g. 100Hz to 2000Hz)
      const minBin = Math.floor(100 * fftSize / sampleRate);
      const maxBin = Math.min(bufferLength - 1, Math.ceil(2000 * fftSize / sampleRate));

      const peaks = [];
      const thresholdDB = useGameStore.getState().decibelThreshold || -46; // Read dynamically from store

      for (let i = minBin; i <= maxBin; i++) {
        const val = dataArray[i];
        // Must be greater than neighbors (local peak) and cross volume threshold
        if (val > thresholdDB && val > dataArray[i - 1] && val > dataArray[i + 1]) {
          // Quadratic/Parabolic Interpolation for exact peak frequency
          const alpha = dataArray[i - 1];
          const beta = dataArray[i];
          const gamma = dataArray[i + 1];
          
          const p = 0.5 * (alpha - gamma) / (alpha - 2 * beta + gamma);
          const interpBin = i + p;
          const freq = interpBin * sampleRate / fftSize;

          // Prevent inserting multiple close peak frequencies (merge duplicates within 12Hz)
          if (!peaks.some(p => Math.abs(p.freq - freq) < 12)) {
            peaks.push({ freq, db: val });
          }
        }
      }

      // Sort peaks by decibels (strongest first)
      peaks.sort((a, b) => b.db - a.db);

      // Extract the top 3 frequencies
      const topPitches = peaks.slice(0, 3).map(p => p.freq);
      const dominantFreq = topPitches[0] || 0;

      if (callbackRef.current && isRunning.current) {
        // Pass dominant pitch and all active pitches
        callbackRef.current(dominantFreq, topPitches);
      }

      if (isRunning.current) {
        requestAnimationFrame(loop);
      }
    }

    startMic();

    // Visibility handlers to prevent freezing on backgrounding
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        isRunning.current = false;
        if (audioContextRef.current && audioContextRef.current.state === 'running') {
          audioContextRef.current.suspend();
        }
      } else if (document.visibilityState === 'visible') {
        if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
          audioContextRef.current.resume().then(() => {
            if (!isRunning.current) {
              isRunning.current = true;
              loop();
            }
          });
        } else if (!isRunning.current) {
          isRunning.current = true;
          loop();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    // Resume context on user gesture (bypasses browser autoplay blocks)
    const resumeContext = () => {
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().then(() => {
          console.log("AudioContext resumed by user gesture.");
        });
      }
    };
    window.addEventListener('click', resumeContext);
    window.addEventListener('touchstart', resumeContext);

    return () => {
      active = false;
      isRunning.current = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('click', resumeContext);
      window.removeEventListener('touchstart', resumeContext);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, []);

  return { status };
}