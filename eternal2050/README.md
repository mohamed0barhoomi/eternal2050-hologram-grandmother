# ETERNAL 2050

An immersive first-person PC experience: you visit a memorial sanctuary in 2050. Iness, an AI reconstruction of a grandmother, appears as a hologram. You can talk to her by voice and travel with her through a light portal to her home, where you cook her tomato pasta together.

Iness is a fictional character. Her looks, voice and memories were written for this project. She tells visitors she is an AI reconstruction and never invents memories she was not given.

## Run it

1. Plug in a headset with a microphone (headphones stop her voice from triggering the mic).
2. Double-click **START_ETERNAL_2050.bat**. It starts the local server and opens Chrome full screen.
3. Allow the microphone when the browser asks, choose a quality level and click **Enter**.

Manual start: run `npm install` once, then `npm start`, then open http://localhost:2050 in Chrome.

## Controls

| Key | Action |
|---|---|
| Mouse | Look around (click the screen to capture the mouse) |
| W A S D / arrows (Z Q also work) | Walk. Hold Shift to walk faster |
| Just speak | Talk to Iness. Speak over her to interrupt |
| V (hold) | Push-to-talk, if the room is noisy |
| Enter | Type a message instead of speaking |
| E | Interact: wake the memorial, open the fridge or cupboards, take, place or combine items |
| Left click | Use the held tool: cut with the knife, stir with the spoon |
| F | Ask her to follow you, or to stay |
| H | Travel between the memorial and the home, if you don't ask her |
| Esc | Menu: volume, mic sensitivity, subtitles, quality, travel, forget the conversation |
| F2 | Performance overlay |

## The experience

1. **Reunion.** Walk along the reflecting pool to the platform, or press E near it. She materializes from light particles and greets you.
2. **Journey.** Ask her: "Let's go home." A portal opens and you travel through the light tunnel together. She stays the same person, with the same memory of the conversation.
3. **Together again.** Talk freely, or ask her to cook. The recipe panel guides you:
   1. Chop tomatoes and garlic on the board.
   2. Fill the pot at the sink, then heat it on the cooktop.
   3. Add salt and spaghetti.
   4. Make the sauce in the pan: oil, then garlic and tomato.
   5. Serve.

   She watches, comments and helps. She can also walk to a spot, sit on the sofa or at the table, and come back with you to the memorial.

Memory is kept in `data/memory.json` across sessions. Use **Forget conversation** in the menu to reset it before a new visitor.

## Technology and costs

| Part | Technology | Cost |
|---|---|---|
| 3D engine | three.js (WebGL 2) with bloom, custom post-effects, reflecting water and PBR | Free, MIT |
| Avatar and lip sync | TalkingHead (MIT) with a ready-made Avaturn avatar. The avatar's licence is for **non-commercial use only** | Free |
| Conversation | Groq `openai/gpt-oss-120b` | Free tier, using your existing Groq keys |
| Speech-to-text | Groq `whisper-large-v3-turbo` | Free tier |
| Voice | Microsoft Edge neural TTS (`en-US-AvaMultilingualNeural`) with word timings for lip sync | Free, no key |

Nothing paid was activated. API keys stay server-side in `.env`, which git ignores; the browser never sees them.

## Known limits

- This is a desktop experience that is built to feel like VR. It is not a real VR headset app.
- The avatar is a generic realistic model shown as a hologram, not a MetaHuman.
- A voice reply takes about 1–2 seconds. It needs internet access to Groq and the Edge voice service.
- Groq free-tier rate limits apply. The server rotates through 5 keys.

## Classmates join from their phones

1. Your PC and the classmates' phones must be on the **same Wi‑Fi**. School Wi‑Fi often blocks this, so a phone hotspot is the safe choice.
2. The first time the server starts, Windows may ask whether to allow Node.js on the network. Choose **Allow** (private network).
3. A **JOIN THE EXHIBITION** panel with a QR code appears at the top right. Classmates scan it, or type the address shown, then enter their first name.
4. Each classmate appears as a **glowing figure with their name** next to you. From the phone they can:
   - type a question, which Iness answers on the big screen by name;
   - wave or send love;
   - vote in the poll.
5. Keys on the PC:

   | Key | Action |
   |---|---|
   | `J` | show or hide the join panel |
   | `O` | open or close the audience poll |
   | `1` `2` `3` | add a raised-hand vote |
   | `Shift` + `1` `2` `3` | remove a raised-hand vote |

Safety:
- Phones can reach **only** the join page and the guest API. The AI, memory, microphone and API keys stay on the PC.
- Each classmate can send at most one message every 6 seconds, of up to 200 characters.
- At most 30 classmates can join.


## Shared world: classmates enter with their own character (laptops)

Each classmate opens the experience on **their own laptop**, picks one of the two holographic characters, and moves around the same world as you, at the same time:

| Character | Look |
|---|---|
| **Aurora** | woman, gold hologram |
| **Atlas** | man, green hologram |

How it works:

1. Everyone must be on the **same Wi‑Fi** as the presenter's PC. A phone hotspot is the safest choice.
2. Start the experience on the presenter's PC as usual: pick your character, type your name, enter.
3. Classmates scan the QR code on the screen and tap **"Enter the 3D world"**. Or they type the address shown under *Laptop* (for example `192.168.1.4:2050/play`).
4. Each classmate types their first name, picks Aurora or Atlas, and presses **Enter the exhibition**.

What classmates can do:

- **Move** with W A S D and the mouse.
- **Talk to Iness** by pressing Enter, typing, and pressing Enter again. She answers them **by name**. Their words appear in a bubble above their character, and she turns toward them.
- **Wave** with G.
- **Cook in the kitchen** with E and a click, just like the presenter: open the fridge, take ingredients, cut, cook, serve.

How the shared world behaves:

- Everyone sees everyone's character, with their name above it. The presenter's name has a ★.
- **One Iness for everybody.** Her mind and voice run on the presenter's PC; her voice plays from the presenter's speakers.
  - On classmates' screens she moves, gestures and moves her lips in sync, with subtitles.
  - Her sound is muted there; it can be raised in the Esc menu.
- **The presenter leads the journey.** When Iness takes the presenter home, everyone travels through the tunnel together.
- Classmates who join late appear wherever the group is.
- If the Wi‑Fi drops, the page reconnects by itself.

Phones still work too, with chat, waves and the poll on `/join`.

**Safety.** Classmates' laptops can only load the 3D pages and the multiplayer channel. The AI, the microphone, the memory and the API keys stay on the presenter's PC.

## Credits for the visitor characters

Both characters come from the open-source [TalkingHead](https://github.com/met4citizen/TalkingHead) project (MIT licence for the code). They are rendered here as holograms.

| Character | File | Source and licence |
|---|---|---|
| **Aurora** | `assets/brunette.glb` | Created at Ready Player Me. Free for non-commercial use under [CC BY‑NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). |
| **Atlas** | `assets/avatarsdk.glb` | Created with Avatar SDK (MetaPerson). Free for non-commercial use. |

This school project is non-commercial. Do not use these characters commercially without the providers' permission.
