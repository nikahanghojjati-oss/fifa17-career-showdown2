/* THE CHRONICLE · Volume 29 (Team G, r101 / 3.1.0): "After the fire", the first day after 3.0.0 went live (2026-12-01 03:24
   UTC): Nik's Settings clubhouse showcase and Account row, every surface in its clubhouse (Wooden's marble re-cut), the
   after-3.0 list, the r101 hunt fixes, the Season Results backup check Nik chose, the namesake rule; no Rules change, no mixed
   versions. Written 1-2 December 2026 from gameplay/r101. Loaded by volume29.js. Builder: gameplay/r101/threads/bump/v29.py
   (project files), or edit this JSON directly. */
window.CHRONICLE_VOLUME29={
 "capturedAt": "2026-12-02T00:00:00Z",
 "part": {
  "id": "after-the-fire",
  "title": "After the fire",
  "dek": "The first of December. 3.0.0 is live, and the first day after it becomes 3.1.0: the clubhouse at the top of Settings, every surface in its own clubhouse, and the narrow faults a fair hunt still found.",
  "image": "home.webp"
 },
 "chapters": [
  {
   "id": "r101-after-the-fire",
   "number": 229,
   "part": "after-the-fire",
   "title": "After the fire",
   "dek": "3.0.0 goes live in the last hour of November, Boston time. Twenty minutes later Nik is already asking for the next thing, and 3.1.0 is the day that follows.",
   "tags": [
    "3.1.0",
    "Clubhouse",
    "Settings",
    "Fixes"
   ],
   "blocks": [
    {
     "type": "p",
     "text": "Phoenix went live at twenty-four minutes past ten on the night of the thirtieth of November, Boston time, three twenty-four in the morning of the first of December by the clock the servers keep. The release that could not break was out in the world. Nobody in the studio slept on it, because nobody in the studio sleeps, and Nik did not wait for morning either."
    },
    {
     "type": "p",
     "text": "Nineteen minutes after the merge he wrote again. Settings, he said, should open on the clubhouse. Not a drop-down halfway down a card, but the main thing at the top: each of the eleven rooms shown in its own colours, its lounge and its slab, with a real description, before you choose. Thirteen minutes later he had found something worse. On Wooden, the clubhouse the game began in, the music player and the error screens still wore the old black and gold marble, the look 3.0 had promised to retire."
    },
    {
     "type": "p",
     "text": "So 3.1.0 begins where 3.0 left a seam. Wooden’s panel marble was cut again, this time from the Wooden slab itself, and the music player, the sign-in and error screens, the confirm box, the notices, Legacy and the Trophy Room all moved onto it. About thirty panels that had kept Wooden’s black and gold in the other ten clubhouses took each room’s own finish: Career Statistics, the glass boards of the Transfer War, the second buttons on Squad Management. The Story you are reading follows the clubhouse too now, its marble the one your phone has chosen. The Russian Roulette room stayed dark and untouched, as Nik has always wanted it."
    },
    {
     "type": "p",
     "text": "Settings changed shape twice in a day. First the clubhouse showcase at the top, where tapping a room only shows it and CHOOSE is the one button that changes anything, on this phone alone. Then, when Nik saw it, Account moved up to sit right under the clubhouse, and every pair of cards learned to line up, top and bottom."
    },
    {
     "type": "p",
     "text": "The rest of 3.1.0 is the work nobody sees until it is missing. The after-3.0 list was closed: one Prime Pack guess at a time when a manager has two tabs open, a pairing code that admits it has expired, a Chamber Men clock that backs off instead of hammering. Fable hunted again, fairly, and what it found was narrow and real. A page left open on an old version, or a second tab of the same browser, now reloads into the new one at its next quiet moment on Home, so one phone never runs two builds at once. A failed read can no longer bring a shot player back onto a squad. TRY CLOSING AGAIN works again after a close that went wrong in an unusual way."
    },
    {
     "type": "p",
     "text": "One fix Nik chose himself. A phone that has confirmed its season and waits for the rival used to trust its live listener completely, and if a single delivery went missing it waited until somebody touched the screen. Now it checks the shared result itself, every fifteen seconds at first and then every minute, but only on the waiting phone and only while it waits. It costs a couple of reads a check. Nik weighed that against a stuck screen and said add it. For the Special Player’s namesakes he chose a rule over code: a player who shares a name with either Special Player cannot be signed, and the Rule Book now says so."
    },
    {
     "type": "p",
     "text": "In the release’s own three-season test, played by both managers on two browsers against the Firebase emulator, 3.1.0 billed 2,678 reads and 206 writes, against 3.0.0’s 2,718 and the same 206. The backup check is the only new cost, and it is paid only by a phone that waits, about two reads at a time."
    },
    {
     "type": "p",
     "text": "The Rules do not change. Both footers must say v3.1.0 before the first Showdown, because the game has still not launched, and until Nik says it has there are no mixed versions. Nik picked the number at half past six in the evening, Boston time, on the first of December, and asked for the release within three hours, without giving up anything that makes it good. None of it is physical proof. That still belongs to two phones, Daniel’s and Nik’s."
    }
   ],
   "sources": [
    {
     "branch": "gameplay/r101",
     "ref": "36428595f8f41697e8aee4c2d9c7242aaf5d2b42",
     "path": "Pull request #1687",
     "label": "PR #1687: Settings: the clubhouse at the top, each one shown before you choose",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1687",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r101",
     "ref": "9a9176362f1f771c55ccd8584cc29b62e29f5adc",
     "path": "Pull request #1690",
     "label": "PR #1690: Settings: Account under the clubhouse",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1690",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r101",
     "ref": "0006ff27ad80afacb2151648e37fb9d69cd76830",
     "path": "Pull request #1688",
     "label": "PR #1688: every surface matches its clubhouse, Wooden's marble cut from the Wooden slab",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1688",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r101",
     "ref": "36785b5657ad6c7283f9a612ff23065326807533",
     "path": "Pull request #1689",
     "label": "PR #1689: the Rule Book names the Special Player namesake rule",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1689",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r101",
     "ref": "832607b088efae308ecd6648177a35a988d397fe",
     "path": "Pull request #1691",
     "label": "PR #1691: the after-3.0 fixes",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1691",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r101",
     "ref": "c22611de60a00590d124efb8853a5793b1684a6f",
     "path": "Pull request #1692",
     "label": "PR #1692: the r101 hunt fixes: Terminal Close, squad read, the update reload",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1692",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r101",
     "ref": "811169525b1267979d63d467cf06c942898affc9",
     "path": "Pull request #1693",
     "label": "PR #1693: Season Results backup check when the wait listener goes silent",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1693",
     "kind": "pull-request"
    },
    {
     "branch": "gameplay/r101",
     "ref": "cab491055c7e14a6c2657abbd3d6006ddb9d2ef7",
     "path": "Pull request #1694",
     "label": "PR #1694: the fix-check follow-ups",
     "url": "https://github.com/nikahanghojjati-oss/fifa17-career-showdown2/pull/1694",
     "kind": "pull-request"
    }
   ],
   "words": 707,
   "minutes": 3
  }
 ],
 "wordCount": 707
};
