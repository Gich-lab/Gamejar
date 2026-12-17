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

  // Premium board frame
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

  // Glowing marker around the selected piece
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

  // Identify existing chess pieces
  function identify(group) {
    const p = game.get(group.userData.square);

    if (p) {
      group.userData.type = p.type;
      group.userData.color = p.color;
    }
  }

  pieces.children.forEach(identify);

  // Smooth movement and capture animations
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

    // Captured pieces shrink and fade away
    oldPieces
      .filter(old => !used.has(old))
      .forEach(old => {
        if (reduced) return;

        const ghost = old.clone(true);

        ghost.traverse(obj => {
          if (obj.isMesh) {
            obj.material = obj.material.clone();
            obj.material.transparent = true;
            obj.material.depthWrite = false;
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

  // Preserve the existing draw() logic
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

  // Theme-responsive frame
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

  // Animation and rendering
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const t = clock.getElapsedTime();

    // Animate piece movement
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

    // Animate captured pieces
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];

      const p = Math.min(
        1,
        (now - g.started) / 230
      );

      g.group.scale.setScalar(1 - p * 0.85);

      g.group.traverse(obj => {
        if (obj.isMesh) {
          obj.material.opacity = 1 - p;
        }
      });

      if (p >= 1) {
        scene.remove(g.group);

        g.group.traverse(obj => {
          if (obj.isMesh) {
            obj.material.dispose();
          }
        });

        ghosts.splice(i, 1);
      }
    }
    /*
    // Bright green glow at the top of the selected chess piece
    if (!scene.userData.pieceGlow) {
      const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ff66,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      });
    
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 20, 16),
        glowMaterial
      );
    
      glow.visible = false;
      scene.add(glow);
      scene.userData.pieceGlow = glow;
    }
    
    const pieceGlow = scene.userData.pieceGlow;
    
    if (selected) {
      const piece = pieces.children.find(
        p => p.userData.square === selected
      );
    
      if (piece) {
        const box = new THREE.Box3().setFromObject(piece);
        const top = new THREE.Vector3();
    
        box.getCenter(top);
        top.y = box.max.y + 0.06;
    
        pieceGlow.position.copy(top);
        pieceGlow.visible = true;
        pieceGlow.material.opacity = reduced
          ? 0.9
          : 0.8 + 0.2 * Math.sin(t * 3);
      } else {
        pieceGlow.visible = false;
      }
    } else {
      pieceGlow.visible = false;
    }*/

    // Soft green halo above the selected chess piece
    if (!scene.userData.pieceGlow) {

      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;

      const ctx = canvas.getContext('2d');

      const gradient = ctx.createRadialGradient(
        64, 64, 2,
        64, 64, 64
      );

      gradient.addColorStop(0, 'rgba(0,255,100,0.95)');
      gradient.addColorStop(0.2, 'rgba(0,255,100,0.65)');
      gradient.addColorStop(0.5, 'rgba(0,255,100,0.2)');
      gradient.addColorStop(1, 'rgba(0,255,100,0)');

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);

      const texture = new THREE.CanvasTexture(canvas);

      const glowMaterial = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });

      const glow = new THREE.Sprite(glowMaterial);

      glow.scale.set(0.65, 0.65, 1);
      glow.visible = false;
      glow.renderOrder = 10;

      scene.add(glow);
      scene.userData.pieceGlow = glow;
    }

    const pieceGlow = scene.userData.pieceGlow;

    if (selected) {

      const piece = pieces.children.find(
        p => p.userData.square === selected
      );

      if (piece) {

        // Update world coordinates, including animated movement
        piece.updateWorldMatrix(true, true);

        const box = new THREE.Box3().setFromObject(piece);
        const top = new THREE.Vector3();

        box.getCenter(top);

        // Position the halo just above the piece
        top.y = box.max.y + 0.06;

        pieceGlow.position.copy(top);

        pieceGlow.material.opacity = reduced
          ? 0.9
          : 0.7 + 0.3 * Math.sin(t * 3);

        pieceGlow.visible = true;

      } else {
        pieceGlow.visible = false;
      }

    } else {
      pieceGlow.visible = false;
    }    
    
    // Highlight selected piece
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

    // Subtle glow on legal destination squares
    tiles.forEach(tile => {
      if (legalSquares.includes(tile.userData.square)) {
        tile.material.emissiveIntensity = reduced
          ? 1.2
          : 1.1 + 0.2 * Math.sin(t * 3);
      } else {
        tile.material.emissiveIntensity = 0.5;
      }
    });

    renderer.render(scene, camera);
  });
})();
