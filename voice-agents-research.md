# Building AI Voice Agents — Concepts, Solutions & Failure Modes

A concept-first research report on how modern AI voice agents work, with a deep focus on the OpenAI Realtime API and the Gemini Live API, and an opinionated look at the three failure modes that dominate production systems: ghost transcripts, background noise, and the agent hearing its own output.

Compiled April 2026.

---

## Table of Contents

1. What a "voice agent" actually is
2. Two architectures: Chained vs. Speech-to-Speech
3. OpenAI Realtime API — key concepts
4. Gemini Live API — key concepts
5. Voice Activity Detection (VAD) and Turn Detection
6. Barge-in and interruption handling
7. The three dragons: ghost transcripts, background noise, and self-hearing
8. Adjacent platforms: LiveKit, VAPI, ElevenLabs
9. Putting it all together — a reference design

---

## 1. What a "voice agent" actually is

A voice agent is a conversational system where the input and output modality is speech. Under the hood, every voice agent performs the same four logical jobs — even if a single model does all of them at once:

1. **Capture** — get clean audio from the user's microphone.
2. **Understand** — figure out what the user said, and crucially *when they are done saying it*.
3. **Reason** — decide what to do or say (LLM, tools, retrieval).
4. **Speak** — synthesize a natural-sounding response and stream it back fast enough that the conversation still feels human.

The quality of a voice agent is dominated not by the LLM's intelligence, but by how well steps 2 and 4 work together in real time. Response latency under ~800 ms, correct turn detection, and not getting confused by your own speaker output are what separate a demo from a product.

```
          ┌─────────────────────────────────────────────────────────┐
          │                     The conversation loop                │
          └─────────────────────────────────────────────────────────┘

 User ──► Mic ──► Capture ──► VAD / Turn Detection ──► Reasoning ──► TTS ──► Speaker ──► User
          (AEC)   (Noise          (endpointing)       (LLM+tools)            (back into mic
         (gain)   suppression)                                               — the problem!)
```

---

## 2. Two architectures: Chained vs. Speech-to-Speech

### 2.1 Chained pipeline (STT → LLM → TTS)

Each stage is an independent service. The client (or a server in front of it) captures audio, sends it to a streaming speech-to-text service, feeds the text to an LLM, and pipes the LLM's text to a text-to-speech service.

```
 ┌────────┐   audio   ┌─────┐   text   ┌─────┐   text   ┌─────┐   audio   ┌──────────┐
 │  Mic   │─────────► │ STT │────────► │ LLM │────────► │ TTS │─────────► │ Speaker  │
 └────────┘           └─────┘          └─────┘          └─────┘           └──────────┘
                         ▲                                 ▲
                         │                                 │
                    VAD + endpointing               voice + streaming
                    happens here                    synthesis here
```

**Pros:** Full control over intermediate text, easy to log and moderate, lets you swap in domain-tuned STT/TTS (medical, low-resource languages), plugs into existing text-based agents.

**Cons:** Every stage adds latency (typically 200–500 ms each). Prosody, hesitation, emotion, and background context are stripped the moment STT produces text.

### 2.2 Speech-to-speech (native audio) model

A single multimodal model consumes audio tokens and produces audio tokens. There is no intermediate text step required (though a transcript is usually still produced as a side output).

```
 ┌────────┐   audio   ┌─────────────────────────────┐   audio   ┌──────────┐
 │  Mic   │─────────► │   Native audio LLM          │─────────► │ Speaker  │
 └────────┘           │   (hears + thinks + speaks) │           └──────────┘
                      └─────────────────────────────┘
```

**Pros:** Much lower latency (no STT→text→TTS chain). The model can react to prosody, emotion, non-verbal cues, and decide its own tone. It can interrupt itself mid-sentence if it realises it misheard. This is the core value proposition of both the OpenAI Realtime API (`gpt-4o-realtime` / `gpt-realtime`) and the Gemini Live API native-audio models.

**Cons:** Less observability — the intermediate "thinking" isn't text you can intercept. Harder to add deterministic rules ("always say this disclaimer"). Moderation is trickier because you can only watch the text transcript, not control it.

Most production systems today use a **hybrid**: native speech-to-speech for the conversational layer, with tool calls that route through deterministic text-based sub-agents when actions need to be taken.

---

## 3. OpenAI Realtime API — key concepts

### 3.1 Transports

The Realtime API exposes the same session logic over three transports, and the choice matters a lot for the ghost-transcript / echo problem discussed later.

| Transport | Best for | Audio handling | AEC |
|---|---|---|---|
| **WebRTC** | Browser & mobile clients | Browser APIs manage audio tracks automatically | Browser-native AEC works |
| **WebSocket** | Backend services, server-to-server, custom audio stacks | Client manually appends base64 PCM chunks | You must handle AEC yourself |
| **SIP** | Telephony (PBX, contact center, PSTN) | Carrier-side media | Carrier/gateway handles it |

WebRTC is the default recommendation for real user devices precisely because browsers bring `echoCancellation: true`, `noiseSuppression: true`, and `autoGainControl: true` for free on the input track. With WebSockets you are responsible for everything that happens between the microphone and the WebSocket `send()`.

### 3.2 Session lifecycle

A session is a stateful connection. Once open, the client updates its configuration (voice, instructions, VAD, tools) with a `session.update` event. Sessions are capped at around 60 minutes per connection (previously 30; Azure's hosted variant still caps at 30). Voice choice is frozen after the first audio response is produced.

```json
{
  "type": "session.update",
  "session": {
    "model": "gpt-realtime",
    "modalities": ["text", "audio"],
    "voice": "alloy",
    "input_audio_format": "pcm16",
    "output_audio_format": "pcm16",
    "input_audio_transcription": { "model": "gpt-4o-transcribe" },
    "input_audio_noise_reduction": { "type": "near_field" },
    "turn_detection": {
      "type": "server_vad",
      "threshold": 0.5,
      "prefix_padding_ms": 300,
      "silence_duration_ms": 500,
      "interrupt_response": true
    }
  }
}
```

### 3.3 Audio formats

Input audio is one of: `pcm16` (16-bit little-endian PCM, 24 kHz default), `g711_ulaw`, or `g711_alaw` (the two G.711 variants are there for telephony). On WebSocket, audio is base64-encoded and shipped inside `input_audio_buffer.append`. Individual chunks cannot exceed ~15 MB.

### 3.4 The key events

| Direction | Event | Purpose |
|---|---|---|
| Client → Server | `input_audio_buffer.append` | Add a chunk of audio |
| Client → Server | `input_audio_buffer.commit` | Tell server the user turn is complete (manual VAD mode) |
| Client → Server | `input_audio_buffer.clear` | Throw away uncommitted audio (push-to-talk) |
| Client → Server | `conversation.item.truncate` | Tell server how much of its previous audio was *actually* played (critical for interruption) |
| Client → Server | `response.cancel` | Abort the in-flight response |
| Server → Client | `input_audio_buffer.speech_started` | VAD detected user speech |
| Server → Client | `input_audio_buffer.speech_stopped` | VAD detected silence after speech |
| Server → Client | `conversation.item.input_audio_transcription.completed` | STT of the user's turn |
| Server → Client | `response.output_audio.delta` | A chunk of the model's TTS output |
| Server → Client | `response.done` | Model is done speaking |

### 3.5 Turn detection modes

Three modes. This is the single most important knob for the ghost-transcript problem.

- **`server_vad`** — default. Traditional energy-based VAD runs on the server. Tuneable with `threshold` (0–1, default 0.5), `prefix_padding_ms` (how much audio *before* speech onset to keep), `silence_duration_ms` (how long a gap of silence to treat as end-of-turn), `idle_timeout_ms`, `create_response`, and `interrupt_response`.
- **`semantic_vad`** — a language-model-based turn detector. Instead of silence, it looks at the *words* spoken so far and estimates the probability that the user is actually done. If the user trails off with "uhhm…", the model will score a low end-of-turn probability and wait. Tuned with `eagerness: low | medium | high | auto`. `high` means "interrupt me fast, I'm impatient"; `low` means "let the user finish".
- **`null` / none** — VAD off entirely. The client decides when the turn ends by sending `input_audio_buffer.commit` + `response.create`. This is the push-to-talk mode.

Semantic VAD dramatically reduces false turn-end detection on sentences like "Okay, so I was thinking, uhhh, *[pause]*, about maybe…" which would otherwise trigger a premature response under energy-only VAD.

### 3.6 Noise reduction: `input_audio_noise_reduction`

A server-side filter that runs *before* VAD and the model. Two profiles:

- `{ "type": "near_field" }` — tuned for close-talk mics (headsets, phone held to face). This is the default.
- `{ "type": "far_field" }` — tuned for laptop mics, smart speakers, or meeting-room setups where the signal-to-noise ratio is lower.
- `null` — disable it (for example, if you have a better local noise suppressor already).

Turning this on meaningfully reduces VAD false positives in real environments, at the cost of a small latency hit.

### 3.7 Interruption: the `truncate` trick

When WebRTC is used the browser player already knows how much of the model's audio reached the speaker; the server automatically truncates conversation state on `speech_started`. But over WebSocket you control the audio queue, so *the server has no idea how much the user actually heard*. The client must send:

```json
{
  "type": "conversation.item.truncate",
  "item_id": "item_abc123",      // the assistant's current speaking item
  "content_index": 0,
  "audio_end_ms": 1843            // how many ms of that audio actually played
}
```

If you skip this, the model's conversation history contains an entire sentence the user never actually heard — so when they say "sorry, what?" the model references information it assumes you know.

---

## 4. Gemini Live API — key concepts

### 4.1 Two flavours: native audio vs. half-cascade

Google offers two families of Live models:

- **Native audio** (e.g. `gemini-2.5-flash-preview-native-audio-dialog`) — pure speech-to-speech, with support for affective dialog and proactive audio.
- **Half-cascade** (e.g. `gemini-2.0-flash-live-001`) — audio in, text-reasoning in the middle, audio out. More reliable tool calling, slightly less natural prosody.

### 4.2 Transport

Live API uses a bidirectional WebSocket. Messages follow the `BidiGenerateContent*` naming pattern. Sessions can run up to 60 minutes; longer conversations require session resumption and context window compression (both supported, via `sessionResumption` config and context summarization).

### 4.3 Audio formats

Fixed and strict:
- **Input**: 16-bit PCM, **16 kHz**, mono, little-endian (MIME type `audio/pcm;rate=16000`).
- **Output**: 16-bit PCM, **24 kHz**, mono.

Because input and output sample rates differ, the client has to resample when recording the agent's own output for AEC or logging.

### 4.4 Turn detection

Configured under `realtimeInputConfig.automaticActivityDetection`:

```json
{
  "realtimeInputConfig": {
    "automaticActivityDetection": {
      "disabled": false,
      "startOfSpeechSensitivity": "START_SENSITIVITY_LOW",
      "endOfSpeechSensitivity":   "END_SENSITIVITY_LOW",
      "prefixPaddingMs": 200,
      "silenceDurationMs": 800
    }
  }
}
```

Setting `disabled: true` switches to manual turn signalling: the client sends `activityStart` / `activityEnd` messages around its recording window, the same pattern as push-to-talk.

### 4.5 Proactive audio (the anti-ghost-transcript feature)

Unique to Gemini's native-audio models. When enabled, **the model decides whether to respond at all**. If it hears speech that doesn't appear to be directed at it — someone else in the room, a TV, a colleague walking past — it stays silent rather than hallucinating a reply. This is a first-class feature for the exact problem described in the brief:

> "the voice agent hearing background noise or its own audio output and confusing that as audio input from users"

Proactive audio is enabled via a config flag on the native-audio dialog model. It's a model-side, not a signal-processing, solution: the model uses acoustic context plus the conversation state to decide "that wasn't for me."

### 4.6 Affective dialog

Also native-audio-only. The model reads prosody, pitch, and pace from the raw audio (which a chained STT would have thrown away) and adjusts its tone. A frustrated user gets empathy; an excited user gets energy back. This matters because a flat TTS voice replying to an agitated user is a common reason people hang up on voice agents.

### 4.7 Key server events

- `setupComplete` — handshake done.
- `serverContent.modelTurn` — streaming audio/text output from the model.
- `serverContent.generationComplete` — the model finished one generation (but may still be in the same turn).
- `serverContent.turnComplete` — full turn is over.
- `serverContent.interrupted` — the server detected the user speaking and killed the in-flight response. **This is the signal your client uses to stop the playback queue.**

---

## 5. Voice Activity Detection (VAD) and Turn Detection

### 5.1 What VAD actually does

VAD is a binary classifier: for each short audio frame (typically 10–30 ms), is there speech present or not? It's used for four distinct decisions in a voice agent:

1. **Start of turn** — the user began speaking, start buffering / streaming to the model.
2. **End of turn (endpointing)** — the user stopped speaking, send the utterance for processing.
3. **Barge-in** — the user started speaking *while the agent was speaking*, the agent should stop.
4. **Silence gating** — don't ship pure silence to the STT/model (saves cost and stops hallucinations).

### 5.2 Three generations of VAD

```
Gen 1: Energy-based                    Gen 2: Neural VAD               Gen 3: Semantic / context VAD
─────────────────────                  ────────────────                ─────────────────────────────
 Is the audio loud                      Is the audio shaped             Given the transcript so far and
 enough above the                       like human speech               the acoustic cues, is the user
 noise floor?                           (Silero, WebRTC-VAD)?           actually finished talking?

 WebRTC VAD, ffmpeg                     Silero VAD, Picovoice           OpenAI semantic_vad,
 RMS thresholding                                                       LiveKit's turn-detector model,
                                                                        Gemini proactive audio,
                                                                        ElevenLabs' prosody-aware model
```

Gen 1 is cheap but gives ~50% miss rate in real-world noise at a 5% false-positive threshold. Gen 2 is the current baseline for the streaming STT providers. Gen 3 is what fixes "the agent cut me off mid-sentence" — it uses *what you said* as a signal, not just the silence after it.

### 5.3 The endpointing tradeoff

Endpointing is the single most consequential tuning decision. Three knobs all point in opposite directions:

- **Short `silence_duration_ms`** → snappy responses, but cuts off users who pause to think.
- **Low VAD threshold** → catches quiet speech, but triggers on background noise.
- **High eagerness** → agent jumps in faster, but interrupts the user more often.

The trick is that **no single setting is right**. VAPI's approach is to run a fusion model over both the audio (silence, prosody) and the transcript-so-far (does this look grammatically complete?). LiveKit trained a transformer specifically for this — their published numbers are 85% true-positive rate for avoiding early interruptions and 97% true-negative rate on real end-of-turn. OpenAI's `semantic_vad` and Gemini's native audio use their generalist LLMs for the same decision.

---

## 6. Barge-in and interruption handling

### 6.1 The lifecycle

```
Agent speaking ──► User starts talking ──► VAD fires speech_started
                                                    │
                                                    ▼
                                          Server cancels response
                                          (stops generating tokens)
                                                    │
                                                    ▼
                                    Client stops playback *immediately*
                                                    │
                                                    ▼
                                  Client tells server how much was played
                                  (OpenAI: conversation.item.truncate)
                                                    │
                                                    ▼
                                    Conversation history is trimmed to
                                    reflect what the user actually heard
                                                    │
                                                    ▼
                                          New user turn begins
```

### 6.2 False barge-ins

Not every VAD `speech_started` is a real interruption. Common causes:
- The user said "uh-huh" as a backchannel, not to interrupt.
- A door slammed.
- **The agent's own output bled back into the microphone** (see §7).

LiveKit's **adaptive interruption handling** is a good reference pattern: when VAD fires but no actual transcribed words arrive, classify it as a false positive and have the agent resume speaking from where it paused. ElevenLabs does something similar with prosody and filler-word analysis. Without this, your agent will stutter-stop every time the user coughs.

---

## 7. The three dragons: ghost transcripts, background noise, and self-hearing

This is the part the brief called out explicitly, and it's the part that burns every team building voice agents for the first time. These three problems are related and reinforce each other.

### 7.1 Problem 1 — Ghost transcripts

**Symptom:** You get `transcription.completed` events with text like *"Thank you for watching."*, *"Subtítulos realizados por la comunidad de Amara.org"*, or a confident transcript of a moment of silence. The LLM then dutifully responds to this nonsense.

**Root cause:** Whisper-family models, which back both OpenAI's input transcription and most chained STT pipelines, were trained on huge amounts of subtitled video. When they're given audio with no real speech, they emit the most likely sequence of tokens — which turns out to be the generic end-card captions from their training set. *This is a known, documented failure mode of Whisper.*

**Where it hits you:**
- A VAD false positive (a cough, a door) opens an utterance buffer, no one actually speaks, buffer gets committed, Whisper hallucinates.
- An almost-empty audio buffer (the user started to say something then stopped) produces a plausible but fictional sentence.
- `silence_duration_ms` is too short, and the system commits before the user actually speaks a full word.

**Solutions, in order of effort:**

1. **Filter audio upstream of VAD.** On OpenAI this is one line: `"input_audio_noise_reduction": { "type": "near_field" | "far_field" }`. This reduces false VAD triggers directly.

2. **Require minimum audio content length before committing.** If the audio buffer since the last `speech_started` has less than, say, 300 ms of above-threshold energy, discard it instead of committing. Pseudocode:

   ```js
   function onSpeechStopped({ speechStartedMs, speechStoppedMs }) {
     const durationMs = speechStoppedMs - speechStartedMs;
     if (durationMs < MIN_UTTERANCE_MS) {
       // Don't let this reach the LLM
       ws.send(JSON.stringify({ type: "input_audio_buffer.clear" }));
       return;
     }
     // ...commit normally
   }
   ```

3. **Drop low-confidence transcripts.** Most STT providers return a confidence score or avg log-prob per utterance. For Whisper a rough rule of thumb: if `avg_logprob < -1.0` *and* `no_speech_prob > 0.6`, throw it away. For the Realtime API you can inspect the transcript text: if it matches one of ~50 known hallucination strings ("Thank you for watching", "Subtitles by…", language-specific variants), drop it.

4. **Gate with a neural VAD on the client.** Use Silero VAD or Picovoice Cobra client-side *in addition to* the server-side VAD. Only forward audio chunks to the server when both agree there's speech. This doubles your floor but nearly eliminates ghost-trigger scenarios on laptop mics.

5. **Use semantic VAD or proactive audio.** OpenAI's `semantic_vad` won't end a turn on 400 ms of silence if you just said "uhhm". Gemini's **proactive audio** straight-up ignores speech it doesn't think was directed at the agent. If you're building new, turn these on before you build your own hallucination filter.

```
 ┌─────────────┐   ┌─────────────────┐   ┌──────────────┐   ┌─────────────┐
 │ Raw mic     │──►│ Client-side VAD │──►│ AEC + noise  │──►│ Server VAD  │──► to LLM
 │ audio       │   │ (Silero)        │   │ suppression  │   │ + semantic  │
 └─────────────┘   └─────────────────┘   └──────────────┘   └─────────────┘
                            │                                       │
                            ▼                                       ▼
                    drop if no speech               drop if <300ms or confidence
                                                    below floor or matches
                                                    known hallucination set
```

### 7.2 Problem 2 — Background noise triggering responses

**Symptom:** The agent responds while the user's colleague is talking on a call in the background, or when a notification chime plays, or when a dog barks.

**Root cause:** Energy-based VAD can't tell human speech from other loud audio; and even neural VAD can't tell *directed* speech from overheard speech.

**Solutions:**

1. **Noise suppression before VAD.** Use `input_audio_noise_reduction: far_field` on OpenAI, or route the mic through an RNNoise / Krisp / ai-coustics denoiser before you even send it. Published measurements on Krisp show a 3.5× reduction in VAD false positives in noisy environments.

2. **Speaker diarization / wake-word gating.** If the device is shared, only stream audio to the model after a wake word or explicit tap-to-talk. This is why most smart speakers have a wake word — the always-on stream never actually reaches the cloud.

3. **Directional microphones / beamforming.** Hardware solution. A laptop with a 2-mic array and macOS's "Voice Isolation" significantly outperforms a single omnidirectional mic.

4. **Use Gemini's proactive audio.** As discussed, it's an end-to-end model-side solution to "was this audio addressed to me?" — the model itself decides.

5. **Raise the VAD threshold for open environments.** OpenAI's default `threshold: 0.5` is reasonable for a headset. For laptop mics in an office, pushing to `0.7–0.8` is safer — at the cost of missing the quieter first syllable of the user's utterance. Pair with a higher `prefix_padding_ms` (500 ms+) so you don't clip real speech onset.

### 7.3 Problem 3 — The agent hearing its own output (the big one)

**Symptom:** The agent says something. The microphone picks up the speaker. VAD fires. The agent transcribes its own voice, reasons over it, and responds to itself — often shutting itself up mid-sentence in a loop. In the worst case, two instances of the agent have a conversation.

**Root cause:** Without acoustic echo cancellation (AEC), the microphone is an open channel to the speaker. Everything the TTS voice plays loops back into VAD as "user speech".

```
              Speaker emits:       "How can I help you today?"
                     │
                     ▼
              Room acoustics: echo, reverb, room impulse response
                     │
                     ▼
              Mic captures:        (faint) "How can I help you today?"
                     │
                     ▼
              VAD sees audio → speech_started
                     │
                     ▼
              Transcription hears its own voice → "How can I help you today?"
                     │
                     ▼
              LLM receives that as user input → ?!
```

**The four lines of defence:**

#### Line 1 — Use WebRTC if you possibly can

Browser `getUserMedia({ audio: true })` with the right constraints gives you AEC for free, and it's *good* AEC — Chrome's implementation is mature and adaptive.

```js
const stream = await navigator.mediaDevices.getUserMedia({
  audio: {
    echoCancellation: true,     // <-- the critical flag
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
    sampleRate: 16000
  }
});
```

This is why OpenAI recommends WebRTC for browser clients and why nearly every serious web voice agent uses it (including the OpenAI Realtime Agents starter, LiveKit, and Daily.co).

#### Line 2 — Make the browser actually see your output

Here's the trap: browser AEC only cancels audio it *knows about*. If you receive PCM from a WebSocket, decode it manually, and play it through a `AudioBufferSourceNode`, **Chrome's AEC has no idea that audio is coming out of the speaker** and won't cancel it. The canonical workaround is to round-trip your output through a local WebRTC loopback connection so the AEC module sees it on the "far end":

```js
// Pseudocode — creates a local loopback so Chrome AEC sees the TTS audio
async function playAudioThroughAEC(incomingPcmStream) {
  const ctx = new AudioContext({ sampleRate: 24000 });
  const dest = ctx.createMediaStreamDestination();

  // Pipe incoming model audio into the destination stream
  connectPcmToDestination(incomingPcmStream, ctx, dest);

  // Create a local RTCPeerConnection loopback
  const pcA = new RTCPeerConnection();
  const pcB = new RTCPeerConnection();
  pcA.onicecandidate = e => e.candidate && pcB.addIceCandidate(e.candidate);
  pcB.onicecandidate = e => e.candidate && pcA.addIceCandidate(e.candidate);

  dest.stream.getTracks().forEach(t => pcA.addTrack(t, dest.stream));

  pcB.ontrack = (event) => {
    // This stream is now what the browser considers "remote audio" and
    // it will be cancelled by the AEC applied to the mic input.
    const audio = new Audio();
    audio.srcObject = new MediaStream([event.track]);
    audio.play();
  };

  const offer = await pcA.createOffer();
  await pcA.setLocalDescription(offer);
  await pcB.setRemoteDescription(offer);
  const answer = await pcB.createAnswer();
  await pcB.setLocalDescription(answer);
  await pcA.setRemoteDescription(answer);
}
```

This is a real production pattern — it's documented by WebRTC experts and used by several voice-AI stacks.

#### Line 3 — Server-side AEC (mandatory outside the browser)

Native mobile, telephony, and kiosk devices don't have the browser's free AEC. You need either:

- A hardware device with onboard AEC (most USB headsets, phone handsets).
- A software AEC library: **WebRTC's `webrtc-audio-processing`**, **speexdsp**, or a neural AEC (Deepgram published one designed specifically for voice agents, and there are academic neural AEC models from the ICASSP/Interspeech challenges). A neural residual suppressor on top of a linear AEC is current state of the art.

The input to an AEC is always two streams: the microphone (*near-end*) and a reference signal of what's being played to the speaker (*far-end*). The AEC subtracts the latter from the former.

```
 Far-end reference (what we sent to the speaker) ─┐
                                                   ▼
                                             ┌──────────┐
 Near-end mic signal ───────────────────────►│   AEC    │──► Clean mic signal → VAD / STT
                                             │ (adaptive│
                                             │  filter +│
                                             │  NLP)    │
                                             └──────────┘
```

#### Line 4 — Behavioural fallbacks (cheap, effective)

Even with good AEC, belt-and-braces helps:

- **Duck the microphone while the agent is speaking.** While you're playing TTS, attenuate mic input by 20–40 dB. You lose barge-in capability unless combined with a keyword/short-phrase detector, which is why this is usually a *partial* duck (10–15 dB) rather than a full mute.
- **Ignore `speech_started` events during the first ~150 ms of your own TTS playback.** Your AEC filter needs a few frames to adapt; during that window you get false positives.
- **Transcript filter: "Is this my own last sentence?"** When the incoming transcription is suspiciously similar (high cosine or trigram overlap) to the last thing the agent said, discard it. This is a surprisingly effective last-line-of-defence against echo that slipped through.

```js
// Last-line-of-defence echo filter
function isLikelyEchoOfMyself(userTranscript, lastAssistantText) {
  if (!lastAssistantText) return false;
  const a = normalize(userTranscript);
  const b = normalize(lastAssistantText);
  // If half the words overlap and it came within 500ms of TTS end, treat as echo
  const overlap = trigramOverlap(a, b);
  return overlap > 0.5 && msSinceAssistantStoppedSpeaking < 500;
}
```

### 7.4 Summary defence-in-depth diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                    INBOUND AUDIO DEFENCE IN DEPTH                     │
└──────────────────────────────────────────────────────────────────────┘

 Microphone
    │
    ▼
┌─────────────────────┐
│ OS / hardware AEC   │  ← best: USB headsets, phone handsets
│ (if available)      │
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│ Browser AEC         │  ← WebRTC getUserMedia({echoCancellation: true})
│ + noise suppression │     + loopback trick if you manage your own
│ + AGC               │       PCM playback
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│ Software AEC        │  ← webrtc-audio-processing / speexdsp / neural
│ (if native / SIP)   │     Needs far-end reference of TTS output
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│ Noise suppression   │  ← Krisp / RNNoise / ai-coustics / OpenAI's
│                     │     input_audio_noise_reduction: far_field
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│ Client VAD gate     │  ← Silero or Picovoice Cobra; drop pure silence
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│ Server VAD /        │  ← server_vad / semantic_vad / proactive audio
│ turn detector       │
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│ Transcript filters  │  ← min utterance length, confidence floor,
│                     │     known-hallucination blocklist, echo of self
└──────────┬──────────┘
           ▼
        LLM reasoning
```

---

## 8. Adjacent platforms — LiveKit, VAPI, ElevenLabs

Researching the two big APIs in isolation misses the fact that most teams don't build directly on Realtime/Live. They build on orchestration platforms that wrap them. How those platforms address the same problems is instructive.

### 8.1 LiveKit Agents

Open-source framework + managed cloud for realtime voice AI. Wraps OpenAI Realtime, Gemini Live, and the chained STT→LLM→TTS pattern behind a single API.

- **Turn detection:** Ships a purpose-trained **open-weights transformer** (the "turn-detector" plugin) that looks at the transcript and decides if the user is done. Published numbers: 85% TPR avoiding early interruptions, 97% TNR on real turn end. Works *in addition to* an upstream VAD.
- **Adaptive interruption handling:** The default on LiveKit Cloud. When VAD fires but the STT returns no words, classify as false positive and **resume speaking from where the agent paused**. Huge quality-of-life win.
- **Enhanced noise cancellation:** A Cloud-only feature that cleans the inbound track server-side before it hits VAD. Advertised to improve both turn detection and STT accuracy.
- **A public bug thread ("Phantom VAD activity that kills ongoing llm\_node")** is a nice real-world artifact of the ghost-trigger problem showing up in LiveKit's own code.

### 8.2 VAPI

Hosted voice-agent platform. Strong opinions about latency: their published sub-500 ms end-to-end demo uses a custom endpointing model and aggressive pipelining.

- **Fusion endpointing:** A custom audio-plus-text model decides when the user is done. Not just silence — it reads the transcript too, e.g. "I'd like to book for…" doesn't end-of-turn even after a 1-second pause.
- **Greedy inference:** The moment endpointing thinks the user is done, VAPI fires the LLM request immediately. If the user keeps talking, the request is cancelled and re-fired with the updated transcript. Trades compute for latency.
- **Interruption filter:** Single-letter artifacts, short "mm-hmm" backchannels, and low-confidence transcripts do not interrupt the agent. Only higher-confidence, substantive speech does.
- **Proprietary real-time noise filter** running in front of everything else.

### 8.3 ElevenLabs Conversational AI 2.0

Vertically integrated: their own TTS, their own STT, their own turn detection model.

- **Hybrid VAD + prosody model** that reads fillers ("um", "uh"), micro-pauses, and speech rhythm to predict end-of-turn. Similar conceptually to OpenAI's semantic VAD.
- **Turn eagerness: Eager / Normal / Patient.** The same knob as OpenAI's `eagerness: high | medium | low`, different vocabulary.
- **Turn timeout:** If the agent is silent and the user is silent for N seconds (1–30), the agent proactively prompts.
- **Interruption configurable as a client event** so your UI can react to barge-ins (e.g. visually fade the current utterance).

### 8.4 Feature comparison

| Feature | OpenAI Realtime | Gemini Live | LiveKit | VAPI | ElevenLabs |
|---|---|---|---|---|---|
| Native speech-to-speech | ✓ (gpt-realtime) | ✓ (native audio) | Wraps others | Chained | Chained |
| Server VAD | ✓ | ✓ | ✓ | ✓ | ✓ |
| Semantic / context-aware turn detection | ✓ (`semantic_vad`) | ✓ (proactive audio) | ✓ (transformer model) | ✓ (fusion model) | ✓ (prosody + VAD) |
| Built-in noise reduction | ✓ (`near_field`/`far_field`) | Implicit (native audio) | ✓ (Cloud) | ✓ (proprietary) | Implicit |
| Adaptive / false-barge-in recovery | Partial | Partial | ✓ (default) | ✓ | ✓ |
| Echo-of-self mitigation | Via WebRTC | Via client AEC | Via WebRTC + Cloud NC | Via platform | Via platform |
| Max session | ~60 min (Azure 30) | ~60 min | No hard cap | Call-length | Call-length |
| Affective / emotion-aware | Limited | ✓ (affective dialog) | via wrapped model | via wrapped model | ✓ |

---

## 9. Putting it all together — a reference design

A robust, modern voice agent built on top of the OpenAI Realtime API in the browser looks approximately like this:

```
 ┌───────────────────────────────────────────────────────────────────────────┐
 │                                BROWSER                                     │
 │                                                                            │
 │   getUserMedia({echoCancellation,noiseSuppression,autoGainControl}) ──┐   │
 │                                                                        │   │
 │   ┌────────────────┐   AEC-clean mic audio   ┌──────────────────┐     │   │
 │   │  WebRTC        │────────────────────────►│  PeerConnection  │◄────┘   │
 │   │  loopback for  │                         │   to OpenAI      │         │
 │   │  TTS playback  │◄────────────────────────│  (Realtime)      │         │
 │   └────────────────┘    model audio out      └──────────────────┘         │
 │                                                                            │
 └───────────────────────────────────────────────────────────────────────────┘
                                         │
                                         │ SDP / data channel
                                         ▼
 ┌───────────────────────────────────────────────────────────────────────────┐
 │                               OPENAI REALTIME                              │
 │                                                                            │
 │   input_audio_noise_reduction: { type: "near_field" }                      │
 │   turn_detection: { type: "semantic_vad", eagerness: "medium",             │
 │                     interrupt_response: true }                              │
 │   input_audio_transcription: { model: "gpt-4o-transcribe" }                │
 │   tools: [...]                                                              │
 │                                                                            │
 └───────────────────────────────────────────────────────────────────────────┘
                                         │
                                         │ function calls
                                         ▼
 ┌───────────────────────────────────────────────────────────────────────────┐
 │                           APPLICATION BACKEND                              │
 │                                                                            │
 │   - Tool implementations (database, CRM, APIs)                             │
 │   - Deterministic guardrails (moderation, PII redaction)                   │
 │   - Logging / analytics / replay                                           │
 │                                                                            │
 └───────────────────────────────────────────────────────────────────────────┘
```

Key decisions encoded in this reference design:

1. **WebRTC transport** — browser AEC does the heavy lifting against self-hearing.
2. **Semantic VAD** — sidesteps most ghost-transcript scenarios.
3. **Near-field noise reduction** — further reduces false VAD triggers even on headsets.
4. **`gpt-4o-transcribe`** for input transcription — measurably fewer Whisper-style end-of-audio hallucinations than `whisper-1`.
5. **Tool calls run on your backend** — deterministic control over side effects, moderation, and logging, while the conversational surface remains native speech-to-speech.
6. **Client-side transcript filter** as last-line-of-defence against echo of self and hallucinated transcripts.

For telephony (SIP) or native-mobile where there's no browser AEC, swap step 1 for a software AEC module (WebRTC APM / speexdsp / neural AEC) with the TTS output as the far-end reference, and everything else stays the same.

---

## Closing thought

Voice agents feel deceptively simple — it's just conversation, right? — but the hard parts are all in the plumbing between "audio happened" and "the LLM saw a clean, well-bounded utterance." The big model vendors have steadily absorbed more of that plumbing (semantic VAD, proactive audio, input-side noise reduction are all recent), and the orchestration platforms (LiveKit, VAPI, ElevenLabs) have absorbed the rest. But the ghost-transcript and self-hearing problems are *architectural*: they come from putting a mic and a speaker in the same room with a model that can't distinguish its own voice from yours. You solve them with defence in depth — AEC at every layer that offers it, noise suppression before VAD, semantic turn detection, and transcript-level sanity checks — not with a single silver bullet.

---

## Sources

OpenAI Realtime API documentation

- [OpenAI Realtime API guide](https://developers.openai.com/api/docs/guides/realtime)
- [OpenAI Voice Agents guide](https://developers.openai.com/api/docs/guides/voice-agents)
- [OpenAI Realtime Conversations guide](https://developers.openai.com/api/docs/guides/realtime-conversations)
- [OpenAI Voice Activity Detection (VAD) guide](https://developers.openai.com/api/docs/guides/realtime-vad)
- [OpenAI Realtime transcription](https://developers.openai.com/api/docs/guides/realtime-transcription)
- [OpenAI Realtime server events reference](https://developers.openai.com/api/reference/resources/realtime/server-events)
- [OpenAI Realtime client events reference](https://developers.openai.com/api/reference/resources/realtime/client-events)
- [OpenAI community: hallucination on audio with no speech](https://community.openai.com/t/hallucination-on-audio-with-no-speech/324010)
- [OpenAI community: Whisper silent audio hallucination](https://community.openai.com/t/whisper-silent-audio-hallucination/1305173)
- [GitHub: Whisper hallucination discussion](https://github.com/openai/whisper/discussions/679)
- [OpenAI community: new parameter input_audio_noise_reduction](https://community.openai.com/t/new-parameter-on-create-update-session-for-input-audio-noise-reduction/1122416)

Gemini Live API documentation

- [Gemini Live API overview (AI Studio)](https://ai.google.dev/gemini-api/docs/live-api)
- [Gemini Live API capabilities](https://ai.google.dev/gemini-api/docs/live-api/capabilities)
- [Gemini Live API on Vertex AI](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/live-api)
- [Configure Gemini Live capabilities](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/live-api/configure-gemini-capabilities)
- [Gemini Live API reference (Vertex AI)](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/model-reference/multimodal-live)
- [Gemini 2.5 Native Audio blog post](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/gemini-2-5-native-audio/)
- [How to use Gemini Live API Native Audio in Vertex AI](https://cloud.google.com/blog/topics/developers-practitioners/how-to-use-gemini-live-api-native-audio-in-vertex-ai)

LiveKit

- [LiveKit Agents turn detection overview](https://docs.livekit.io/agents/logic/turns/)
- [LiveKit turn detection and interruptions](https://docs.livekit.io/agents/build/turns/)
- [Using a transformer to improve end-of-turn detection (LiveKit blog)](https://blog.livekit.io/using-a-transformer-to-improve-end-of-turn-detection)
- [Solving unwanted interruptions with Adaptive Interruption Handling](https://livekit.com/blog/adaptive-interruption-handling)
- [Turn Detection for Voice Agents: VAD, Endpointing, and Model-Based Detection](https://livekit.com/blog/turn-detection-voice-agents-vad-endpointing-model-based-detection)
- [LiveKit OpenAI Realtime plugin](https://docs.livekit.io/agents/models/realtime/plugins/openai/)
- [LiveKit Gemini Live plugin](https://docs.livekit.io/agents/models/realtime/plugins/gemini/)
- [GitHub: Phantom VAD activity that kills ongoing llm_node](https://github.com/livekit/agents/issues/4243)

VAPI

- [Vapi speech configuration](https://docs.vapi.ai/customization/speech-configuration)
- [Vapi voice pipeline configuration](https://docs.vapi.ai/customization/voice-pipeline-configuration)
- [Vapi orchestration models](https://docs.vapi.ai/how-vapi-works)
- [How to build the lowest-latency voice agent in Vapi (AssemblyAI)](https://www.assemblyai.com/blog/how-to-build-lowest-latency-voice-agent-vapi)
- [Biggest challenges in building AI voice agents (AssemblyAI / Vapi)](https://www.assemblyai.com/blog/biggest-challenges-building-ai-voice-agents-how-assemblyai-vapi-are-solving-them)
- [How we built Vapi's voice AI pipeline, part 2](https://vapi.ai/blog/how-we-built-vapi-s-voice-ai-pipeline-part-2)

ElevenLabs

- [ElevenLabs conversation flow](https://elevenlabs.io/docs/eleven-agents/customization/conversation-flow)
- [ElevenLabs Conversational AI 2.0](https://elevenlabs.io/blog/conversational-ai-2-0)
- [How ElevenLabs optimize latency for conversational AI](https://elevenlabs.io/blog/how-do-you-optimize-latency-for-conversational-ai)
- [ElevenLabs conversational AI overview](https://elevenlabs.io/docs/conversational-ai/overview)

Echo cancellation, noise suppression, and VAD background

- [Deepgram: Voice Agent Adaptive Echo Cancellation](https://developers.deepgram.com/docs/voice-agent-echo-cancellation)
- [Decagon: What is echo cancellation (AEC)](https://decagon.ai/glossary/what-is-echo-cancellation-aec)
- [I Built a Voice AI with Sub-500ms Latency — the Echo Cancellation Problem (dev.to)](https://dev.to/remi_etien/i-built-a-voice-ai-with-sub-500ms-latency-heres-the-echo-cancellation-problem-nobody-talks-about-14la)
- [Echo Cancellation with Web Audio API and Chromium](https://dev.to/focused_dot_io/echo-cancellation-with-web-audio-api-and-chromium-mh3)
- [Wikipedia: Echo suppression and cancellation](https://en.wikipedia.org/wiki/Echo_suppression_and_cancellation)
- [ClearlyIP: Noise cancellation in voice bot audio pre-processing](https://go.clearlyip.com/articles/voice-audio-preprocessing-noise-cancellation)
- [Krisp: Improving turn-taking of AI voice agents with background voice cancellation](https://krisp.ai/blog/improving-turn-taking-of-ai-voice-agents-with-background-voice-cancellation/)
- [VAD end-of-speech detection in production (altersquare)](https://altersquare.io/vad-end-of-speech-detection-hardest-problem-production-voice-agents/)
- [Picovoice: Complete 2026 guide to Voice Activity Detection](https://picovoice.ai/blog/complete-guide-voice-activity-detection-vad/)
- [Voice Activity Detection (VAD) in noisy environments (arXiv)](https://arxiv.org/html/2312.05815v1)
- [GetStream: How does WebRTC power bi-directional voice and video in AI agents](https://getstream.io/blog/webrtc-ai-voice-video/)
- [ai-coustics: Fixing the audio input for voice agents](https://ai-coustics.com/2025/08/04/sdk-fixing-audio-input-for-voice-agents/)
