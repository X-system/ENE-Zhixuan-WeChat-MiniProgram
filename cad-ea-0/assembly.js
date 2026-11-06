// R89: shared runtime matches the accepted R88 CAD review; source packets remain unchanged.
const base = require('./assembly-base');
const span = (a, b) => Array.from({length: b - a + 1}, (_, i) => a + i);
const pistons = [827, 860];
const pistonHeads = [826, 829, 830, 859, 862, 863];
const extensions = [852, 1117];
const collars = [851, 881];
const cylinders = [...span(820, 847), ...span(853, 880)].filter(id => !pistons.includes(id) && !pistonHeads.includes(id));
const motor = [...span(907, 1025), 1028, 1029, 1033];
const cast = {color: [.455, .47, .485], material: 'paint', roughness: .36};
const steel = {color: [.82, .85, .88], material: 'steel', roughness: .18};
const seated = [base.mountSeat, 0, 0];
const carriage = [base.injectionOffset, 0, 0];
const affected = new Set([...base.mounts, ...extensions, ...collars, ...pistons, ...pistonHeads, ...cylinders, ...motor]);
const hiddenPistonLength = .18;

function groups(input) {
  const output = [];
  for (const group of input) {
    if (!group.ids) { output.push(...base.groups([group])); continue; }
    const remaining = group.ids.filter(id => !affected.has(id));
    if (remaining.length) output.push(...base.groups([{...group, ids: remaining}]));
    const add = (role, ids, finish, offset, moves = false) => {
      const selected = group.ids.filter(id => ids.includes(id));
      if (selected.length) output.push({...group, key: group.key + '-' + role,
        tag: group.tag || group.key, ids: selected, finish, assemblyOffset: offset,
        mechanicalRole: role, carriageTravel: moves});
    };
    add('platen-mount-seated', base.frontMounts, cast, seated);
    add('platen-mount', base.mounts.filter(id => !base.frontMounts.includes(id)), cast);
    add('fixed-extension-seated', [852], cast);
    add('fixed-extension', [1117], cast);
    add('fixed-extension-collar', collars, cast);
    add('steel-piston', pistons, steel);
    // The red-box head and its rings seat on the inner end of the anchored rod.
    // They share the rod's pose, rather than the sliding cylinder's pose.
    add('piston-head', pistonHeads, cast, [hiddenPistonLength, 0, 0]);
    add('travel-cylinder-body', cylinders, cast, carriage, true);
    add('review-motor', motor, {color: [.50, .525, .55], material: 'paint', roughness: .39}, carriage, true);
  }
  return output;
}

function reshapeOnce(v, startShift, endShift, endMargin = .025) {
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < v.length; i += 6) { low = Math.min(low, v[i]); high = Math.max(high, v[i]); }
  const a = low + .025, b = high - endMargin;
  if (b <= a) throw new Error('Unexpected stroke mesh bounds');
  const s = 1 + (endShift - startShift) / (b - a);
  for (let i = 0; i < v.length; i += 6) {
    const x = v[i];
    if (x <= a) v[i] += startShift;
    else if (x >= b) v[i] += endShift;
    else { v[i] = a + startShift + (x - a) * s; v[i + 3] /= s; }
  }
}

function finishMesh(node, vertices) {
  if (node.mechanicalRole === 'fixed-extension-seated') {
    // Match the adjusted front clevis on this side, leaving the rod-end joint at its original X.
    reshapeOnce(vertices, base.mountSeat, 0);
  } else if (node.mechanicalRole === 'steel-piston') {
    // The outer end is anchored to the fixed extension. Add insertion only inside the moving cylinder.
    // No per-frame stretch or axial motion of this rod; the gland slides along it.
    // Shift the entire head seat rigidly with the head, preserving its fit and profile.
    reshapeOnce(vertices, 0, hiddenPistonLength, .12);
  } else if (node.mechanicalRole === 'review-motor') {
    // Preserve normal directions and detail; lift only the darkest baked occlusion on the casing.
    for (let i = 3; i < vertices.length; i += 6) {
      const ao = Math.hypot(vertices[i], vertices[i + 1], vertices[i + 2]);
      if (ao > .01 && ao < .68) for (let j = 0; j < 3; j++) vertices[i + j] *= .68 / ao;
    }
  } else base.finishMesh(node, vertices);
}

module.exports = {...base, groups, finishMesh, pistons, pistonHeads, extensions, collars, cylinders, motor, hiddenPistonLength};
