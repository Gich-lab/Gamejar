
/*
 * Premium 3D Chess enhancements
 *
 * Load after the main Chess script and before theme.js.
 *
 * Uses the existing THREE, scene, tiles, frame, pieces,
 * game, draw, renderer, applyTheme, and 3D camera.
 *
 * No changes to chess.js or game rules.
 */

(() => {
  'use strict';

  const reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const duration = reduced ? 0 : 280;
  const ease = t => 1 - Math.pow(1 - t, 3);

  const clock = new THREE.Clock();
  const animations = [];
  const ghosts = [];

  let lastFen = game.fen();
  let legalSquares = [];

  // Soft studio lighting, satin ceramic pieces,
  // and a subtle metallic finish.
  scene.add(new THREE.AmbientLight(0xffffff, 0.18));

  const fill = new THREE.DirectionalLight(0xd6f4ff, 0.34);
  fill.position.set(-5, 7, -4);
  scene.add(fill);

  white.metalness = 0.14;
  white.roughness = 0.27;

  black.metalness = 0.24;
  black.roughness = 0.32;

  white.needsUpdate = black.needsUpdate = true;

  // Rounded, lightly beveled tile geometry
  // shared by all 64 squares.
  const s = new THREE.Shape();
  const r = 0.065;
  const h = 0.455;

  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);

  const tileGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 3,
    steps: 1
  });

  tileGeo.rotateX(-Math.PI / 2);

  tiles.forEach(tile => {
    tile.geometry = tileGeo;
    tile.material.metalness = 0.12;
    tile.material.roughness = 0.38;
    tile.material.needsUpdate = true;
  });

  // Premium board frame.
  frame.geometry = new THREE.BoxGeometry(9.25, 0.46, 9.25);

  frame.material.metalness = 0.34;
  frame.material.roughness = 0.34;
  frame.material.needsUpdate = true;

  const trimMaterial = new THREE.MeshStandardMaterial({
    color: 0xc3a36a,
    metalness: 0.65,
    roughness: 0.3
  });

  const rails = [
    [0, -0.005, 4.12, 8.32, 0.11, 0.075],
    [0, -0.005, -4.12, 8.32, 0.11, 0.075],
    [4.12, -0.005, 0, 0.075, 0.11, 8.32],
    [-4.12, -0.005, 0, 0.075, 0.11, 8.32]
  ];

  rails.forEach(([x, y, z, w, ht, d]) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(w, ht, d),
      trimMaterial
    );

    rail.position.set(x, y, z);
    rail.receiveShadow = true;
    scene.add(rail);
  });

  // Glowing marker around the selected piece's square.
  const marker = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.023, 8, 40),
    new THREE.MeshBasicMaterial({
      color: 0x54f3b0,
      transparent: true,
      opacity: 0.7,
      depthWrite: false
    })
  );

  marker.rotation.x = -Math.PI / 2;
  marker.position.y = 0.07;
  marker.visible = false;

  scene.add(marker);

  // Legal destination indicators.
  // Ring colours are determined by the actual tile material,
  // so they automatically adapt to the active board theme.
  const moveIndicators = new Map();

  const moveCycle = 3.2;

  // Determine whether a tile is visually bright or dark.
  // Three.js material colours are evaluated in linear RGB.
  function getTileLuminance(tile) {
    const material = Array.isArray(tile.material)
      ? tile.material[0]
      : tile.material;

    if (!material || !material.color) {
      return 0;
    }

    const color = material.color;

    return (
      0.2126 * color.r +
      0.7152 * color.g +
      0.0722 * color.b
    );
  }

  // Bright cells get black rings.
  // Dark cells get white rings.
  function getMoveRingColor(tile) {
    return getTileLuminance(tile) > 0.35
      ? 0x000000
      : 0xffffff;
  }

  function createMoveIndicator(tile) {
    const square = tile.userData.square;

    const box = new THREE.Box3().setFromObject(tile);
    const center = new THREE.Vector3();

    box.getCenter(center);

    const indicator = new THREE.Group();

    indicator.position.set(
      center.x,
      box.max.y + 0.025,
      center.z
    );

    const rings = [];

    for (let i = 0; i < 2; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: getMoveRingColor(tile),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      });

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.46, 64),
        material
      );

      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 10;
      ring.userData.phaseOffset = i * 0.5;

      indicator.add(ring);
      rings.push(ring);
    }

    indicator.userData.rings = rings;
    indicator.userData.tile = tile;

    scene.add(indicator);
    moveIndicators.set(square, indicator);

    return indicator;
  }

  function updateMoveIndicators(t) {
    const activeSquares = new Set(legalSquares);

    tiles.forEach(tile => {
      const square = tile.userData.square;

      if (!activeSquares.has(square)) return;

      const indicator =
        moveIndicators.get(square) ||
        createMoveIndicator(tile);

      indicator.visible = true;

      // Re-read the current tile colour every frame.
      // This also handles changes made by theme.js.
      const ringColor = getMoveRingColor(tile);

      indicator.userData.rings.forEach(ring => {
        ring.material.color.setHex(ringColor);

        if (reduced) {
          ring.scale.setScalar(0.65);
          ring.material.opacity = 0.55;
          return;
        }

        const phase = (
          (t / moveCycle) + ring.userData.phaseOffset
        ) % 1;

        // Expand from the centre towards the cell edges.
        const expansion = 0.10 + phase * 0.90;

        ring.scale.setScalar(expansion);

        // Fade gradually as the ring expands.
        ring.material.opacity = 0.72 * (1 - phase);
      });
    });

    // Hide indicators for squares that are no longer legal.
    moveIndicators.forEach((indicator, square) => {
      if (!activeSquares.has(square)) {
        indicator.visible = false;
      }
    });
  }

  // Identify existing chess pieces.
  function identify(group) {
    const p = game.get(group.userData.square);

    if (p) {
      group.userData.type = p.type;
      group.userData.color = p.color;
    }
  }

  pieces.children.forEach(identify);

  // Smooth movement and capture animations.
  function animateChange(oldPieces, nextPieces) {
    const used = new Set();
    const retained = new Set();

    nextPieces.forEach(group => {
      const p = game.get(group.userData.square);
      if (!p) return;

      group.userData.type = p.type;
      group.userData.color = p.color;

      const same = oldPieces.find(old =>
        !used.has(old) &&
        old.userData.square === group.userData.square &&
        old.userData.type === p.type &&
        old.userData.color === p.color
      );

      if (same) {
        used.add(same);
        retained.add(same);
      }
    });

    nextPieces.forEach(group => {
      const p = game.get(group.userData.square);
      if (!p) return;

      const already = oldPieces.some(old =>
        retained.has(old) &&
        old.userData.square === group.userData.square &&
        old.userData.type === p.type &&
        old.userData.color === p.color
      );

      if (already) return;

      const candidates = oldPieces.filter(old =>
        !used.has(old) &&
        old.userData.color === p.color &&
        (
          old.userData.type === p.type ||
          (
            old.userData.type === 'p' &&
            ['q', 'r', 'b', 'n'].includes(p.type)
          )
        )
      );

      candidates.sort((a, b) =>
        a.position.distanceToSquared(group.position) -
        b.position.distanceToSquared(group.position)
      );

      const source = candidates[0];
      if (!source) return;

      used.add(source);

      const target = group.position.clone();
      group.position.copy(source.position);

      animations.push({
        group,
        from: source.position.clone(),
        to: target,
        started: performance.now(),
        duration
      });
    });

    // Captured pieces shrink and fade away.
    oldPieces
      .filter(old => !used.has(old))
      .forEach(old => {
        if (reduced) return;

        const ghost = old.clone(true);

        ghost.traverse(obj => {
          if (obj.isMesh) {
            obj.material = Array.isArray(obj.material)
              ? obj.material.map(m => {
                  const material = m.clone();
                  material.transparent = true;
                  material.depthWrite = false;
                  return material;
                })
              : obj.material.clone();

            if (!Array.isArray(obj.material)) {
              obj.material.transparent = true;
              obj.material.depthWrite = false;
            }
          }
        });

        ghost.position.copy(old.position);
        scene.add(ghost);

        ghosts.push({
          group: ghost,
          started: performance.now()
        });
      });
  }

  // Preserve the existing draw() logic.
  const originalDraw = draw;

  draw = function () {
    const changed = game.fen() !== lastFen;
    const oldPieces = changed ? [...pieces.children] : [];

    originalDraw();

    legalSquares = selected
      ? game.moves({
          square: selected,
          verbose: true
        }).map(m => m.to)
      : [];

    if (changed) {
      animations.length = 0;

      animateChange(
        oldPieces,
        [...pieces.children]
      );

      lastFen = game.fen();
    } else {
      pieces.children.forEach(identify);
    }
  };

  // Theme-responsive frame.
  const originalApplyTheme = applyTheme;

  applyTheme = function () {
    originalApplyTheme();

    const accent = getComputedStyle(document.body)
      .getPropertyValue('--accent')
      .trim() || '#c3a36a';

    try {
      trimMaterial.color
        .set(accent)
        .lerp(new THREE.Color('#c3a36a'), 0.65);
    } catch (e) {
      trimMaterial.color.set('#c3a36a');
    }
  };

  // Soft green glow across the entire selected piece.
  // Uses a translucent duplicate so the original material
  // and appearance remain unchanged.
  const pieceGlow = new THREE.Group();

  pieceGlow.visible = false;
  pieceGlow.renderOrder = 10;

  scene.add(pieceGlow);

  let glowSource = null;
  let glowPiece = null;

  function disposeGlowPiece() {
    if (!glowPiece) return;

    pieceGlow.remove(glowPiece);

    glowPiece.traverse(obj => {
      if (obj.isMesh && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    glowPiece = null;
    glowSource = null;
  }

  function styleGlowMaterial(material) {
    const green = new THREE.Color(0x75ffad);

    if (material.color) {
      material.color.lerp(green, 0.28);
    }

    if (material.emissive) {
      material.emissive.set(0x00ff66);
      material.emissiveIntensity = 0.4;
    }

    material.transparent = true;
    material.opacity = 0.28;
    material.depthWrite = false;

    // Helps prevent surface flickering between
    // the original piece and its glowing duplicate.
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -1;

    material.needsUpdate = true;
  }

  function createGlowPiece(piece) {
    disposeGlowPiece();

    glowPiece = piece.clone(true);

    // The outer group follows the source's world transform.
    // Reset the duplicate's root transform to avoid applying
    // the original position twice.
    glowPiece.position.set(0, 0, 0);
    glowPiece.rotation.set(0, 0, 0);
    glowPiece.scale.set(1, 1, 1);

    glowPiece.traverse(obj => {
      if (!obj.isMesh || !obj.material) return;

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(material => {
          const clone = material.clone();
          styleGlowMaterial(clone);
          return clone;
        });
      } else {
        obj.material = obj.material.clone();
        styleGlowMaterial(obj.material);
      }
    });

    pieceGlow.add(glowPiece);
    glowSource = piece;
  }

  function updatePieceGlow(t) {
    if (!selected) {
      pieceGlow.visible = false;
      return;
    }

    const piece = pieces.children.find(
      p => p.userData.square === selected
    );

    if (!piece) {
      pieceGlow.visible = false;
      return;
    }

    // Rebuild the duplicate if the selected piece has changed.
    if (glowSource !== piece || !glowPiece) {
      createGlowPiece(piece);
    }

    // Update world coordinates, including animated movement.
    piece.updateWorldMatrix(true, true);

    // Follow the complete world transform of the original piece.
    piece.matrixWorld.decompose(
      pieceGlow.position,
      pieceGlow.quaternion,
      pieceGlow.scale
    );

    // Gentle breathing effect.
    const pulse = reduced
      ? 0.30
      : 0.22 + 0.10 * (
          0.5 + 0.5 * Math.sin(t * 2.2)
        );

    const emissivePulse = reduced
      ? 0.4
      : 0.3 + 0.18 * (
          0.5 + 0.5 * Math.sin(t * 2.2)
        );

    glowPiece.traverse(obj => {
      if (!obj.isMesh || !obj.material) return;

      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];

      materials.forEach(material => {
        material.opacity = pulse;

        if (material.emissive) {
          material.emissiveIntensity = emissivePulse;
        }
      });
    });

    pieceGlow.visible = true;
  }

  // Animation and rendering.
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const t = clock.getElapsedTime();

    // Animate piece movement.
    for (let i = animations.length - 1; i >= 0; i--) {
      const a = animations[i];

      const p = a.duration
        ? Math.min(1, (now - a.started) / a.duration)
        : 1;

      a.group.position.lerpVectors(
        a.from,
        a.to,
        ease(p)
      );

      a.group.position.y =
        Math.sin(Math.PI * p) * 0.13;

      if (p >= 1) {
        animations.splice(i, 1);
      }
    }

    // Animate captured pieces.
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];

      const p = Math.min(
        1,
        (now - g.started) / 230
      );

      g.group.scale.setScalar(1 - p * 0.85);

      g.group.traverse(obj => {
        if (!obj.isMesh || !obj.material) return;

        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];

        materials.forEach(material => {
          material.opacity = 1 - p;
        });
      });

      if (p >= 1) {
        scene.remove(g.group);

        g.group.traverse(obj => {
          if (!obj.isMesh || !obj.material) return;

          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => m.dispose());
          } else {
            obj.material.dispose();
          }
        });

        ghosts.splice(i, 1);
      }
    }

    // Update the selected-piece glow.
    updatePieceGlow(t);

    // Highlight selected piece's square.
    if (selected) {
      const f = 'abcdefgh'.indexOf(selected[0]);
      const rank = Number(selected[1]);

      marker.position.set(
        f - 3.5,
        0.075,
        3.5 - (rank - 1)
      );

      marker.visible = true;

      marker.material.opacity = reduced
        ? 0.65
        : 0.52 + 0.18 * Math.sin(t * 3);

    } else {
      marker.visible = false;
    }

    // Animated legal destination indicators.
    // Ring colours automatically follow the active theme.
    updateMoveIndicators(t);

    renderer.render(scene, camera);
  });

})();
