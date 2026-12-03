# Where does the energy go? — Maxwell's equations portfolio

Derivations and five interactive figures that follow the Poynting vector,
**S = E × B / μ₀**, through a wire, a capacitor, an antenna, coupled loops and
an eddy-current brake.

Live site: https://sef1002.github.io/em/

## Layout

```
index.html              contents page
wire.html               F1  energy into a wire
capacitor.html          F2  energy into a charging capacitor
antenna.html            F3  radiating dipole
induction.html          F4  coupled loops
eddy_currents.html      F5  moving plate in a magnetic patch
chapters/section1-7     written sections
assets/em.css           shared stylesheet (light and dark)
assets/sim-core.js      canvas, play loop, drawing helpers, elliptic integrals, contours
assets/wire.js ...      one script per figure
assets/site.js          footer year and "try it" buttons
```

No build step: open `index.html`, or serve the folder with any static server.
Equations are rendered by MathJax from a CDN, so they need an internet connection.

## What each figure checks

| Figure | Two numbers that should agree |
| --- | --- |
| Wire | ∮S·dA and I²R |
| Capacitor | flux of S through the rim and dU/dt of ½CV² |
| Antenna | cycle-averaged flux through a small and a large sphere (equal to 1/3π in the figure's units) |
| Coupled loops | flux of S into the load loop and ½I₂²R |
| Eddy currents | integrated J²/σ and F·v |

## Colour key

E red · B blue · S amber · current violet — the same in every figure.
