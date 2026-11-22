# bower

This is a spec for a minimal application (interface undecided) designed to help partially automate the creation of youtube music playlist videos.

It's name comes from the (bowerbird)[https://en.wikipedia.org/wiki/Bowerbird], which collects and arranges colourful objects to attract a mate.

The general idea being:
- Get a collections of songs with a theme
  - Potentially sourced from pre existing playlists (source undecided, soundcloud?)
    - Data model needs to include popularity so that we can configure it to weight popular songs higher
  - Downloaded MP3s
- Put them together to make a playlist
  - FFMPEG
  - Configured length
  - System for choosing songs that transition well or creating transitions
- Add some visuals
  - Could just be a still image
  - Repeating video/gif
  - Collage / video collage
  - Time visuals to music
- Upload to youtube
  - Manual acceptance or autotmated on a cron
- Potentially leave the surface area open for an agent to be involved in these steps
  - E.g: Agent chooses name of playlist or agent chooses songs based of name

## Stack

We are going to use:
- Bun
- Typescript
- TurboRepo
- Oxlint (with my standard rule for no single line if statements, must use curly) 
- Prettier


