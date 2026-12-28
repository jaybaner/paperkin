// Applies Paperkin's settings to the iPhone project that Capacitor generates.
import fs from 'node:fs';
const app = 'ios/App/App/', must = (s, a, b) => { if (!s.includes(a)) throw new Error('Template changed, not found: ' + a); return s.replaceAll(a, b); };
const { version } = JSON.parse(fs.readFileSync('package.json'));
fs.copyFileSync('store/icon-1024.png', app + 'Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
for (const n of ['', '-1', '-2']) fs.copyFileSync('store/launch-2732.png', `${app}Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`);

let plist = fs.readFileSync(app + 'Info.plist', 'utf8');
plist = must(plist, '<string>armv7</string>', '<string>arm64</string>');
plist = plist.replace(/(<key>UISupportedInterfaceOrientations<\/key>\s*<array>\s*<string>UIInterfaceOrientationPortrait<\/string>)[\s\S]*?(\s*<\/array>)/, '$1$2');
plist = must(plist, '<key>LSRequiresIPhoneOS</key>', '<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n\t<key>LSApplicationCategoryType</key>\n\t<string>public.app-category.travel</string>\n\t<key>LSRequiresIPhoneOS</key>');
fs.writeFileSync(app + 'Info.plist', plist);

fs.writeFileSync(app + 'PrivacyInfo.xcprivacy', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>NSPrivacyTracking</key><false/>
<key>NSPrivacyTrackingDomains</key><array/>
<key>NSPrivacyCollectedDataTypes</key><array/>
<key>NSPrivacyAccessedAPITypes</key><array>
<dict><key>NSPrivacyAccessedAPIType</key><string>NSPrivacyAccessedAPICategoryFileTimestamp</string><key>NSPrivacyAccessedAPITypeReasons</key><array><string>C617.1</string></array></dict>
<dict><key>NSPrivacyAccessedAPIType</key><string>NSPrivacyAccessedAPICategoryUserDefaults</string><key>NSPrivacyAccessedAPITypeReasons</key><array><string>CA92.1</string></array></dict>
</array></dict></plist>
`);
const file = 'ios/App/App.xcodeproj/project.pbxproj';
let p = fs.readFileSync(file, 'utf8');
const ref = 'A0BB1D0100000000000000A1', build = 'A0BB1D0100000000000000A2';
p = must(p, '/* Begin PBXBuildFile section */', `/* Begin PBXBuildFile section */\n\t\t${build} /* PrivacyInfo.xcprivacy in Resources */ = {isa = PBXBuildFile; fileRef = ${ref} /* PrivacyInfo.xcprivacy */; };`);
p = must(p, '/* Begin PBXFileReference section */', `/* Begin PBXFileReference section */\n\t\t${ref} /* PrivacyInfo.xcprivacy */ = {isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; };`);
p = must(p, '\t\t\t\t504EC30E1FED79650016851F /* Assets.xcassets */,', `\t\t\t\t504EC30E1FED79650016851F /* Assets.xcassets */,\n\t\t\t\t${ref} /* PrivacyInfo.xcprivacy */,`);
p = must(p, '\t\t\t\t504EC30F1FED79650016851F /* Assets.xcassets in Resources */,', `\t\t\t\t504EC30F1FED79650016851F /* Assets.xcassets in Resources */,\n\t\t\t\t${build} /* PrivacyInfo.xcprivacy in Resources */,`);
p = must(p, 'TARGETED_DEVICE_FAMILY = "1,2";', 'TARGETED_DEVICE_FAMILY = 1;');
p = must(p, 'MARKETING_VERSION = 1.0;', `MARKETING_VERSION = ${version};`);
fs.writeFileSync(file, p);
console.log('iPhone project ready, version', version);
