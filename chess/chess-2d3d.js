/* 3D-looking pieces on the flat 2D board, plus a standout 2D/3D view button.
   Load after chess-polish.js. The board itself never tilts or moves. */
(function () {
  // Shading shared by every piece: light from the upper left, darker to the right
  const grad = (id, stops) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2=".35">` +
    stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('') +
    `</linearGradient>`;

  document.body.insertAdjacentHTML('beforeend',
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>` +
    grad('pc3dW', [[0, '#e8d9b5'], [.3, '#fffdf6'], [.65, '#e9d6a8'], [1, '#a88a55']]) +
    grad('pc3dB', [[0, '#35343d'], [.3, '#85838f'], [.65, '#34333b'], [1, '#0b0b0e']]) +
    `</defs></svg>`);

  const css = document.createElement('style');
  css.textContent = `
    #flat button span { position: relative }

    /* contact shadow where the piece stands */
    #flat button span::before {
      content: "";
      position: absolute;
      left: 14%; right: 8%; bottom: 3%; height: 20%;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgba(0,0,0,.55), transparent);
    }

    #flat button span svg {
      position: relative;
      height: 94%;
      transform: translateY(-4%);
      stroke-width: 1;
    }

    /* stacked shadows give each piece a solid side edge */
    #flat .w svg {
      fill: url(#pc3dW);
      stroke: #5c4522;
      filter: drop-shadow(1px 1px 0 #9c7f4c) drop-shadow(1px 1px 0 #76592c)
              drop-shadow(2px 4px 3px rgba(0,0,0,.4));
    }
    #flat .b svg {
      fill: url(#pc3dB);
      stroke: #b9b7c6;
      filter: drop-shadow(1px 1px 0 #1b1a20) drop-shadow(1px 1px 0 #050506)
              drop-shadow(2px 4px 3px rgba(0,0,0,.45));
    }

    /* the chosen piece is picked up; the board stays put */
    #flat button.sel span svg { transform: translateY(-11%) }

    /* view button: flat gold with a double ring, unlike the bevelled buttons */
    body main#game #dim {
      background: #ffd23f !important;
      color: #2a1c00 !important;
      border: 2px solid #2a1c00 !important;
      box-shadow: 0 0 0 3px #fff, 0 0 0 5px #ffd23f !important;
    }
    body main#game #dim:active,
    body main#game #dim.pressed { background: #e6b400 !important }
    body main#game #dim:focus-visible { outline: 3px solid var(--user); outline-offset: 6px }
  `;
  document.head.append(css);
})();
