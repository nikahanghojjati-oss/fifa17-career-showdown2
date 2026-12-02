/* THE CHRONICLE · Volume 28 (Team G, r100 / 3.0.0): "Phoenix", Nik's name for 3.0 (2026-11-24 02:54 UTC: a Showdown that
   can't break; 02:55 UTC: Phoenix is ironman, no one can break it fairly during normal gameplay); players see only the
   one-second phoenix rise (Nik 2026-11-24 15:35 UTC); recovery work, sign-in remembered, Turning Points; the eleven
   clubhouses and Nik's only-the-new-paintings rule; hero faces; POS1M, the Gate lanes and Fable's final round with its fixes;
   no Rules change, no mixed versions, the rollback line; 3.0.0 going live (dateless until it ships). Written 30 November 2026
   from gameplay/r100. Loaded by volume28.js. Builder: gameplay/r100/threads/bump/v28.py (project files), or edit this JSON
   directly. 3.1.0 (r101) has its own Volume 29 (volume29-data.js). */
window.CHRONICLE_VOLUME28={
 "capturedAt": "2026-11-30T16:00:00Z",
 "part": {
  "id": "phoenix",
  "title": "Phoenix",
  "dek": "The twenty-fourth to the thirtieth of November. Nik names 3.0.0 Phoenix, a Showdown that can’t break under any fair circumstance of normal play. Eleven clubhouses, only in their new paintings, and a game attacked fairly until it holds.",
  "image": "home.webp"
 },
 "chapters": [
  {
   "id": "r100-phoenix",
   "number": 224,
   "part": "phoenix",
   "title": "Phoenix",
   "dek": "The night before 2.12.0 goes live, Nik gives the next release a name and a law. A Showdown that can’t break: not under any fair circumstance of normal play.",
   "tags": [
    "3.0.0",
    "Phoenix",
    "Nik",
    "Ironman"
   ],
   "blocks": [
    {
     "type": "p",
     "text": "Late on the twenty-third of November, Boston time, with 2.12.0 packed and waiting for the morning, Nik sent the studio a word it had not heard from him before. Phoenix. A Showdown that can’t break."
    },
    {
     "type": "p",
     "text": "He did not mean it as a slogan. He meant it as a rule for everything that came after. We don’t break, he wrote, under any circumstances. And he said how it would be proven: by red teams, Sol and Fable, aggressive and penetrative, breaking into the game fairly, until the game was bug free, smooth and efficient. A minute later he made the bar exact. Phoenix is ironman. No one can break it fairly during normal gameplay."
    },
    {
     "type": "p",
     "text": "Fairly is the word the rest of this volume hangs on. The game is a private Showdown between two friends, so nobody is attacking it. What breaks a game like this is ordinary life: a phone that dies in a pocket in the middle of a season, a tab the browser throws away to save memory, a train going into a tunnel just as Daniel taps CONFIRM, a phone swapped for a new one halfway through a Showdown. Every one of those is normal play. Phoenix says none of them may cost a manager a pick, a guess, a point or a screen."
    },
    {
     "type": "p",
     "text": "Three point oh is the number for it. Nik wanted the version to justify itself, and he wanted it to be the release that ended this run: everything he asked for in it lands in it, nothing slides to a 3.0.1."
    },
    {
     "type": "p",
     "text": "The players were meant to see almost none of it. That was Nik’s call too, on the morning of the twenty-fourth, when the first designs for showing the work on screen came back. Keep it in the background, he said. Play stays fluid: no new confirms, no extra taps, no words about checking. What survived on screen is one second long. When a phone that was reloaded, or closed and opened again, finds its live Showdown and picks it back up, a small gold phoenix rises once over the status line, and is gone."
    },
    {
     "type": "p",
     "text": "That second is the whole visible feature. Everything else in this volume is about why the second is true."
    }
   ],
   "sources": [
    {
     "branch": "gameplay/r100",
     "ref": "230a2a08054313da961e642f5999d11f20715ab6",
     "path": "Pull request #1581",
     "label": "PR #1581: Phoenix Rebirth: the one-second gold phoenix on a resumed Showdown",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1581",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "b7d2bacdaedd37b37f183ac89956a0c8cf63969a",
     "path": "Pull request #1590",
     "label": "PR #1590: a swapped phone lands on the step the shared record says",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1590",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "4929e7e003bcc2479a9144cbc23e010973d7fc2b",
     "path": "Pull request #1592",
     "label": "PR #1592: one shared tap memory: a lost tap lands by itself after a reload",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1592",
     "kind": "pull-request"
    }
   ],
   "words": 370,
   "minutes": 1
  },
  {
   "id": "r100-every-way-a-phone-dies",
   "number": 225,
   "part": "phoenix",
   "title": "Every way a phone can die",
   "dek": "The studio lists the ordinary ways a Showdown could be lost, and closes them one at a time: the swapped phone, the lost tap, the jumping clock, the listener that goes quiet, the tunnel.",
   "tags": [
    "3.0.0",
    "Phoenix",
    "Recovery",
    "Sign-in"
   ],
   "blocks": [
    {
     "type": "p",
     "text": "The work began as a list, and the list began with the worst case. Daniel’s phone dies in the middle of a season and he picks up a different one. What does the new phone know? Before 3.0, it knew what its own storage told it, and a brand-new phone’s storage tells it nothing. Now a swapped phone lands on the step the shared record says, the one both phones have agreed happened, not the step an old phone happened to be showing when it died."
    },
    {
     "type": "p",
     "text": "Then the tap that never arrives. A manager taps, the page reloads before the tap reaches Firebase, and the tap is gone; he either taps again, or worse, does not know that he must. 3.0 keeps one shared tap memory. A tap lost to a reload is remembered, and it lands by itself, once, when the page comes back. The Prime Pack got its own version of the same promise: one tap spends one guess, even when the answer is lost on the way back."
    },
    {
     "type": "p",
     "text": "Some of the list was stranger. A phone whose clock jumps in the middle of a Showdown is measured again before the game trusts it. A listener that goes quiet, still connected on paper but no longer hearing anything, is rebuilt within seconds instead of waiting for good. A phone swapped right after the last CONFIRM of the final season opens on the Showdown Champion, not on Home, and the loading screen holds while it decides. A reload’s resume never takes a manager off a screen he opened himself."
    },
    {
     "type": "p",
     "text": "The tunnel got its fix as well. A JOIN tapped as the network drops keeps Home, and lands once when the network is back. And JOIN itself got faster on the way: the joining phone now wakes from the wait listener instead of polling for news, and the measured join went from seven point nine seconds to two, with the same number of reads."
    },
    {
     "type": "p",
     "text": "One change Nik asked for in plain words: the phone remembers sign-in. A phone that has signed in once stays signed in, and SIGN OUT in Settings ends it on that device. It sounds small. On a phone that is closed and opened a dozen times in an evening, it is the difference between a game and a login screen."
    },
    {
     "type": "p",
     "text": "The last thing the players will notice is on the very last screen. Final Winner now carries the Showdown’s Turning Points: the three moments that decided it, read only from the seasons both managers confirmed. A Showdown that ends level is told as level. It never names a winner of a draw, because there is no tiebreak anywhere in this game."
    }
   ],
   "sources": [
    {
     "branch": "gameplay/r100",
     "ref": "b7d2bacdaedd37b37f183ac89956a0c8cf63969a",
     "path": "Pull request #1590",
     "label": "PR #1590: a swapped phone lands on the step the shared record says",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1590",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "4929e7e003bcc2479a9144cbc23e010973d7fc2b",
     "path": "Pull request #1592",
     "label": "PR #1592: one shared tap memory: a lost tap lands by itself after a reload",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1592",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "51a22c1b62b1e04f7ae4a7b9e7bebe1ca2397c80",
     "path": "Pull request #1586",
     "label": "PR #1586: a phone clock that jumps mid-Showdown is measured again",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1586",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "2cfef0311491765d44cb7f6667c2b0ee87b57381",
     "path": "Pull request #1582",
     "label": "PR #1582: a dead wait listener is rebuilt within seconds",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1582",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "043d9ef4ab10b6cdc1860e0d171f3110991e9bcb",
     "path": "Pull request #1583",
     "label": "PR #1583: one Prime Pack tap spends one guess",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1583",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "ef88ec03420015504b07c0542dcfaf9d124d4215",
     "path": "Pull request #1617",
     "label": "PR #1617: a phone swapped after the last CONFIRM opens on the Showdown Champion",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1617",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "87e1dac8d5173d3b1d6e4f2d35bacaebae896c52",
     "path": "Pull request #1658",
     "label": "PR #1658: a reload's resume never takes a manager off a screen he opened",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1658",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "ae8e2302502c3298be6a44921358292df21944ad",
     "path": "Pull request #1591",
     "label": "PR #1591: a JOIN tap the network cut lands once when the network is back",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1591",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "4b4afef9ba33c31413610b0901a79ecc7fd78d65",
     "path": "Pull request #1620",
     "label": "PR #1620: JOIN wakes from the wait listener: 7.9 s to 2.0 s",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1620",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "8776431db12dde924cb81dacd66a985dc15dc63f",
     "path": "Pull request #1599",
     "label": "PR #1599: phones remember sign-in; SIGN OUT in Settings ends it",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1599",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "5a8c17fb9086654681b064c1d20652683a61e4f9",
     "path": "Pull request #1576",
     "label": "PR #1576: Turning Points on Final Winner",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1576",
     "kind": "pull-request"
    }
   ],
   "words": 445,
   "minutes": 2
  },
  {
   "id": "r100-eleven-rooms",
   "number": 226,
   "part": "phoenix",
   "title": "Eleven rooms",
   "dek": "The four clubhouses of 2.12.0 are repainted, renamed and joined by seven more, each a precious stone. Nik makes one rule very important: only the new paintings, ever again.",
   "tags": [
    "3.0.0",
    "Clubhouse",
    "Nik’s rule",
    "Faces"
   ],
   "blocks": [
    {
     "type": "p",
     "text": "2.12.0 gave the clubhouse four finishes, and within a day Nik wanted them to be more than recolours. Every room was painted again. The palest of the four took the name Platinum, in every word a player reads. The shining black took the name Black Steel. The soft black, after a round of pictures, became Graphite: graphite and satin titanium, the finish Nik picked on the evening of the twenty-fourth."
    },
    {
     "type": "p",
     "text": "Then he made a rule and called it very important. The game, and every board the studio shows him, must hold only the new paintings, for every clubhouse, every quality and every device. The game must never be able to load the old ones again. The sign-in lounge behind the sign-in and error screens was repainted for each clubhouse by hand, so that even the first screen of a cold start is in the new finish."
    },
    {
     "type": "p",
     "text": "After that the clubhouses multiplied. Seven new ones were built one at a time, each finished before the next began: Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola and Turquoise. Viola is a palace at Persepolis in Calacatta Viola marble. Turquoise took the place of a stone that did not make it. On the twenty-eighth Nik held 3.0 for all of them, and so the release waited until the eleventh room was done."
    },
    {
     "type": "p",
     "text": "Eleven clubhouses, then, in Settings: Wooden, Platinum, Black Steel, Graphite, Ruby, Emerald, Lapis, Rose Quartz, Amethyst, Viola and Turquoise. Each phone or laptop keeps its own, and none of it is ever written to Firebase, so they add no reads and no writes."
    },
    {
     "type": "p",
     "text": "Daniel and Nik are painted into most of those rooms, and their faces were looked at again while the rooms changed around them. Nik’s face is leaner on Legacy in every clubhouse. On the Squad screen both faces come from Nik’s own pictures. The League Roulette keeps both managers’ hair. Each fix has to arrive in every clubhouse, so the studio built a check that rebuilds every hero room and proves, byte for byte, that each one carries every face fix."
    },
    {
     "type": "p",
     "text": "The very important rule had a last door to close: the phone itself. A phone that played 2.12.0 has the old rooms in its own picture store, under the same names the new paintings use, and a cache in between can still be holding them. In 3.0 a picture the phone has not kept yet is asked for at this release’s own address and checked with the server, so neither the phone’s nor anyone else’s cache can hand back an old room. In the release test a phone looked at every one of the two hundred and twenty pictures 3.0 repainted under an old name, while it was still on 2.12.0, and then took the update. On 3.0 it got all two hundred and twenty in their new paintings, and not one old one."
    },
    {
     "type": "p",
     "text": "The music grew too, to seventy-one songs, still streamed one at a time and never stored."
    }
   ],
   "sources": [
    {
     "branch": "gameplay/r100",
     "ref": "b9249359b1cc935d99177072778bf26997ce6367",
     "path": "Pull request #1607",
     "label": "PR #1607: Platinum, the clubhouse’s name in every word a player reads",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1607",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "8e784584ae7779ce8ca5a93596451f0e70afec52",
     "path": "Pull request #1623",
     "label": "PR #1623: only the new rooms load; Black Steel and Graphite",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1623",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "d43a8f3d5b87b23b87304b8b91d35f9e373edc83",
     "path": "Pull request #1618",
     "label": "PR #1618: Graphite in graphite and satin titanium",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1618",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "85f7671b9333b9868c7bddfbc222bc097c6cbd80",
     "path": "Pull request #1632",
     "label": "PR #1632: each clubhouse's own sign-in lounge",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1632",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "dd70fc7a3ea2397e3f7a0899c6141f26f8a46ee7",
     "path": "Pull request #1637",
     "label": "PR #1637: the Ruby Clubhouse",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1637",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "785f78d48ffd4d0ebb79df80776fe016565e0dde",
     "path": "Pull request #1638",
     "label": "PR #1638: the Emerald Clubhouse",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1638",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "212333a1b6106a8c2f5cc47d1c2c7fb8bb9b328f",
     "path": "Pull request #1640",
     "label": "PR #1640: the Lapis Clubhouse",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1640",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "5d85b9905e637942a958896d9d457b82d6778a47",
     "path": "Pull request #1663",
     "label": "PR #1663: the Rose Quartz Clubhouse",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1663",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "3051083fd7a40a1ad93074a7c1aedbf456fbfa70",
     "path": "Pull request #1664",
     "label": "PR #1664: the Amethyst Clubhouse",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1664",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "8d35c67b49f38975a1cbac65957c6f27f4078efc",
     "path": "Pull request #1667",
     "label": "PR #1667: the Viola Clubhouse: a Persepolis palace in Calacatta Viola marble",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1667",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "c62b429fe966f92d8e4d0b8b0964f84508b255c1",
     "path": "Pull request #1665",
     "label": "PR #1665: the Turquoise Clubhouse",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1665",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "f70976fc789eb1a27472dff454b566d1aa7a611f",
     "path": "Pull request #1677",
     "label": "PR #1677: the service worker never keeps an old room",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1677",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "709d5c90a1ab625dd602ad7516916ade25b1d287",
     "path": "Pull request #1669",
     "label": "PR #1669: every clubhouse carries every hero face fix, byte for byte",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1669",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "347f462cca5ca99d4448a8bdee378afee7a5d2a8",
     "path": "Pull request #1639",
     "label": "PR #1639: Legacy heroes: Nik with the leaner face",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1639",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "c18847c8aace008c88a3df0d2899d766f9283ad5",
     "path": "Pull request #1661",
     "label": "PR #1661: Squad faces from Nik's pictures",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1661",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "03511acd7adbf34e0d7291799ac166530303f359",
     "path": "Pull request #1619",
     "label": "PR #1619: the 3.0 tracklist: 71 songs",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1619",
     "kind": "pull-request"
    }
   ],
   "words": 492,
   "minutes": 2
  },
  {
   "id": "r100-the-proof",
   "number": 227,
   "part": "phoenix",
   "title": "Breaking it fairly",
   "dek": "A release that promises not to break has to be attacked. The Showdown Gate grows four lanes, a proof engine plays twenty thousand Showdowns on every change, and Fable gets one last, fair try.",
   "tags": [
    "3.0.0",
    "Proof",
    "Fable",
    "Showdown Gate"
   ],
   "blocks": [
    {
     "type": "p",
     "text": "Phoenix could not be proven by saying so. Nik had asked for the game to be broken fairly, and on the night he named it he asked for more than red teams. He asked for an engine that would try to break the game a million times, fairly, and get smarter at it."
    },
    {
     "type": "p",
     "text": "The studio built it and called it POS1M. Its first ring plays seeded Showdowns through the game’s real code against a harsh stand-in for Firebase, and checks fourteen laws as it goes: one commit per season, never changed once accepted; no phone ever acts for the other manager; nothing private shows early; equal totals are a draw; a repeated tap counts once; from every state there is a fair way to the end. Its makers planted twenty-three bugs in the code to see whether it would catch them. The second ring plays the same stories against the Firebase emulator under the real composed Rules, and compares the two. The third measures time and Firebase reads and writes per season and per step, against 2.12.0. It is an engine that tries hard; it is not a mind, and the studio does not claim it is one."
    },
    {
     "type": "p",
     "text": "Every change to 3.0 then had to pass it. The Showdown Gate, the one check every pull request must clear, grew four lanes in this release: the Ironman matrix, which kills tabs and swaps phones at every step of a real two-phone Showdown; POS1M, twenty thousand stories on every pull request across three shards; POS1M’s second ring; and the real 3D League Roulette with WebGL on."
    },
    {
     "type": "p",
     "text": "Two cuts to Firebase came out of the measuring, with nothing changed on screen: the season-commit re-reads stand down on quiet screens, and the Transfer War keeps the private documents it has already locked. Fewer reads per season means more seasons a day inside the free tier."
    },
    {
     "type": "p",
     "text": "Then the last fair try. On the RC, Fable ran its final round, eight packets, each one an area of the game read by a model asked to break it fairly. What it found was real and narrow, and every finding is fixed in 3.0. An unread season count can no longer open Career Start on a resume. One failed read no longer ends the backstop that rescues a stuck season commit. Chamber Men sends never hang, never step back and keep their clock. The end of a Showdown is clean from every screen it can be reached from. The loading cover runs on the steady clock. LOCK bars a shot man whose spin mark lost its outcome. Pairing and sign-in were tightened on the phone alone. And on Nik’s JOIN, Select League is covered from its very first frame."
    },
    {
     "type": "p",
     "text": "Fable then checked its own fixes, in four short packets Nik runs himself. The merge waits for those answers."
    }
   ],
   "sources": [
    {
     "branch": "gameplay/r100",
     "ref": "f223f2ed42aef89ed5bf514f6145e2bd7328233f",
     "path": "Pull request #1574",
     "label": "PR #1574: L7 Ironman lane in the Showdown Gate",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1574",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "3d683132b2dd6997554d7fd9ef991c292cb9f314",
     "path": "Pull request #1578",
     "label": "PR #1578: POS1M Ring 1: seeded stories, 14 laws, 23 planted bugs",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1578",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "5523edb39ce4a22193e86314c9773a3a709d5aa2",
     "path": "Pull request #1587",
     "label": "PR #1587: L8 POS1M lane: 20,000 stories per pull request",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1587",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "f3eb4605d00e3a0ec12502776d8ac72a622f6375",
     "path": "Pull request #1593",
     "label": "PR #1593: POS1M Ring 2: stand-in against the emulator under the composed Rules",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1593",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "ead44786e2df0ea105bb42328d47160fbc670338",
     "path": "Pull request #1595",
     "label": "PR #1595: POS1M Ring 3: time and Firebase budgets per season and per step",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1595",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "c8c1cf882d9d476be2a4e4ec2a3c550304182afc",
     "path": "Pull request #1635",
     "label": "PR #1635: L10: the real 3D League Roulette with WebGL on",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1635",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "225c8877d2c67f3161902a616df059d127ac416b",
     "path": "Pull request #1671",
     "label": "PR #1671: Fable FR2-01: an unread season count never opens Career Start",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1671",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "c7ba78da321930e854a96ed2b87a19c71e6b7b0e",
     "path": "Pull request #1672",
     "label": "PR #1672: Fable FR1-01: the season-commit backstop survives one failed read",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1672",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "c04b365833837a313c0cfbbb206bc2a03eddf73a",
     "path": "Pull request #1673",
     "label": "PR #1673: Fable FR7: Chamber Men sends never hang",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1673",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "3291ef33a29453cd903f6a62b461a1e37ee3f14d",
     "path": "Pull request #1674",
     "label": "PR #1674: Fable FR4: the end of a Showdown",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1674",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "7571c2c348bf22cec95c28493a33a903cf8b0b24",
     "path": "Pull request #1675",
     "label": "PR #1675: Fable FR8: holds on the steady clock",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1675",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "ce11bd651c0d7537338c6196b0c1571c70f790bc",
     "path": "Pull request #1676",
     "label": "PR #1676: Fable FR6-03: LOCK bars a shot man whose spin mark lost its outcome",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1676",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "c67d57cf793bfaf949124f28953ff45b41b82da3",
     "path": "Pull request #1678",
     "label": "PR #1678: Fable FR3: pairing and sign-in",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1678",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "1497165f0f99cb4917154a97f8cffbbecafb32e5",
     "path": "Pull request #1608",
     "label": "PR #1608: read cut A: season-commit re-reads stand down on quiet screens",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1608",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "0781bb18c69b9a3500beb97b6fb6605ae148aae8",
     "path": "Pull request #1611",
     "label": "PR #1611: read cut B: the Transfer War trusts a healthy wait listener",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1611",
     "kind": "pull-request"
    }
   ],
   "words": 470,
   "minutes": 2
  },
  {
   "id": "r100-live",
   "number": 228,
   "part": "phoenix",
   "title": "Both footers, one last time",
   "dek": "No Rules change, no mixed versions, an honest line about rollback, and a footer that has to say v3.0.0 on both phones. Then 3.0.0 goes live.",
   "tags": [
    "3.0.0",
    "Release",
    "Rules",
    "Rollback"
   ],
   "blocks": [
    {
     "type": "p",
     "text": "3.0.0 changes no Firestore Rules. The Rules the release branch composes are, byte for byte, the ones 2.12.0 deploys, so the release goes out the usual way, with no Rules step ahead of it."
    },
    {
     "type": "p",
     "text": "It costs less, too. In the release’s own three-season test, played by both managers on two browsers against the Firebase emulator, 3.0.0 billed 2,718 reads against 2.12.0’s 3,029, with exactly the same 206 writes, about a hundred reads a season saved. The clubhouses add nothing: they never touch Firebase."
    },
    {
     "type": "p",
     "text": "The game has not launched yet, and until Nik says it has, nothing in it carries the past along. No old save is migrated and no Showdown in progress is carried over. The one finished Showdown in History, Arsenal against Burnley, stays exactly as it was played. So the release asks for one thing before the first Showdown: both phones show v3.0.0 in the footer, and the Chromebook too. On the iPhone, the game goes on the Home Screen and opens from there."
    },
    {
     "type": "p",
     "text": "The release note says, in plain words, what a rollback would do. There is no button for it in the game. If the studio ever sent the phones back to 2.12.0, they would be running the old game, with the old paintings that game carries. A phone in Platinum, Black Steel or Graphite would show that clubhouse as 2.12.0 painted it. A phone in Ruby, or in any of the six other new rooms, would show Wooden, because 2.12.0 has never heard of them; its pick stays on the phone, and Ruby comes back on the first frame once 3.0 does. Taking 3.0 again leaves not one old picture behind."
    },
    {
     "type": "p",
     "text": "None of this is physical proof. The score the game has earned was earned on an earlier build, and these pages do not add to it. Phoenix has been proven on test browsers, thousands of times. Its real proof is two phones, Daniel’s and Nik’s, and a Showdown that does not break."
    },
    {
     "type": "p",
     "text": "Then Nik gives the word, and 3.0.0 goes live."
    }
   ],
   "sources": [
    {
     "branch": "claude-gameplay/r100-bump",
     "ref": "d5f89552f9e0100ea128cb4e1b79c1a5df0c640b",
     "path": "Pull request #1681",
     "label": "PR #1681: the 3.0.0 version bump, release record and Volume 28",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1681",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "f70976fc789eb1a27472dff454b566d1aa7a611f",
     "path": "Pull request #1677",
     "label": "PR #1677: the service worker never keeps an old room",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1677",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "1497165f0f99cb4917154a97f8cffbbecafb32e5",
     "path": "Pull request #1608",
     "label": "PR #1608: read cut A: season-commit re-reads stand down on quiet screens",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1608",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r100",
     "ref": "0781bb18c69b9a3500beb97b6fb6605ae148aae8",
     "path": "Pull request #1611",
     "label": "PR #1611: read cut B: the Transfer War trusts a healthy wait listener",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1611",
     "kind": "pull-request"
    }
   ],
   "words": 337,
   "minutes": 1
  }
 ],
 "wordCount": 2114
};
