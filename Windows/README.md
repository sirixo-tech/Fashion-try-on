# SelfX Windows kiosk

This is the standalone Windows Flutter app, copied from `kiosk` so its desktop
presentation can be changed independently. It uses the same SelfX API, device
pairing, customer flow and bundled content as the kiosk app at the time of the
copy. Changes to either app do not automatically update the other.

## Build

Run from this directory on a Windows machine with the Flutter Windows desktop
toolchain installed:

```powershell
flutter pub get
flutter analyze
flutter build windows --release
```

The complete `build/windows/x64/runner/Release` directory is the distributable
app. Keep its `data` directory and DLLs beside `selfx_kiosk.exe`.

The Windows app uses the `video_player_win` Media Foundation backend for the
bundled and Store-configured idle videos. Supported codecs depend on the Windows
installation. If playback fails, the app shows the bundled still wallpaper.

Windows still uses scripted camera capture rather than Android live-frame
readiness. Live Try-On uses the existing browser stage in Edge WebView2, which
captures the webcam separately after customer consent. The target PC needs the
Microsoft Edge WebView2 Runtime, camera access for desktop apps, and a working
webcam. Test the live processed preview and replay on the installed PC.
