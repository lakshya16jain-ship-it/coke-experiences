// Adds the camera and microphone permissions the live DrinkNN check needs to the native projects.
// Run after `npx cap add android` / `npx cap add ios`: npm run cap:permissions
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const man = 'android/app/src/main/AndroidManifest.xml';
if (existsSync(man)) {
  let x = readFileSync(man, 'utf8');
  for (const p of ['CAMERA', 'RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS']) {
    const line = `<uses-permission android:name="android.permission.${p}" />`;
    if (!x.includes(line)) x = x.replace('</manifest>', `    ${line}\n</manifest>`);
  }
  writeFileSync(man, x); console.log('Android permissions added');
}
const plist = 'ios/App/App/Info.plist';
if (existsSync(plist)) {
  let x = readFileSync(plist, 'utf8');
  const keys = {
    NSCameraUsageDescription: 'Firsts uses the camera to check that you opened a Coca-Cola for this week’s First. The video stays on your phone.',
    NSMicrophoneUsageDescription: 'Firsts listens for the sound of the can opening during the check. Audio stays on your phone.',
    NSLocationWhenInUseUsageDescription: 'Firsts shows this week’s First and Coke Spots near you.'
  };
  for (const [k, v] of Object.entries(keys)) if (!x.includes(k)) x = x.replace('<dict>', `<dict>\n\t<key>${k}</key>\n\t<string>${v}</string>`);
  writeFileSync(plist, x); console.log('iOS usage descriptions added');
}
