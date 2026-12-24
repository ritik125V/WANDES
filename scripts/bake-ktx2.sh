#!/bin/sh
# Ground textures -> KTX2 arrays that stay compressed on the graphics chip (a quarter of the memory).
#   KTX=/path/to/bin/ktx scripts/bake-ktx2.sh      (KTX-Software 4.4, https://github.com/KhronosGroup/KTX-Software)
# Colour as ETC1S (small file), normals and roughness as UASTC (finer). Both run at once: about a minute.
set -e
cd "$(dirname "$0")/.."; KTX=${KTX:-ktx}; T=$(mktemp -d); O=public/assets
python3 -I scripts/pack_textures.py assets_src "$O" "$T"
A="--layers 6 --generate-mipmap --mipmap-wrap wrap"
"$KTX" create --format R8G8B8_SRGB --assign-tf srgb $A --threads 6 --encode basis-lz --qlevel 255 --clevel 2 "$T"/albedo?.png "$O/terrain_albedo.ktx2" & p1=$!
"$KTX" create --format R8G8B8_UNORM --assign-tf linear $A --threads 6 --encode uastc --uastc-quality 1 --uastc-rdo --uastc-rdo-l 1.25 --zstd 19 "$T"/nrh?.png "$O/terrain_nrh.ktx2" & p2=$!
wait $p1; wait $p2
rm -r "$T"; ls -la "$O"/terrain_*.ktx2
