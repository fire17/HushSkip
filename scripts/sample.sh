#!/bin/sh
# Silent-by-design test clip. Its real HTMLMediaElement.muted flag is inspected.
ffmpeg -loglevel error -y -f lavfi -i 'sine=frequency=220:duration=8:sample_rate=44100' \
 -filter_complex '[0:a]asplit[a][b];[b]showwaves=s=640x300:mode=cline:rate=24:colors=0xccfc83:scale=sqrt,format=yuv420p[v];[a]volume=0[aud]' \
 -map '[v]' -map '[aud]' -c:v libvpx-vp9 -crf 36 -b:v 0 -threads 3 -speed 5 -c:a libopus extension/sample.webm
