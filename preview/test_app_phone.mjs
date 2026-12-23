// (a throwaway test branch only) the APK built and played on the runner's own Android emulator
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const R = '..'; const run = (c, o = {}) => { console.log('$ ' + c.slice(0, 200)); execSync(c, { stdio: 'inherit', shell: '/bin/bash', ...o }); };
const SDK = process.env.ANDROID_HOME || '/usr/local/lib/android/sdk'; const J17 = process.env.JAVA_HOME_17_X64 || process.env.JAVA_HOME;
const env = { ...process.env, JAVA_HOME: J17, ANDROID_HOME: SDK, PATH: `${J17}/bin:/tmp/gradle-8.14.3/bin:${SDK}/platform-tools:${SDK}/emulator:${SDK}/cmdline-tools/latest/bin:${process.env.PATH}`, ANDROID_AVD_HOME: `${process.env.HOME}/.android/avd` };
let ok = true; const step = (n, f) => { try { f(); console.log('PASS ' + n); } catch (e) { ok = false; console.log('FAIL ' + n + ' ' + String(e.message).slice(0, 300)); throw e; } };
try {
  run('curl -sL https://services.gradle.org/distributions/gradle-8.14.3-bin.zip -o /tmp/g.zip && unzip -qo /tmp/g.zip -d /tmp');
  step('unit tests of the app (gradle testDebugUnitTest)', () => { run('gradle --no-daemon -q testDebugUnitTest', { cwd: R + '/android', env }); run("grep -ho '<testsuite [^>]*' app/build/test-results/testDebugUnitTest/*.xml", { cwd: R + '/android' }); });
  run('node mobile_pack.mjs site ../res/site_phone > /dev/null && node pack_split.mjs ../res/site_phone ../res/split --url-base "https://example.invalid/" | tail -5');
  run('A=../android/app/src/main/assets/site; rm -rf $A; mkdir -p $A; cp -r ../res/split/base/. $A/; find $A -name "*.map" -delete');
  step('the APK builds', () => run('gradle --no-daemon -q assembleDebug -PversionCode=1 && mkdir -p ../out && cp app/build/outputs/apk/debug/app-debug.apk ../out/a.apk && ls -l ../out/a.apk', { cwd: R + '/android', env }));
  run(`echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules; sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm; pip install -q pillow==11.0.0`);
  run('yes | sdkmanager --install "system-images;android-34;google_apis;x86_64" emulator platform-tools > /dev/null; mkdir -p $ANDROID_AVD_HOME; echo no | avdmanager create avd -f -n t -k "system-images;android-34;google_apis;x86_64" -d pixel_6 && printf "hw.ramSize=4096\\nhw.cpu.ncore=4\\ndisk.dataPartition.size=8000M\\n" >> $ANDROID_AVD_HOME/t.avd/config.ini', { env });
  run('(nohup emulator -avd t -no-window -gpu swiftshader_indirect -no-snapshot -noaudio -no-boot-anim -camera-back none > /tmp/emu.log 2>&1 &) ; timeout 600 adb wait-for-device; for i in $(seq 1 180); do [ "$(adb shell getprop sys.boot_completed | tr -d "\\r")" = 1 ] && break; sleep 5; done; adb shell getprop sys.boot_completed', { env });
  run('mkdir -p preview/out/phone; bash android/test/phone_test.sh out/a.apk preview/out/phone', { cwd: R, env });
  if (fs.readFileSync('out/phone/code', 'utf8').trim() !== '0') ok = false;
} catch (e) { ok = false; console.log(String(e.message).slice(0, 500)); try { console.log(execSync('tail -20 /tmp/emu.log').toString()); } catch { /* none */ } }
process.exit(ok ? 0 : 1);
