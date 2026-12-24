#!/bin/bash
# Opens the simulator build on an iPhone and an iPad, on the newest and the oldest iOS this Mac has, and fails if the app closes by itself.
# Why: Apple rejected 1.5 (build 70) on Dec 22, 2026 because it crashed on opening, and until then the build was only compiled, never opened.
# Use: tools/ios-launch-test.sh <path to App.app> <folder for pictures and crash reports>
APP="$1"; OUT="$2"; ID=com.hermitagehousechicago.app; mkdir -p "$OUT"; bad=0
# A simulator command can hang on GitHub's Macs: stop it after the given seconds, so one stuck phone does not hold up the rest
lim() { perl -e 'alarm shift; exec @ARGV' "$@"; }
# A small copy of a picture goes in the log, so the screen can be looked at without downloading anything
shrink() {
  sips -Z 700 -s format jpeg -s formatOptions 45 "$OUT/$1.png" --out "$OUT/$1.jpg" > /dev/null 2>&1
  [ -s "$OUT/$1.jpg" ] && { echo "PICTURE $1"; base64 -b 3000 -i "$OUT/$1.jpg"; echo "PICTURE END"; }
}
# LOOK="index:never shallwe:never" also opens those screens with the sample stay, in a copy of the app with that contentInset setting. Pictures only, no pass or fail.
look() {
  for w in $LOOK; do
    page="${w%%:*}"; inset="${w##*:}"; c="$OUT/../look-$page-$inset"; t="$tag-look-$page-$inset"
    rm -rf "$c"; mkdir -p "$c"; cp -R "$APP" "$c/App.app"
    python3 - "$c/App.app" "$page" "$inset" <<'PY'
import glob, json, sys
app, page, inset = sys.argv[1:]
# A small label with the numbers the page sees: space kept for the clock, scroll position, seconds since the page loaded
label = '''<div id="lt-p" style="position:fixed;top:0;height:env(safe-area-inset-top)"></div><script>(function(){var t=Date.now(),d=document.createElement('div');d.style.cssText='position:fixed;left:8px;top:45%;z-index:99999;background:#000;color:#0f0;font:700 15px monospace;padding:6px';document.body.appendChild(d);var first=null;function f(){var v=window.visualViewport||{},q=[document.getElementById('lt-p').offsetHeight,Math.round(scrollY),Math.round(v.offsetTop||0),innerHeight,screen.height].join(' ');if(!first)first=q;d.innerHTML='top scroll vv inner screen<br>kept '+getComputedStyle(document.body).paddingTop+' '+(document.documentElement.style.cssText||'')+'<br>first '+first+'<br>now '+q+'<br>'+Math.round((Date.now()-t)/1000)+'s'}f();setInterval(f,1000)})()</script></body>'''
for f in glob.glob(app + '/public/*.html'):
    h = open(f).read()
    if h.count('</body>') == 1: open(f, 'w').write(h.replace('</body>', label))
f = app + '/capacitor.config.json'; d = json.load(open(f)); d['ios']['contentInset'] = inset; json.dump(d, open(f, 'w'))
if page != 'signin':
    f = app + '/public/signin.html'; h = open(f).read()
    js = "<script>localStorage.setItem('demo','1');kvSet('stay',JSON.stringify({id:'demo',t:'demo'})).then(function(){location.replace('%s.html')})</script></body>" % page
    assert h.count('</body>') == 1; open(f, 'w').write(h.replace('</body>', js))
PY
    lim 60 xcrun simctl uninstall "$1" "$ID" < /dev/null
    lim 180 xcrun simctl install "$1" "$c/App.app" < /dev/null; lim 120 xcrun simctl launch "$1" "$ID" < /dev/null
    for n in 25 60; do sleep $((n == 25 ? 25 : 35)); lim 60 xcrun simctl io "$1" screenshot "$OUT/$t-$n.png" < /dev/null > /dev/null 2>&1; shrink "$t-$n"; done
  done
}
# GitHub's xcode-27 Macs get stuck opening simulators with their default Xcode; use the 27.2 simulator tools there (the app itself is still built with the default one)
X="$(ls -d /Applications/Xcode_27.2*.app 2>/dev/null | head -1)"; [ -n "$X" ] && export DEVELOPER_DIR="$X/Contents/Developer"
echo "simulator tools: ${DEVELOPER_DIR:-default}, $(date -u +%H:%M:%S)"
lim 120 xcrun simctl list runtimes | tee "$OUT/runtimes.txt"
lim 60 xcrun simctl runtime list 2>&1 | head -40
lim 120 xcrun simctl list devices available -j > "$OUT/devices.json"
python3 - "$OUT/devices.json" > "$OUT/picks.txt" <<'PY'
import json, os, re, sys
d = json.load(open(sys.argv[1]))['devices']; rt = []
for k, v in d.items():
    m = re.search(r'iOS-(\d+)-(\d+)', k)
    if m and v: rt.append(((int(m[1]), int(m[2])), v))
rt.sort(key=lambda x: x[0])
rt = [x for x in rt if any(y['name'].startswith('iPad') for y in x[1])]
for ver, v in ([rt[-1], rt[0]] if len(rt) > 1 and os.environ.get('ONLY_NEWEST') != 'true' else rt[-1:]):
    for kind in ('iPhone', 'iPad'):
        c = [x for x in v if x['name'].startswith(kind)]
        if c: print('%d.%d|%s|%s' % (*ver, c[0]['name'], c[0]['udid']))
PY
[ -s "$OUT/picks.txt" ] || { echo "::error::No simulator found"; exit 1; }
while IFS='|' read -r ver name id; do
  tag="$(echo "$ver $name" | tr -cs 'A-Za-z0-9.\n' '-')"
  echo "== iOS $ver, $name, $(date -u +%H:%M:%S)"
  if ! lim 420 xcrun simctl bootstatus "$id" -b < /dev/null > /dev/null && { echo "did not start, trying once more"; lim 60 xcrun simctl shutdown "$id" < /dev/null; ! lim 420 xcrun simctl bootstatus "$id" -b < /dev/null > /dev/null; }; then echo "::error::NOT TESTED on iOS $ver, $name: the simulator did not start in two tries"; bad=1; lim 30 xcrun simctl shutdown "$id" < /dev/null; continue; fi
  # A slow Mac can miss the first try. If the launch never went through, say so: that is not a crash
  up=no
  for try in 1 2; do
    lim 300 xcrun simctl install "$id" "$APP" < /dev/null || echo "install did not finish, try $try"
    lim 240 xcrun simctl launch --stdout="$OUT/$tag.out.txt" --stderr="$OUT/$tag.err.txt" "$id" "$ID" < /dev/null && { up=yes; break; }
    echo "launch did not finish, try $try"
  done
  [ "$up" = yes ] || { echo "::error::NOT TESTED on iOS $ver, $name: the app could not be started by the Mac"; bad=1; lim 60 xcrun simctl shutdown "$id" < /dev/null; continue; }
  sleep 25
  lim 60 xcrun simctl io "$id" screenshot "$OUT/$tag.png" < /dev/null > /dev/null 2>&1
  shrink "$tag"
  [ -s "$OUT/$tag.jpg" ] || echo "::warning::no picture was taken"
  if lim 60 xcrun simctl spawn "$id" launchctl list < /dev/null | grep -q "$ID"; then echo "still open after 25 seconds: PASS"
  else echo "::error::The app closed by itself on iOS $ver, $name"; bad=1; fi
  grep -hiE "UIScene|assert|terminating|fatal" "$OUT/$tag.err.txt" "$OUT/$tag.out.txt" | head -5
  [ -n "$LOOK" ] && look "$id"
  lim 60 xcrun simctl shutdown "$id" < /dev/null
done < "$OUT/picks.txt"
for f in ~/Library/Logs/DiagnosticReports/App-*.ips; do
  [ -f "$f" ] || continue; cp "$f" "$OUT/"; echo "-- crash report $(basename "$f")"; grep -A6 -E '"termination"|"exception"|"asi"|"lastExceptionBacktrace"' "$f" | cut -c1-600 | head -30
done
exit $bad
