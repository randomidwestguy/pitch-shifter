# Pitch Shifter for Mac

Change the pitch, key and speed of audio files, play several together, see what the vocals are saying with an English translation, and save one file or the mix. Everything runs on your own Mac.

## Install

1. On the **Releases** page, download `Pitch-Shifter-Apple-Silicon.dmg` (M1 chip or later) or `Pitch-Shifter-Intel.dmg` (older Macs). Apple menu > About This Mac shows which you have.
2. Open it and drag Pitch Shifter into Applications.
3. Open the app. The first time, macOS blocks it because it isn't registered with Apple. Click **Done**, go to System Settings > Privacy & Security, scroll down and click **Open Anyway**.

## What are they saying?

Select a file and click **What are they saying?** The first time, the app downloads the Whisper speech model (about 640 MB, unpacked to about 375 MB) and keeps it, so later runs work offline. It always listens to the original audio, not the pitch-shifted version, and shows each line in its language with the English translation underneath.

## Shortcuts

| Keys | Action |
|---|---|
| Left and right arrows | Pitch down or up a semitone |
| Space | Play or pause |
| Cmd O | Add files |
| Cmd S | Save the selected file |
| Shift Cmd S | Save the mix |
| Cmd 0 | Reset pitch and speed |
| Shift Cmd Delete | Clear all files |

## Make the downloads (for the owner)

1. In GitHub Desktop, choose **File > Add Local Repository**, pick this folder and accept the offer to create a repository.
2. Click **Publish repository**. Untick "Keep this code private" if you want anyone to be able to download the app.
3. On github.com, open the repository's **Actions** tab, choose **Build and release**, then **Run workflow**.
4. When it finishes, open **Releases**. The new version is a draft only you can see. Download it and try it, then click the pencil and **Publish release**.

For a new version, raise `version` in `package.json`, push, and run the workflow again.

To try it from the code with Node.js installed: `npm install`, then `npm start`. The logo is `build/icon.png`, and the installer window artwork is `build/background.png` and `build/background@2x.png`.

## Credits

MP3 encoding by [lamejs](https://github.com/zhuker/lamejs) (LGPL). Speech recognition by OpenAI's Whisper (MIT) through [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache 2.0). Figtree typeface (SIL Open Font License).
