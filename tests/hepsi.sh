#!/bin/sh
# Bütün testleri sırayla çalıştırır. Kullanım: sh tests/hepsi.sh
cd "$(dirname "$0")" || exit 1
fail=0
for f in *.test.js; do
  r=$(node "$f" 2>&1 | grep -E '^ok [0-9]+ bad [0-9]+' | tail -1)
  echo "$f: $r"
  case "$r" in *"bad 0"*) ;; *) fail=1 ;; esac
done
exit $fail
