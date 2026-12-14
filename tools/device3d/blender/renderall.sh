cd /home/claude/bl
mkdir -p out2
KEYS="$(for l in luna aero vista dorfic grunge session chrome; do for d in solid clear hybrid; do echo $l-$d; done; done) $(for d in gloss clear hybrid; do for c in teal grape berry lime tangerine smoke ice xpblue; do echo $d-$c; done; done)"
for k in $KEYS; do
  [ -f out2/$k-chain.png ] && continue
  case $k in *clear*|*hybrid*) S=160;; *) S=128;; esac
  timeout 900 bin/python nibblo2.py "{\"key\":\"$k\",\"out\":\"out2/$k\",\"spp\":$S}" > out2/$k.log 2>&1
  grep -q "^done" out2/$k.log && echo "ok $k $(date +%T)" || echo "FAIL $k"
done
echo ALLDONE
