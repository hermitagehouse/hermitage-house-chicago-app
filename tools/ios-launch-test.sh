#!/bin/bash
# Opens the simulator build on an iPhone and an iPad, on the newest and the oldest iOS this Mac has, and fails if the app closes by itself.
# Why: Apple rejected 1.5 (build 70) on Dec 22, 2026 because it crashed on opening, and until then the build was only compiled, never opened.
# Use: tools/ios-launch-test.sh <path to App.app> <folder for pictures and crash reports>
APP="$1"; OUT="$2"; ID=com.hermitagehousechicago.app; mkdir -p "$OUT"; bad=0
xcrun simctl list runtimes | tee "$OUT/runtimes.txt"
xcrun simctl list devices available -j > "$OUT/devices.json"
python3 - "$OUT/devices.json" > "$OUT/picks.txt" <<'PY'
import json, re, sys
d = json.load(open(sys.argv[1]))['devices']; rt = []
for k, v in d.items():
    m = re.search(r'iOS-(\d+)-(\d+)', k)
    if m and v: rt.append(((int(m[1]), int(m[2])), v))
rt.sort(key=lambda x: x[0])
for ver, v in ([rt[-1], rt[0]] if len(rt) > 1 else rt):
    for kind in ('iPhone', 'iPad'):
        c = [x for x in v if x['name'].startswith(kind)]
        if c: print('%d.%d|%s|%s' % (*ver, c[0]['name'], c[0]['udid']))
PY
[ -s "$OUT/picks.txt" ] || { echo "::error::No simulator found"; exit 1; }
while IFS='|' read -r ver name id; do
  tag="$(echo "$ver $name" | tr -cs 'A-Za-z0-9.\n' '-')"
  echo "== iOS $ver, $name"
  xcrun simctl bootstatus "$id" -b < /dev/null > /dev/null
  xcrun simctl install "$id" "$APP" < /dev/null
  xcrun simctl launch --stdout="$OUT/$tag.out.txt" --stderr="$OUT/$tag.err.txt" "$id" "$ID" < /dev/null
  sleep 25
  xcrun simctl io "$id" screenshot "$OUT/$tag.png" < /dev/null > /dev/null 2>&1
  if xcrun simctl spawn "$id" launchctl list < /dev/null | grep -q "$ID"; then echo "still open after 25 seconds: PASS"
  else echo "::error::The app closed by itself on iOS $ver, $name"; bad=1; fi
  grep -hiE "UIScene|assert|terminating|fatal" "$OUT/$tag.err.txt" "$OUT/$tag.out.txt" | head -5
  xcrun simctl shutdown "$id" < /dev/null
done < "$OUT/picks.txt"
for f in ~/Library/Logs/DiagnosticReports/App-*.ips; do
  [ -f "$f" ] || continue; cp "$f" "$OUT/"; echo "-- crash report $(basename "$f")"; grep -A6 -E '"termination"|"exception"|"asi"|"lastExceptionBacktrace"' "$f" | cut -c1-600 | head -30
done
exit $bad
