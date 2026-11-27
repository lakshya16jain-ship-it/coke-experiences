// Adds the camera, microphone, location and photo-saving permissions to the native projects.
// Run after `npx cap add android` / `npx cap add ios`: npm run cap:permissions
// Re-running updates existing iOS descriptions, so App Store text always matches what the app does.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const man = 'android/app/src/main/AndroidManifest.xml';
if (existsSync(man)) {
  let x = readFileSync(man, 'utf8');
  for (const p of ['CAMERA', 'RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS', 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']) {
    const line = `<uses-permission android:name="android.permission.${p}" />`;
    if (!x.includes(line)) x = x.replace('</manifest>', `    ${line}\n</manifest>`);
  }
  writeFileSync(man, x); console.log('Android permissions added');
}
const plist = 'ios/App/App/Info.plist';
if (existsSync(plist)) {
  let x = readFileSync(plist, 'utf8');
  const keys = {
    NSCameraUsageDescription: 'Coca-Cola Experiences uses the camera for your weekly First selfie and to film an optional DrinkNN video of you enjoying a Coke. Photos and clips you submit are sent to our verification service, which uses Google Gemini.',
    NSMicrophoneUsageDescription: 'Coca-Cola Experiences records sound with your optional DrinkNN video. It is sent with the clip to our verification service and never posted.',
    NSLocationWhenInUseUsageDescription: 'Coca-Cola Experiences shows where you are on the map when you tap the location button.',
    NSPhotoLibraryAddUsageDescription: 'Coca-Cola Experiences saves your recap videos and story cards to your photo library when you ask it to.'
  };
  const escape = v => v.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  for (const [k, v] of Object.entries(keys)) {
    const entry = new RegExp(`<key>${k}</key>\\s*<string>[\\s\\S]*?</string>`);
    const value = `<key>${k}</key>\n\t<string>${escape(v)}</string>`;
    x = entry.test(x) ? x.replace(entry, value) : x.replace('<dict>', `<dict>\n\t${value}`);
  }
  writeFileSync(plist, x); console.log('iOS usage descriptions set');
}
