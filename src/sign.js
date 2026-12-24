import * as THREE from 'three';

/** Two-line label as a flat mesh, not a sprite, so it also appears in the headset. */
export function makeSign(title, detail, width = 0.94) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(16,20,26,0.92)';
  g.beginPath(); g.roundRect(4, 4, 632, 152, 22); g.fill();
  g.strokeStyle = '#e89b52'; g.lineWidth = 4; g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#fff';
  g.font = 'bold 56px -apple-system, "Segoe UI", sans-serif';
  g.fillText(title, 320, 70, 600);
  g.fillStyle = '#cfd4d8';
  g.font = '44px -apple-system, "Segoe UI", sans-serif';
  g.fillText(detail, 320, 126, 600);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
}
