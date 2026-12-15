// Phones play in landscape, like most mobile 3D games.
// - Installed to the home screen (manifest: fullscreen + landscape), Android opens it in landscape.
// - In an Android Chrome tab, tapping Start goes fullscreen and turns the screen to landscape
//   (works with auto-rotate on or off, no permission prompt).
// - Anywhere that can't (e.g. iPhone Safari), an upright phone shows the game turned sideways
//   with CSS instead (see game/viewport.js), so it is always played in landscape.
const canFullscreen = () => typeof document !== 'undefined' && !!document.documentElement.requestFullscreen

export function goLandscape() {
  const lock = () => screen.orientation?.lock?.('landscape').catch(() => { /* not available: the CSS turn covers it */ })
  if (document.fullscreenElement || !canFullscreen()) { lock(); return }
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(lock, () => { /* fullscreen is optional */ })
}
