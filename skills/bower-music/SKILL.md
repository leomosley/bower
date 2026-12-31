---
name: bower-music
description: Time a bower edit to music. Use when cuts, motion or effects should follow a song or its beat, or when a song in a bower project is swapped for one with another length or tempo.
---

# Music in bower

## Find the beats

`song_beats` returns the tempo and the time of every beat, counted from the start of the song file. To place a beat on the timeline, use the values of the song's clip:

```
timeline time = start + (beat - mediaStart) / rate
```

Skip beats that fall before `start` or after `start + duration`.

## Cut on beats

- Pick the cuts from the list of beats. Do not work them out from the tempo, because the error grows over a song.
- A cut on every beat is tiring. Every 2, 4 or 8 beats suits most footage. Save faster cuts for the loud parts.
- End each clip exactly where the next one starts, so no empty frame shows between them.
- Send all the cuts in one `change_edit`, so the person can undo them together.

## Move with the music

Use a music value when something should react all the way through, and keys when it should happen once.

- Small ranges look best. For a clip's `scale`, `{"music":"beat","from":1,"to":1.06}` is a clear pulse.
- `bass` suits scale and shake, `treble` suits grain and colour split, and `level` suits glow and brightness.
- Leave most clips still. If everything pulses, nothing stands out.

## After a song is swapped

`replace_media` keeps the clip's start and duration, so the edit still fits the old song.

1. Before the swap, run `song_beats` and note which beat each cut lands on, counting from the first beat.
2. Swap the song, then run `song_beats` again.
3. Move each cut to the same numbered beat of the new song. Change `start` and `duration` together, and scale the `time` of any keys to match the new duration.
4. If the new song is shorter, end the picture and the song together. If it is longer, extend the last clip or repeat the pattern, whichever the person asked for.
5. Set `fadeOut` on the song if it now stops in the middle of a phrase.

If the song has no clear beat, `beats` can be empty or uneven. Say so, and cut on what is in the picture instead.
