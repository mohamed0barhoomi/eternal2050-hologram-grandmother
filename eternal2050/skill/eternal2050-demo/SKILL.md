---
name: eternal2050-demo
description: Run, present and explain ETERNAL 2050, Mohamed's school project with Iness, a hologram AI grandmother (memorial garden, tunnel journey, home with cooking, multiplayer for classmates). Use when the user asks to start or stop the ETERNAL 2050 server, prepare or rehearse the class demo, needs a speaking script or sentences to say to Iness, wants the list of features or controls, or has a problem during the demo.
---

# ETERNAL 2050: run and present the demo

ETERNAL 2050 is an immersive 3D experience in the browser. The visitor meets **Iness**, an AI hologram of a grandmother who passed away in 2049. She is built from memories and a voice style she agreed to preserve. The project is presented in class in **10 minutes**: problem and evidence, how it works, guided tour, benefits/risks/limits, one audience interaction, then questions.

## 1. Where it lives and how it runs

- Project folder: `C:\Users\medba\OneDrive\Desktop\projet\eternal2050` (Windows PC).
- Stack: Node.js + Express 5 server (`server.js`) on port **2050**, three.js in the browser, TalkingHead hologram with lip-sync, Groq AI (chat model `openai/gpt-oss-120b`, speech-to-text `whisper-large-v3-turbo`), Microsoft Edge neural voice (msedge-tts), WebSocket multiplayer at `/ws`.
- Iness's personality and memories: `persona/iness.json`. Conversation memory: `data/memory.json`. Log: `data/server.log`.

### Start
- Easiest: double-click **`START_ETERNAL_2050.bat`**. It installs dependencies if needed, starts the server, and opens the browser full screen.
- From a terminal (in the project folder):
  ```powershell
  node server.js
  ```
- Check it runs: open `http://localhost:2050/api/health`. It should show the number of Groq keys and the models.

### Stop
- Close the minimized window **"ETERNAL 2050 server"**, or in PowerShell:
  ```powershell
  Get-NetTCPConnection -LocalPort 2050 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess }
  ```

### Addresses
| Who | Address |
|---|---|
| Presenter (the PC) | `http://localhost:2050` |
| Classmate on a laptop (3D, own character) | `http://<PC-LAN-IP>:2050/play` |
| Classmate on a phone (chat, wave, vote) | `http://<PC-LAN-IP>:2050/join` (or scan the QR code, key **J**) |

The server prints the LAN address when it starts. Everyone must be on the same Wi-Fi. Windows Firewall must allow node.exe.

## 2. Security rules (always follow)
- API keys live only in the server's `.env` file (`GROQ_API_KEYS`). **Never** show them, copy them into the browser code, a chat, a skill, or a public repository.
- Classmates' devices can only reach the page files and the guest endpoints. The AI, microphone, voice and memory APIs are local-only.
- Never buy anything or activate a paid plan without Mohamed's explicit approval. Everything currently used is free (Groq free tier, Edge voice, free avatars).
- Ask Mohamed before changing the code; do not commit unless asked.

## 3. Features (what the game can do)
1. **Three scenes:** memorial garden at dusk (Iness materializes from light on the platform) → portal and tunnel journey together → her 2050 apartment (living room, dining table, kitchen, windows over a green city).
2. **Iness, the AI:** speech-to-speech, interruption (talk while she speaks and she stops), lip-sync, blinking, eye contact, gestures, facial moods, memory of names and facts across visits, emotional support, honesty (never invents memories, admits she is an AI reconstruction), actions from conversation (go home, walk to the kitchen, sit, look at things, follow you).
3. **Cooking tomato pasta together:** fridge, cupboards, cutting tomatoes and garlic, filling the pot at the sink, stove, boiling, sauce, serving with basil and parmesan. A recipe panel shows the steps; Iness guides and reacts.
4. **Multiplayer:** classmates join with the QR code and pick a hologram character, **Aurora** (gold) or **Atlas** (green). On a laptop they move in 3D, see everyone, type to Iness, wave and cook together. On a phone their character stands next to Iness on the big screen and they chat, wave and vote. Iness answers each person by name and turns toward them. Everyone travels together.
5. **Presentation tools:** live poll (key **O**): "Would you meet a hologram of a loved one who passed away?", subtitles, an About panel.
6. **Settings (Esc):** voice volume, ambience, microphone and sensitivity, push-to-talk (hold **V**), graphics quality, **"End & forget this conversation"** (erases her memory).

### Controls
| Key | Action |
|---|---|
| W A S D / Shift | Move / run |
| Mouse | Look |
| E | Interact (open, take, put) |
| Click | Cut / stir |
| Enter | Type a message |
| V (hold) | Push-to-talk |
| G | Wave |
| H | Travel home / back to the memorial |
| F | Iness follows / stays |
| J | Show the QR join panel |
| O | Open / close the poll (1 2 3 = count raised hands) |
| Esc | Menu |

## 4. Iness's preserved memories (she only knows these)
- Grew up in Sidi Bou Said, Tunisia, in a white house with blue shutters near the sea.
- Loved jasmine, a small branch behind her ear in summer.
- Primary-school teacher for 35 years, proud of teaching children to read.
- Signature dish: tomato and garlic pasta with basil; couscous on Fridays for the family.
- Favourite saying: "Shwaya shwaya" (little by little).
- Loved Oum Kalthoum's songs, humming while cooking.
- Mint tea with pine nuts every afternoon at four.
- In 2049, before passing away peacefully, she agreed to preserve her memories and voice style.

Ask about anything else (for example "my 10th birthday party") and she will **not** invent it. That shows the honesty design.

## 5. Sentences that trigger activities
- Travel: "Can we go to your home together?" / "Let's go back to the memorial."
- Cooking: "Can we cook your famous tomato pasta together?" / "What should I do next?" / "Where are the tomatoes?"
- Moving: "Come to the window with me." / "Let's go to the table." / "Walk with me." / "Stay here, please."
- Sitting: "Can you sit with me on the sofa?" / "Please stand up."
- Looking: "Look at the stove." / "Look at the city outside."
- Gestures and emotions: "Give me a thumbs up!" / "Wave to my classmates!" / "I passed my exam!" / "I feel sad today." / "I love you."
- Memory: "My name is … and I study …" / "What do you remember about me?"

She understands meaning, so exact words are not needed. Speak clearly in English and wait for her to finish.

## 6. Demo script: Mohamed plays as Iness's old best friend
(🎤 = said to the class while playing, 👵 = said to Iness, 🎮 = action)

**Describe the memorial garden while walking slowly**
🎤 "Welcome to the Eternal Sanctuary, a memorial garden in the year 2050. It's always dusk here, between day and night. Behind the garden is the city of the future. There are pink blossom trees and small glowing lights in the grass, like fireflies. Along the path, each family has a digital memorial of light instead of a stone. At the end is the main memorial with the tree of life: *Forever in our hearts*. This is the memorial of my best friend, Iness, 1951 to 2049. We were friends for more than fifty years. Before she died, she agreed to preserve her memories and her voice. This is the projection platform. When I come close…"
🎮 Step on the platform. 🎤 "…she appears as a hologram made of light."

**Talk at the memorial**
1. 👵 "Hello Iness, my dear friend. It's me, Mohamed, your old best friend."
2. 👵 "Do you remember our town, Sidi Bou Said?"
3. 👵 "Do you still love jasmine?"
4. 👵 "Do you remember our mint tea every afternoon at four?"
5. 👵 "Do you remember the day we went to the beach together in 1975?" (she will not invent it)
6. 👵 "Are you really Iness?" (she says she is an AI reconstruction)
7. 👵 "I really missed our talks, my friend."
8. 👵 "Iness, can we go to your home together?"

**Journey** 🎤 "A portal of light opens, and we travel together through the tunnel of memory."

**Describe the home** 🎤 "This is Iness's home in 2050. Big windows over a green city, the living room, the dining table where her family ate, and the kitchen she loved so much."

**Talk at home**
9. 👵 "Your home is beautiful, Iness."
10. 👵 "You were a teacher for 35 years. Why did you love teaching?"
11. 👵 "What does 'shwaya shwaya' mean to you?"
12. 👵 "Do you still sing Oum Kalthoum when you cook?"
13. 👵 "Let's cook your famous tomato pasta together, like old times!"
🎮 Fridge (E) → tomato (E) → board (E) → knife → cut (click ×4).
14. 👵 "What should I do next, chef?"
15. 👵 While she talks: "Wait, Iness…" (shows interruption)
16. 👵 "Say hello to the students here!" 🎮 Press **J**, classmates join and type questions. Press **O** for the poll.
17. 👵 "What do you remember about me now?"
18. 👵 "Goodbye, my dear friend. I'll come back for our mint tea."

(Grandchild version: replace "old best friend" with "your grandson", say "Grandma", and "Do you remember my 10th birthday party?" for the honesty test.)

## 7. Ready answers for the teacher's questions
| Question | Answer |
|---|---|
| Isn't this unhealthy? | It is designed to help people say goodbye, not replace the person. She always says she is an AI; a real service would limit visits and work with grief psychologists. |
| What if the AI says something wrong? | Her rules forbid inventing memories; she asks the family instead. She only knows preserved memories. |
| Who owns the data? | The family. The person consents before death. The data and API keys stay on the server. |
| How much does it cost? | The prototype uses free services: Groq free tier, a free Edge voice, free avatars. |
| Why a hologram? | A hologram is clearly not a real body, so it reminds you this is a memory, not the real person. |

Benefits: helps say goodbye, keeps family memories and culture, brings families together. Risks: emotional dependence, refusing to move on, privacy, consent of the deceased. Limits: needs internet, small delays, a reconstruction is not the real person.

## 8. Before class checklist
1. Start the server (`START_ETERNAL_2050.bat`) and check `/api/health`.
2. Rehearse once, then Esc → **"End & forget this conversation"** for a fresh start.
3. Use a headset if possible so she does not hear her own voice. In a noisy room, tick "Push-to-talk only" and hold **V**, or press **Enter** and type.
4. Press **Ctrl+F5** in the presenter window after any restart.

## 9. Troubleshooting
| Problem | Fix |
|---|---|
| Page does not load | Server stopped: run `START_ETERNAL_2050.bat`, then Ctrl+F5. |
| Classmates cannot connect | Same Wi-Fi? Use the LAN IP the server printed, not `localhost`. Allow node.exe in Windows Firewall. |
| Phone skips the character choice | Reload `/join`; tap **Change** to pick Aurora or Atlas. |
| She answers random noise ("you", "hmm") | Close any other open ETERNAL window; use push-to-talk. |
| Another window became the presenter | Close the extra `localhost:2050` window; the remaining one becomes presenter again. |
| She does not hear you | Press Enter and type; check the microphone in Esc. |
| AI errors | Read `data/server.log` (lines starting `[stt]`, `[world]`, `[guest]`). The Groq free tier may be rate-limited: wait a minute. |
