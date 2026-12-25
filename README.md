# christmas-card-2026

[Open the Sheffield family Christmas card](https://dasheffie.github.io/christmas-card-2026/)

Open the envelope to read our Christmas letter. Tap the red **See our year in photos** ribbon to browse the album. Swipe or use the arrow keys to turn the photos. Tap a photo to see it in full, then use the close button or Escape to return.

## Personalize a link

Add `?to=smith` to the card address to greet the Smith Family. The [Smith Family example](https://dasheffie.github.io/christmas-card-2026/?to=smith) also works with a trailing slash after the name. Use `+` for spaces, as in `?to=de+la+Cruz`. Mixed capitalization such as `?to=McKay` is preserved. The name is visible in the link. For a general greeting, share the original address without `?to=`.

## About the card

The photos and greeting come from the Sheffield family. The winter village, envelope and share image were made for this card. The original instrumental, *A Light in the Window*, begins when you open the envelope. Use the music and snowflake buttons to change the sound and motion. The card honors your device’s reduced motion setting.

The photos are personal family images. Please ask the family before reusing them.

## Development

This is a static site with no build step, third-party scripts or tracking. All assets load from the repository. The font licenses for Great Vibes, Cormorant Garamond and DM Sans are in [assets/fonts](assets/fonts/).

Run `python3 -m http.server 8000` from the repository root. Open [the card](http://localhost:8000/) or [the responsive layout checks](http://localhost:8000/tests/layout.html). The checks use real browser frames to flag overflow, broken images and undersized buttons at phone, tablet and desktop sizes.

Edit the greeting in [index.html](index.html). Photo captions, gestures, music and animation are in [card.js](card.js). Layout and typography are in [card.css](card.css).

GitHub Pages publishes the root of the `gh-pages` branch. After checking a change, push the same tested commit to both branches with `git push origin main main:gh-pages`. If the remote branch has changed, review it before merging.
