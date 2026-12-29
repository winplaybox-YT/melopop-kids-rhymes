#!/usr/bin/env bash
# Download the Kokoro model (the release that reports phoneme timings) into assets/models.
set -euo pipefail
cd "$(dirname "$0")/assets"
mkdir -p models && cd models
base=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1
for file in kokoro-v1.0.onnx voices-v1.0.bin; do
  [ -f "$file" ] || { curl -fL --retry 5 -o "$file.part" "$base/$file" && mv "$file.part" "$file"; }
done
sha256sum -c ../models.sha256
