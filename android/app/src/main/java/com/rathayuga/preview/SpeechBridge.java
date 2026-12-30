package com.rathayuga.preview;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.util.Log;
import android.webkit.JavascriptInterface;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * The phone's own voice (Android's TextToSpeech) for a line of the game that has no recording yet: window.RathayugaVoice
 * (preview/src/audio/spoken.js). say(text, "en" or "hi", pitch, rate, volume) answers at once: true when the phone will say
 * it, false when it cannot (no such voice on this phone, it is still starting, or its only voice needs the internet); then
 * the page shows the text alone. stop() ends it; state() is {"ready":bool,"speaking":bool}. Nothing is sent anywhere: only
 * voices that work without a network are used. Nothing here waits. Called on the WebView's bridge thread.
 */
final class SpeechBridge implements TextToSpeech.OnInitListener {
    private final Context app;
    private TextToSpeech tts;
    private volatile boolean ready;
    private boolean asked;
    private int n;
    private final Map<String, Voice> found = new HashMap<>();     // "en", "hi": the voice to use, or null: none

    SpeechBridge(Context c) { app = c.getApplicationContext(); }

    @Override
    public void onInit(int status) {
        ready = status == TextToSpeech.SUCCESS;
        Log.i("RathayugaVoice", ready ? "the phone's own voice is ready" : "no voice on this phone");
    }

    @JavascriptInterface
    public synchronized boolean say(String text, String lang, float pitch, float rate, float volume) {
        try {
            if (!asked) { asked = true; tts = new TextToSpeech(app, this); }      // started at the first line that needs it: that line is text only
            if (!ready || tts == null || text == null || text.trim().isEmpty() || text.length() > TextToSpeech.getMaxSpeechInputLength()) return false;
            Voice v = voice("hi".equals(lang) ? "hi" : "en");
            if (v == null) return false;
            tts.setVoice(v);
            tts.setPitch(Math.max(0.5f, Math.min(2f, pitch)));
            tts.setSpeechRate(Math.max(0.6f, Math.min(1.6f, rate)));
            tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            Bundle b = new Bundle();
            b.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volume)));
            return tts.speak(text, TextToSpeech.QUEUE_FLUSH, b, "line" + (++n)) == TextToSpeech.SUCCESS;
        } catch (RuntimeException e) {
            Log.w("RathayugaVoice", "not said: " + e);
            return false;
        }
    }

    // the best voice of the language that needs no network; Indian English before other English
    private Voice voice(String lang) {
        if (found.containsKey(lang)) return found.get(lang);
        Voice best = null; int mark = -1;
        if (tts.getVoices() != null) for (Voice v : tts.getVoices()) {
            Locale l = v.getLocale();
            if (l == null || v.isNetworkConnectionRequired() || !l.getLanguage().equals(new Locale(lang).getLanguage())) continue;
            if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            int m = v.getQuality() + ("IN".equals(l.getCountry()) ? 1000 : 0);
            if (m > mark) { mark = m; best = v; }
        }
        found.put(lang, best);
        return best;
    }

    @JavascriptInterface
    public synchronized void stop() {
        try { if (tts != null && ready) tts.stop(); } catch (RuntimeException e) { Log.w("RathayugaVoice", "stop: " + e); }
    }

    @JavascriptInterface
    public synchronized String state() {
        boolean s = false;
        try { s = ready && tts != null && tts.isSpeaking(); } catch (RuntimeException e) { /* the service went away */ }
        return "{\"ready\":" + ready + ",\"speaking\":" + s + "}";
    }

    synchronized void close() {
        try { if (tts != null) tts.shutdown(); } catch (RuntimeException e) { /* gone */ }
        tts = null; ready = false;
    }
}
