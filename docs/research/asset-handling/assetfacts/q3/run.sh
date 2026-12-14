# $1 = entry, $2 = json cfg
sed -i '' -E "s#/src/[a-z-]+\.ts#/src/$1#" index.html
echo "export default { json: $2, build: { minify: true } }" > vite.config.ts
rm -rf dist; ../node_modules/.bin/vite build >/dev/null 2>&1 </dev/null || { echo "$1 $2 BUILD FAIL"; exit; }
f=$(ls dist/assets/*.js)
printf '%-16s %-38s js=%6s ALPHAVAL=%s BRAVOVAL=%s JSON.parse=%s\n' "$1" "$2" $(wc -c < $f) $(grep -o ALPHAVAL $f </dev/null | wc -l) $(grep -o BRAVOVAL $f </dev/null| wc -l) $(grep -o 'JSON.parse' $f </dev/null| wc -l)
