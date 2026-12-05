export function speakMandarin(text: string, rate = 0.72) {
  if (!("speechSynthesis" in window)) return false;

  window.speechSynthesis.cancel();

  // On iOS, explicit pronunciation playback should use the media audio
  // session rather than ambient audio, which follows the silent switch.
  // Keep the built-in speech voice and fall back on browsers without this API.
  const audioSession = (navigator as Navigator & {
    audioSession?: { type: string };
  }).audioSession;
  try {
    if (audioSession) audioSession.type = "playback";
  } catch {
    // Audio Session is not available in every browser or web view.
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "zh-CN";
  utterance.rate = rate;
  utterance.pitch = 1;

  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find((voice) => voice.lang.toLowerCase() === "zh-cn")
    || voices.find((voice) => voice.lang.toLowerCase().startsWith("zh"));
  if (preferred) utterance.voice = preferred;

  window.speechSynthesis.speak(utterance);
  return true;
}

