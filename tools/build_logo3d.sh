#!/bin/sh
# Compila el logo 3D (three.js incluido) a assets/js/logo3d.js usando el three.js instalado en shorts3d
cd "$(dirname "$0")/.."
NODE_PATH="C:/Users/User/shorts3d/node_modules" "C:/Users/User/shorts3d/node_modules/.bin/esbuild" tools/logo3d.src.js --bundle --minify --format=iife --target=es2020 --legal-comments=none --outfile=assets/js/logo3d.js
