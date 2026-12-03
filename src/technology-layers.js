import * as THREE from 'three';

export const technologyLayers = {
  SOLAR: ['Solar Energy Layer', 'Photovoltaic cells turn sunlight into electricity for storage, lighting and ventilation.'],
  RAINWATER: ['Rainwater Cycle Layer', 'Roof runoff flows through a gutter, filter and storage tank for irrigation and cleaning.'],
  INSULATION: ['Thermal Insulation Layer', 'The amber interior and blue exterior show where the insulated cassette slows heat loss.'],
  DAYLIGHT: ['Adaptive Daylight Layer', 'Change the shade to see how panel transmission, light spread and indoor brightness respond.'],
  AIR: ['Air and Environment Layer', 'Fresh air enters through a low intake and leaves through a higher vent. Change the fan speed to see how the air spreads through the room.'],
  CONNECTION: ['Structural Connection Layer', 'Adjacent hexagons dock at shared joints that carry power, water and control signals.']
};

export function createTechnologyEffects(parent, shape) {
  const scenes = {};
  const updates = {};
  for (const key of Object.keys(technologyLayers)) {
    scenes[key] = new THREE.Group();
    scenes[key].visible = false;
    parent.add(scenes[key]);
  }
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: THREE.DoubleSide
  });
  function add(group, geometry, color, position, opacity) {
    const object = new THREE.Mesh(geometry, basic(color, opacity));
    object.position.copy(position);
    group.add(object);
    return object;
  }
  const box = (group, color, x, y, z, w, h, d) =>
    add(group, new THREE.BoxGeometry(w, h, d), color, v(x, y, z));
  function flow(group, points, color, count, arrows = false) {
    const curve = new THREE.CatmullRomCurve3(points.map(point => v(...point)), false, 'centripetal');
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: .55 })));
    const geometry = arrows ? new THREE.ConeGeometry(.065, .24, 5) : new THREE.SphereGeometry(.065, 10, 8);
    const particles = Array.from({length: count}, () => add(group, geometry, color, v(0, 0, 0)));
    const up = v(0, 1, 0);
    return (time, speed = 1) => particles.forEach((particle, index) => {
      const t = (time * speed * .31 + (index + .5) / count) % 1;
      curve.getPointAt(t, particle.position);
      if (arrows) particle.quaternion.setFromUnitVectors(up, curve.getTangentAt(t));
    });
  }

  const solar = scenes.SOLAR;
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
    if (Math.abs(x) + Math.abs(y) > 3) continue;
    box(solar, 0x79b8f3, x * .5, y * .48, 1.17, .46, .44, .065);
    box(solar, 0x203f72, x * .5, y * .48, 1.215, .41, .39, .035);
  }
  box(solar, 0x49a990, 2.05, -.9, 1.23, .48, .67, .2);
  box(solar, 0xc3ffe3, 2.05, -.5, 1.23, .19, .12, .15);
  const sunlight = [-.85, 0, .85].map(x => flow(solar,
    [[x - .55, 2, 2.6], [x, .3, 1.32]], 0xffd66e, 3, true));
  const electricity = flow(solar, [[.1, .2, 1.3], [1.3, .2, 1.32], [2.05, -.35, 1.35], [2.05, -.9, 1.35]], 0xffe58a, 6);
  updates.SOLAR = t => { sunlight.forEach(ray => ray(t)); electricity(t); };

  const rain = scenes.RAINWATER;
  box(rain, 0x729eaa, 0, 1.38, .96, 2.45, .12, .23);
  box(rain, 0x97c7c8, 1.78, .8, .9, .38, .42, .38);
  add(rain, new THREE.CylinderGeometry(.34, .34, .82, 18), 0x438caf, v(1.78, -.03, .9), .75);
  box(rain, 0x847652, 1, -1.4, .9, .7, .22, .5);
  for (const x of [.8, 1, 1.2]) add(rain, new THREE.SphereGeometry(.14), 0x99d672, v(x, -1.13, .9));
  const drops = [-.9, -.3, .3, .9].map(x => flow(rain, [[x, 2.5, .96], [x, 1.44, .96]], 0x83e7ff, 4));
  const runoff = flow(rain, [[-1.13, 1.48, .96], [1.45, 1.43, .96], [1.78, .84, 1.14],
    [1.78, -.25, 1.24], [1.72, -1.02, 1.08], [1, -1.23, .94]], 0x6bd8ff, 11);
  updates.RAINWATER = t => { drops.forEach(drop => drop(t, 1.4)); runoff(t); };

  const insulation = scenes.INSULATION;
  add(insulation, new THREE.ShapeGeometry(shape), 0x549ce8, v(0, 0, .78), .24).scale.setScalar(1.9);
  add(insulation, new THREE.ShapeGeometry(shape), 0xff923d, v(0, 0, -.78), .26).scale.setScalar(1.9);
  const warm = [-.85, 0, .85].map(y => flow(insulation, [[1.9, y, -1.4], [1.35, y, -.72], [1, y, -.22]], 0xffa55e, 4, true));
  const loss = flow(insulation, [[1, 0, .25], [1.4, 0, .8], [1.75, 0, 1.4]], 0x89c9ff, 2, true);
  updates.INSULATION = t => { warm.forEach(ray => ray(t)); loss(t, .28); };

  const daylight = scenes.DAYLIGHT;
  const shade = add(daylight, new THREE.ShapeGeometry(shape), 0x6d94b9, v(0, 0, .53), .18);
  shade.scale.setScalar(1.66);
  const glow = add(daylight, new THREE.CircleGeometry(1, 40), 0xffe3a0, v(0, 0, -1.37), .68);
  const beam = add(daylight, new THREE.CylinderGeometry(.22, 1.1, 2.8, 24, 1, true), 0xffe5a3, v(0, 0, -.15), .24);
  beam.rotation.x = Math.PI / 2;
  const daylightValues = {Clear: [.2, .7, 1, .28], Diffused: [.5, .43, 1.45, .17], Shaded: [.92, .12, .57, .06]};

  const air = scenes.AIR;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) box(air, 0x88aab0, sign * 1.42, sign * .65 + i * .1, .93, .45, .05, .12);
  }
  const airSettings = {Low: [.68, .15], Medium: [1.2, .5], High: [1.95, .95]};
  const airPatterns = {};
  for (const [setting, [speed, spread]] of Object.entries(airSettings)) {
    const group = new THREE.Group();
    air.add(group);
    const paths = [0, .23, .46].map((y, index) => flow(group,
      [[-2.2, -.78 + y, 1.12], [-1.4, -.62 + y, 1], [-.55, -.34 + y + (index - 1) * spread, 1.02],
        [.48, -.18 + y + (index - 1) * spread, 1.08], [1.44, .64 + y, 1.04], [2.25, .79 + y, 1.39]],
      0x87f7d4, 5, true));
    airPatterns[setting] = {group, paths, speed};
  }
  let airSetting = 'Low';
  for (const [setting, pattern] of Object.entries(airPatterns)) pattern.group.visible = setting === airSetting;
  updates.AIR = t => {
    const {paths, speed} = airPatterns[airSetting];
    paths.forEach((path, index) => path(t + index * .3, speed));
  };

  const connection = scenes.CONNECTION;
  const neighbors = [1, -1].map(sign => {
    const group = new THREE.Group();
    connection.add(group);
    const panel = add(group, new THREE.ShapeGeometry(shape), 0x74b6be, v(0, 0, 0), .33);
    panel.scale.setScalar(1.8);
    const vertices = Array.from({length: 6}, (_, index) => {
      const angle = index * Math.PI / 3 + Math.PI / 6;
      return v(1.8 * Math.cos(angle), 1.8 * Math.sin(angle), .02);
    });
    group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(vertices),
      new THREE.LineBasicMaterial({color: 0xa2ddd8})));
    group.position.x = sign * 4.7;
    return {group, sign};
  });
  const connections = [0xffcf68, 0x73dcff, 0xb7a9ff].map((color, index) => {
    const y = -.34 + index * .34;
    for (const x of [-1.57, 1.57]) box(connection, color, x, y, .42, .19, .18, .18);
    return flow(connection, [[-3.1, y, .43], [0, y, .43], [3.1, y, .43]], color, 7);
  });
  updates.CONNECTION = t => {
    neighbors.forEach(({group, sign}, index) => {
      group.position.x = sign * THREE.MathUtils.lerp(4.7, 1.8 * Math.sqrt(3),
        THREE.MathUtils.smoothstep(t, index * .57, 1.25 + index * .57));
    });
    connections.forEach(path => path(t));
  };

  return {
    show(key) {
      for (const [id, group] of Object.entries(scenes)) group.visible = id === key;
      if (key === 'CONNECTION') neighbors.forEach(({group, sign}) => { group.position.x = sign * 4.7; });
    },
    setDaylight(value) {
      const [opacity, light, spread, transmission] = daylightValues[value];
      shade.material.opacity = opacity;
      glow.material.opacity = light;
      glow.scale.set(spread, spread, 1);
      beam.material.opacity = transmission;
      beam.scale.set(spread, 1, spread);
    },
    setAir(value) {
      airSetting = value;
      for (const [setting, pattern] of Object.entries(airPatterns)) pattern.group.visible = setting === value;
    },
    tick(key, seconds) { updates[key]?.(seconds); },
    bounds(key) { return scenes[key] ? new THREE.Box3().setFromObject(scenes[key]) : null; }
  };
}
