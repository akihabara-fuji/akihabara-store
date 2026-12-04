#!/usr/bin/env bash
# Deploy toko heyaipeople.site (situs statis) dari repo akihabara-store, folder heyaipeople/dist.
# Hanya menyalin file ke root situs heyaipeople.site. Tidak menyentuh bot atau layanan lain.
# Backup penuh root lama + rollback otomatis kalau cek gagal.
set -euo pipefail
C="${1:?pakai: update-heyaipeople.sh <commit>}"
DOM=heyaipeople.site
CONF=$(grep -ls "server_name[^;]*$DOM" /etc/nginx/sites-enabled/* | head -1 || true)
[ -n "$CONF" ] || { echo "GAGAL: server block $DOM tidak ketemu"; exit 1; }
ROOT=$(awk -v d="$DOM" '/server_name/ && index($0,d){f=1} f && /^[[:space:]]*root[[:space:]]/{gsub(/;/,"",$2); print $2; exit}' "$CONF")
if [ -z "$ROOT" ] || [ ! -d "$ROOT" ]; then echo "GAGAL: root statis tidak ketemu di $CONF (mungkin proxy). Isi config:"; grep -n "server_name\|root\|proxy_pass\|location" "$CONF"; exit 1; fi
echo "Config: $CONF  Root: $ROOT"
TS=$(date +%Y%m%d-%H%M%S); BK=/root/heyaipeople-backup-$TS.tgz
tar czf "$BK" -C "$ROOT" .
OWN=$(stat -c %U:%G "$ROOT")
TMP=$(mktemp -d)
rollback(){ echo "ROLLBACK dari $BK"; find "$ROOT" -mindepth 1 -delete; tar xzf "$BK" -C "$ROOT"; chown -R "$OWN" "$ROOT"; }
trap 'echo "GAGAL di baris $LINENO: $BASH_COMMAND"; rollback; rm -rf "$TMP"' ERR
curl -fsSL "https://codeload.github.com/akihabara-fuji/akihabara-store/tar.gz/$C" | tar xz -C "$TMP" --wildcards '*/heyaipeople/dist/*' --strip-components=3
[ -f "$TMP/index.html" ] && [ -f "$TMP/sitemap.xml" ]
OLDMAP=$(mktemp); cp -a "$ROOT/sitemap.xml" "$OLDMAP" 2>/dev/null || true
cp -a "$TMP/." "$ROOT/"
# pertahankan entri blog dari sitemap lama (blog dikelola hp-admin)
python3 - "$OLDMAP" "$ROOT/sitemap.xml" <<'PY'
import re,sys
old=open(sys.argv[1]).read() if __import__('os').path.getsize(sys.argv[1]) else ''
new=open(sys.argv[2]).read()
keep=[u for u in re.findall(r'<url>[\s\S]*?</url>',old) if '/blog' in u]
open(sys.argv[2],'w').write(new.replace('</urlset>','\n'.join(keep)+'\n</urlset>'))
print('blog di sitemap:',len(keep))
PY
rm -f "$OLDMAP"
chown -R "$OWN" "$ROOT"
rm -rf "$TMP"
c(){ curl -s -o /dev/null -w '%{http_code}' --resolve "$DOM:443:127.0.0.1" "https://$DOM$1"; }
for u in / /packs/low-poly-medieval-village-props/ /packs/low-poly-autumn-forest-kit/ /packs/low-poly-dungeon-props/ /free-pack/ /license/ /sitemap.xml /robots.txt /style.css /downloads/heyaipeople-free-low-poly-starter-pack.zip /img/low-poly-dungeon-props/og.jpg; do
  s=$(c "$u"); echo "$u $s"; [ "$s" = 200 ]
done
curl -s --resolve "$DOM:443:127.0.0.1" "https://$DOM/" | grep -q "Low poly game assets for indie devs"
trap - ERR
echo "SELESAI. Toko $C aktif di https://$DOM"
echo "Rollback: find $ROOT -mindepth 1 -delete; tar xzf $BK -C $ROOT; chown -R $OWN $ROOT"
