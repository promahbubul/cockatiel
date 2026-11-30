# Sound effects

All sounds are from [Mixkit](https://mixkit.co/free-sound-effects/) under the
[Mixkit Sound Effects Free License](https://mixkit.co/license/#sfxFree) (free for use in apps; may not be redistributed as standalone sound files).

They were peak-normalized and converted to mono with ffmpeg; timing is unchanged.

| File | Used for | Mixkit sound | ID |
|---|---|---|---|
| `ringtone.mp3` / `ringtone.wav` | Incoming call (in-app loop; `.wav` is the push notification sound for calls) | Marimba ringtone | 1359 |
| `ringback.mp3` | Caller hears this while the other phone rings | Waiting ringtone | 1354 |
| `call-connected.mp3` | The other person joined the call | Software interface start | 2574 |
| `call-ended.mp3` | Call ended / not answered / cancelled | Software interface back | 2575 |
| `call-busy.mp3` | Call declined | Negative tone interface tap | 2569 |
| `message-received.mp3` | New message in the chat that is open | Message pop alert | 2354 |
| `message-sent.mp3` | Your message was delivered to the server | Explainer video pops whoosh light pop | 3005 |
| `notification.mp3` / `notification.wav` | New message in another chat (`.wav` is the push notification sound) | Double little bird chirp | 21 |
| `record-start.mp3` | Voice-note recording started | Cool interface click tone | 2568 |

Playback is handled by `src/services/soundService.ts` and respects the user's
"In-App Sounds" and "Vibrate" settings. Push notification sounds are bundled through the
`expo-notifications` plugin in `app.json` and need a new development build to take effect.
