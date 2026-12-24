# Afterhours Closet

Spin a circular rack of five printed tees and three pairs of jeans. Pick a piece to bring it forward, then watch the fabric settle back onto the rail. The denim has more damping than the cotton, so the two fabrics respond differently to the same swipe.

![Afterhours Closet showing the Velocity racing tee between a wave-print tee and stonewashed jeans](preview.png)

## Try it

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Rotate the rack | Drag sideways, scroll, or tap a chevron | Left or right arrow |
| Center another garment | Tap the garment beside the center piece | Left or right arrow |
| Inspect the front piece | Tap it or its name | Enter or Space with the rack focused |
| Return to the rack | Tap the enlarged piece | Escape |
| Move the fabric | Drag up or down on a garment | |

## Run locally

Use a local HTTP server so the browser can load the JavaScript modules. The app has no build step or runtime dependencies.

Open the project folder in VS Code and use **Live Server** on `index.html`. Alternatively, with Python 3 installed, run this command from the project folder in Windows PowerShell.

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

On macOS or Linux, use `python3` in place of `py`. Open [localhost:8000](http://localhost:8000/) and press Ctrl+C in the terminal to stop the server.

## Host on GitHub Pages

1. Put `index.html`, the JavaScript files, `assets/`, `preview.png`, and this README at the repository root.
2. Commit the files to `main`.
3. In the repository, go to **Settings → Pages** and choose **Deploy from a branch**.
4. Select **main** and **/ (root)**, then save. Use the URL shown on the Pages screen when the deployment finishes.

## How it works

- `index.html` contains the canvas, styles, and controls.
- `closet.js` handles the inventory, gestures, camera, and animation loop.
- `fabric.js` runs a fixed-step cloth simulation. The shoulder and waist attachment points stay pinned while the rest of each mesh responds to motion.
- `hardware.js` builds the rail, hooks, hangers, and denim clips.
- `render.js` shades the garments and renders the floor reflections with WebGL.
- `software.js` draws the same meshes on a 2D canvas when WebGL is unavailable.

To swap a print, replace its WebP image in `assets/` with a transparent, front-facing garment of similar proportions. Keep the filename or update its entry in the `inventory` array in `closet.js`.
