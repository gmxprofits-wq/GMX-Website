# GMX Studio 8

An independent, local video editor. No login, subscription, watermark or installation required. English auto captions (enabled by default) download a third-party runtime and model. Use a current desktop version of Microsoft Edge or Google Chrome. Keep all the files together after extracting the ZIP.

## Run on Windows

1. Double-click Start.cmd for a dedicated browser window. You can also open index.html directly in Edge or Chrome.
2. To work on the source, choose **File → Open Folder** in VS Code and select the GMX-Studio-V8 folder containing index.html. Press F5 to launch Edge or run `.\Start.cmd` in the integrated PowerShell terminal.
3. Click **Try a sample edit** and press Space. The two landscapes are generated locally. Reload the page to clear the workspace after saving anything you want to keep.

## Code Studio in V8

Click **Code Studio** in the top bar. Solar drift plays automatically the first time. Pick any of six examples. Starter · orbit is the shortest. Edit a color or change the motion, then press **Ctrl+Enter** to run. Pause and drag the scrubber to inspect a frame. Use **Save JS** or Ctrl+S in Code Studio to keep a standalone script. Save scripts before closing the app. Standalone examples are also in the examples folder.

Each script is the body of a single Canvas 2D frame. Draw from scratch using the values below. Do not use a browser animation loop or DOM calls. The random seed used by rand() resets each frame.

| Variable | Meaning |
| --- | --- |
| ctx | Offscreen Canvas 2D context |
| w, h | Current width and height in pixels |
| t, duration | Current time and full length in seconds |
| p | Normalized time, from zero to just below one |
| frame, fps | Zero-based frame number and frames per second |
| TAU, sin, cos | Full turn in radians and trigonometric functions |
| lerp(a,b,p), rand() | Interpolation and repeatable pseudorandom values |

Example code for a moving circle

```js
ctx.fillStyle = "#09152c"
ctx.fillRect(0, 0, w, h)
ctx.beginPath()
ctx.arc(w*(.5+.3*cos(TAU*p)), h/2, h*.09, 0, TAU)
ctx.fillStyle = "#6ffff0"
ctx.fill()
```

- Choose 720, 1080, 1440 or 2160 pixels on the short edge. At 16:9, 2160 means 3840 × 2160. Choose 24, 30 or 60 fps and 0.1 to 120 seconds. Duration rounds to a whole frame. Use dimensions relative to w and h so artwork scales with the resolution.
- **Save WebM** renders a silent VP9 or VP8 file frame by frame. The animation preview is lower resolution. A 4K render may take longer than playback. Use **Frame PNG** for a full-resolution still. Export depends on WebCodecs availability and device memory. Try shorter segments or 1080p if encoding fails.
- **Add clip** puts the render on the main track. **Add layer** places it at the playhead over an existing clip using Screen blend. Draw bright objects on black for overlays. Black blends away. WebM output has no alpha channel. Your code draws an independent animation and does not read the underlying video. Use the Inspector to move, resize or blend it.
- Select the rendered animation in the timeline and choose **Edit code** in the inspector. **Update clip** replaces its render and resets the clip trim to the full rendered length. The .gmx project stores the source with the clip. A reopened project uses cached video without executing the embedded source.
- Use the main Export button for a composite with other footage or sound. That separate exporter still runs in real time at a target of 30 fps. Use Save WebM inside Code Studio for an exact frame count at the chosen rate.
- Only run trusted code. Code Studio uses a dedicated worker inside a sandboxed frame, blocks network requests in the sketch and stops frames that take too long. Avoid huge allocations. The editor does not support external JS modules or HTML.

## Audio and quick editing

### Recording and extracting audio

Open Audio and click Record voice-over. Allow microphone access. Check the input meter, use headphones, then press the red Stop button. V7 writes uncompressed WAV samples directly. It does not need to decode a compressed microphone recording. The microphone is only requested when you press Record. Use Listen to selected track to hear the original sound separately from the mix. This also works without a video on the timeline.

- **Extract from another video** imports only the sound at the playhead. **Detach selected clip audio** extracts a trimmed video clip as a separate track and mutes its original audio after success. Select the video on the timeline first.
- If the normal decoder fails, the app tries to capture browser playback locally. Check **Compatibility mode** to force this path. Keep the window active until the clip finishes. It takes about the duration of the clip and may include minor timing differences. Cancel stops the operation. Playback capture needs a file the browser can play with sound. Silent files, unsupported codecs and protected streams cannot be recovered this way.
- If caption generation is blocking an audio operation, click **Stop captions to edit audio**. The current pass may still finish in the background, and its result is discarded. For future imports, you can disable Caption speech on import.
- Select an audio item and press Save selected audio as WAV for the source selection. Use Export for the edited video mix. A visual clip is required for video export. The center player can play an audio-only timeline. Once a visual is added, it controls the video duration.
- For existing edits use Save project in the old app, then Open project in V7. A new folder uses a separate draft store.

### Fast edits

1. Select the second or a later main clip. Open Transitions and choose **Retro** or **Fast**. Pick 0.15 or 0.30 seconds for quick cuts. Clicking a transition automatically plays a short section around the edit. Replay selected cut repeats this preview.
2. **Apply all** copies the selected transition and duration setting to every cut. **Mix cuts** cycles through the visible choices. Filter by name or star your favorites to control the results. Ctrl+Z reverts the entire batch.
3. Search and star Filters, Animation and Effects too. **Copy selected look to all clips** applies that category from the selected main clip. Favorites stay in the current browser when storage is available.
4. Use Up and Down to jump between visual cuts. The inspector includes one-click speed presets from 0.5× to 3×. New loop choices include Handheld, Slow orbit, Heartbeat and Side bounce. Recheck caption timing after changing speed.
5. For a beat edit, first run Studio tools → Detect beats on your soundtrack, then Cut to beats. Select a later visual and use Fast → Mix cuts. Some looks include bright flashes or rapid motion. Preview before sharing.

## Editor quick start

1. Click **Import media** for the main sequence. Click **Video layer** or **Image layer** to add a picture over the current clip. Drag the picture in the player. Select the numbered Overlays row label to cycle through stacked items. Use the inspector for zoom, blend modes, round masks, flips, opacity and layer order. Overlay audio plays with the main track. Mute it if needed.
2. Open **Studio tools** and search by name. On a visual clip try Freeze frame or Save frame PNG. On a music track use Detect beats, inspect the cyan flags, then Cut to beats. This splits the main sequence without changing its order. Beat detection estimates volume onsets, so it works best on clear percussion. Adjust manually with M to toggle a marker or [ and ] to jump. Use Ctrl+wheel over the timeline to zoom. Drag a main clip onto another to reorder. Split operates on the selected overlay or audio when the playhead is inside it.
3. Under **Quick edits**, click a preset to apply a coordinated look to your own media. Presets change effects, transitions, motion and existing captions. Canvas presets crop the main clips to fill the frame. Use Ctrl+Z to undo.
4. For precise movement, select a visual clip and click **Start keyframes** in the inspector at the first position. Scrub forward and drag the picture or change Zoom. Repeat as needed. Choose a motion curve for the interpolation. Gold diamonds show saved positions. Clear keys removes the path.
5. In **Audio**, start a voice-over and permit microphone access. Use headphones, then press Stop recording. The recording is placed at the starting playhead. The main track controls export length, so lengthen it if needed.

## Sound and portrait tools

- Audio waveforms are decoded from your files. For inputs larger than 64 MB or 15 minutes, select the clip and choose Show waveform manually. Audio analysis and cleanup load the decoded sound into memory. Use shorter files on low-memory PCs.
- **Remove silence** cuts long quiet passages from the selected clip and moves its linked captions. It uses a volume threshold and can cut intentional pauses. Other overlay and audio tracks retain their timing. Recheck sync before export.
- **Voice cleanup**, **Normalize volume**, **Bass boost** and **AI denoise** add a processed mono track and mute the source. Keep the original for undo. **Audio ducking** lowers a selected track when timed captions are active. It needs captions to work.
- **AI cutout** removes the background behind a person. Add a portrait as a video layer over a different main background. **AI blur** softens the background. Both use MediaPipe Selfie Segmentation via jsDelivr and require compatible graphics support. The preview and export use the latest available mask, which may lag during fast motion. Wait for the preview to load before exporting. If unavailable, select Background → Off, or use Green screen or Blue screen on appropriately filmed material. Use Key strength to adjust removal.
- **AI denoise** requests Jitsi RNNoise from jsDelivr. If unavailable the app labels and uses offline Voice cleanup instead. Both AI integrations are experimental. Their live model downloads could not be verified in the build environment. The other studio tools work without model installation.
- V7 uses built-in browser rendering. Export runs in real time. More layers and heavier effects can reduce the frame rate. Try 720p first.

## Recover an edit

**Drafts** stores local copies including original media about every five seconds when changes are detected and the editor is idle between tasks. Drafts depend on browser storage availability. Open the same extracted folder in the same browser profile to recover them. Use Drafts → New project for a fresh edit. Disable automatic storage there if desired. Switch away from a draft to delete it. Use Save project for a separate .gmx backup before moving folders, clearing data or switching computers. Avoid editing the same draft in multiple windows.

## Captions

Before importing, open **Captions → Speech** to choose a model. Balanced is the default on launch. Quality uses more memory and may take several minutes on CPU. Fast uses the smaller V4 model. Initial downloads, including the runtime, are roughly 105 MB for Balanced, 275 MB for Quality, and 65 MB for Fast. For manual recognition turn off Caption speech on import in Media. You can use the editor and import SRT without downloading a speech model.

The editor raises quiet dialogue in a temporary copy and separates passages around long pauses. It preserves your original soundtrack. Models are English only and can mishear speech, particularly singing or speech under music. Click a caption to correct its text. Fix repeated words replaces exact, case-sensitive text across captions. Ctrl+Z undoes the batch. After changing the number of words, karaoke uses even spacing.

Open **Captions → Styles, Motion or Fonts**. Click a miniature to preview the combination above the grid. Choose Selected only for the selected title or caption, or Apply to all for every subtitle. These choices also set defaults for new captions. Styles may specify a display face when Arial is selected. Pick a custom font to override it.

The fonts directory includes 12 Latin WOFF2 families from Fontsource with individual SIL Open Font License files. Keep the directory with the project. The other four choices depend on the fonts available on your computer.

## Quick tour

1. Use **Media** to add a photo or video, then **Audio** to add a soundtrack. Audio starts at the playhead. Press Home in the player (the rewind button) before inserting a song at zero.
2. A single new photo automatically extends to cover longer audio. For an existing project, press **Match audio** to make the last photo end with the audio. This can also shorten it. Use Ctrl+Z to undo. A video cannot stretch beyond its original footage.
3. On the Media row, drag the left edge of a photo left or its right edge right to lengthen it. Drag inward to shorten it. Main clips stay together and later clips shift. Independent audio and overlay tracks keep their own timing. Drag video edges to trim the source. Zoom in if a short clip has no visible handles. After trimming speech or changing playback speed, regenerate the affected captions.
4. Choose **Fit** or press F to see the whole timeline. **Snap** aligns edges near the playhead and clip boundaries. Hold Alt while trimming to temporarily bypass it.
5. The fixed Media, Captions, Overlays and Audio rows keep footage visible. If items overlap, click the numbered row label to cycle through stacks. Select a caption on the timeline or open Captions to edit the text. The player **CC** button temporarily hides captions in the preview only. Captions still appear in exports.
6. Select a main clip and open **Effects**. Try one of 22 effects and adjust Intensity in the inspector. Choose None to remove it. Each main clip has one effect slot, separate from its filter, animation and transition. Use Split to limit an effect to part of a clip. Effects apply before titles and overlays.

## Sound and subtitles

Import a video and press Play to hear its original audio. New clips start at full volume. Preview uses native browser sound. Export uses a separate mixer. Select the clip and use Unmute to restore a muted or zero-volume clip. Saved projects retain their mute settings. If sound is still absent, check Windows volume, browser tab audio and whether the original file plays with sound in Edge. Try a video with AAC or Opus audio if the browser cannot decode it.

Caption speech on import is checked by default for newly imported videos. Uncheck it in Media before importing to skip the model download. Imported speech is processed on your device. Wait for the captions to appear in the Captions panel, then press Play. Click any caption to edit it. Rerunning recognition for a clip replaces its generated captions, including manual changes to those captions. Use Undo to recover them. After moving or trimming a clip, regenerate its captions for the new timing.

## Editing tools

- **Filters** has 35 looks plus Original. Select a video, still or overlay, then choose a look. The preview tiles use sample artwork. Fine-tune color and opacity in the inspector.
- **Transitions** loops mini-previews of all 60 options while the player is paused. Apply one to the second or a later visual clip. Use Cut to remove the effect.
- **Animation** applies entrance motion. Use Animate out and Loop in the inspector for exit and repeating motion. For a two-point pan and zoom, position the clip at its desired destination, choose Save end position, move the playhead back to the clip start, and set the initial position and zoom.
- **Media → Image layer** adds a picture over the current visual. Drag it in the player, or drag the base image elsewhere in the frame. Text can be dragged too. Use Zoom to resize. Drag overlay, caption and audio blocks horizontally to retime them. Click a numbered track name to see overlapping items.
- **Audio → Add song or audio** imports your own files. Use music you have permission to publish. Select a clip and use Mute or Unmute in the timeline toolbar. Audio and video clips have fade controls.
- **Extract from another video** imports its decoded soundtrack without adding its picture. **Detach selected clip audio** copies the trimmed sound into a separate track and mutes the video. **Save selected audio as WAV** saves trimmed source audio before speed, volume and fade adjustments. Decoding depends on browser codecs and available RAM.
- **Captions → Generate English captions** transcribes the selected video or audio in English. Leave the edit unchanged until complete. It uses Transformers.js 3.7.2 from jsDelivr and the ONNX Community timestamped English Whisper models from Hugging Face. The browser runs inference locally. Downloads can recur if the cache is cleared or unavailable. No API key is needed. Recognition can make mistakes, especially with music. Review the text and timing. Short phrases use estimated word boundaries. Karaoke uses those timings when available.
- **Import SRT** works offline and places cues at project timestamps. Click a cue to edit its text or timing. Style and Animation can be applied to all captions. Save SRT exports plain timed captions. Video export includes the visible styling. Repeated SRT import adds new cues, so use Undo before retrying.
- **＋ Text** adds a manual title. Its inspector includes 26 style choices and 25 animation choices including None. Some styles override font or color. Use Clean for custom colors.

## Edit

- Drop files onto the window. Videos and stills append in sequence. Audio starts at the playhead. Click a media tile to reuse it.
- Select a clip and set In and Out in source seconds. For stills, change Duration. Use the toolbar arrows to reorder clips. Drag along the time ruler to scrub, then press S to split the visual track.
- Select the second clip or later, then click a transition. The outgoing frame holds during the entrance. Set its length in the inspector. Audio switches at the cut.
- Choose the project ratio above the preview. Contain shows the entire frame. Cover fills the frame and crops the edges.
- Add text at the playhead. Use Start and Duration for timing. The overlay list at the bottom of the inspector lets you select overlapping audio or text items. The toolbar arrows move an overlay by 0.1 seconds.
- The visual sequence determines the export duration. To extend the end, add a still or lengthen a clip.
- Use Ctrl+Z and Ctrl+Y for edit history, Delete to remove the selection, and the left or right arrow key to step by 1/30 second. Click the ruler to leave an input field first.

## Save and export

**Save project** downloads a new .gmx file with all imported originals, including unused media. Keep that file private if the sources are private. Local drafts are automatic where supported. Save a separate portable backup before closing. Open your own .gmx file with **Open project**.

**Export** plays the edit in real time into a video download. Keep the window visible. WebM is the fallback if MP4 encoding is unavailable. The resolution setting controls the short edge in pixels. For 16:9, 2160 produces 3840 × 2160. Actual frame rate and supported formats depend on the browser and hardware. Try 720 and WebM first if frames drop or encoding fails. Large projects and long recordings can exceed browser memory. Use short projects and check the output before sharing.

The editor has a sequential main track plus video and image overlays, timed text and mixed audio. It does not support automatic object tracking or CapCut project files. Use Open project for earlier GMX files. Keep a separate backup when moving between versions.

## Source

- index.html defines the interface.
- studio.css controls the workspace layout.
- studio.js handles media, timeline state, canvas rendering, audio mixing, project bundles and export.
- timeline.js implements duration handles, snapping, lane controls and clip effects.
- captions.js and captions.css provide previews, correction and typography controls.
- tools.js implements motion, filters, thumbnails, overlays, audio extraction and captions.
- Start.cmd and .vscode/launch.json provide Windows launch options.

- workbench.js adds layers, portraits, keyframes, markers and quick edits.
- audio-tools.js handles waveforms, voice-over and audio processing.
- drafts.js handles browser recovery.

- capture.js records and extracts PCM audio.
- rapid.js and rapid.css add transition renderers, search, favorites and short previews.

- code-studio.js, webm.js, examples.js and code-studio.css implement animation editing, playback and rendering.
