import { createTechnologyEffects, technologyLayers } from './technology-layers.js';
import { buildVehicleExterior } from './vehicle-exterior.js';
import { applyPanelPalette } from './panel-materials.js';
import { buildSurfacePanels } from './surface-panels.js';
import { SCENE_SIZING } from './scene-sizing.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Application envelopes use complete source geometry or conforming surface tessellations.
export function createAdaptiveSystem({scene, domeRoot, onApplicationView}) {
  const root = new THREE.Group(); scene.add(root); root.visible = false;
  const habitat = new THREE.Group(); root.add(habitat);
  const originalHabitat = new THREE.Group(); habitat.add(originalHabitat);
  let fullDomeLoaded=false,originalPanelMaterial=null;
  const detail = new THREE.Group(); root.add(detail);
  const fittings = new THREE.Group(); habitat.add(fittings);
  const surfacePanels=new THREE.Group();habitat.add(surfacePanels);
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const layers = [];
  const mat = (color, extra={}) => new THREE.MeshStandardMaterial({color,roughness:.4,metalness:.25,...extra});
  const palette = {ROOFTOP:0x8ad7d7, WINTER:0xe8e1cf, PARK:0xb1c79c, HIGHWAY:0xb4c6ce};
  let mode = 'ROOFTOP', active = false, view = 'home', selected = null, selectedAt = 0;
  let lastTime = 0;
  const shape = new THREE.Shape();
  for(let k=0;k<6;k++){const a=k*Math.PI/3+Math.PI/6;const x=Math.cos(a),y=Math.sin(a);k?shape.lineTo(x,y):shape.moveTo(x,y)}
  shape.closePath();
  function mesh(geometry,material,x,y,z,parent=fittings){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m}
  function disposeGroup(group){group.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())});group.clear()}
  function fit(type){
    disposeGroup(fittings);
    const s=SCENE_SIZING[type],w=s.halfWidth,d=s.halfDepth,h=s.height;
    const dark=mat(0x152d35),warm=mat(0xd2bb8a);
    if(type==='HIGHWAY'){
      buildVehicleExterior(mesh,s);
    }else if(type==='PARK'){
      mesh(new THREE.BoxGeometry(w*2+.4,.18,d*2+.4),warm,0,.02,0);
      const entrance=new THREE.Shape();entrance.moveTo(-w*.52,.15);entrance.lineTo(0,h*.75);entrance.lineTo(w*.52,.15);entrance.closePath();
      mesh(new THREE.ShapeGeometry(entrance),mat(0x183c3c,{side:THREE.DoubleSide}),0,0,d+.02);
      const ridge=mesh(new THREE.CylinderGeometry(.055,.055,d*2+.3,8),dark,0,h+.15,0);ridge.rotation.x=Math.PI/2;
    }else{
      if(type==='WINTER'){
        const insulation=mesh(new THREE.SphereGeometry(w*.87,48,24,0,Math.PI*2,0,Math.PI/2),mat(0x798980),0,0,0);
        insulation.scale.y=h/w;

      }
      mesh(new THREE.CylinderGeometry(w+.05,w+.05,.25,80),dark,0,-.04,0);
      mesh(new THREE.CylinderGeometry(w*.97,w*.97,.06,80),mat(0xa99b86),0,.08,0);
      mesh(new THREE.BoxGeometry(1.25,2.4,.2),mat(0x23414b),0,1.25,d*.94);
      mesh(new THREE.BoxGeometry(.9,1.35,.22),mat(0xe8c689,{emissive:0x9d6b24,emissiveIntensity:.5}),0,1.55,d*.94+.12);
    }
  }
  function setMode(type){
    mode=type;
    disposeGroup(surfacePanels);
    buildSurfacePanels(surfacePanels,type,originalPanelMaterial);
    fit(type);
  }
  setMode('ROOFTOP');

  detail.position.set(0, 2.3, 0);
  detail.rotation.set(-.1, -.2, 0);
  detail.scale.setScalar(1.2);
  const layerIds = ['SOLAR', 'AIR', 'INSULATION', 'DAYLIGHT', 'CONNECTION', 'RAINWATER'];
  const layerColors = [0x91d8db, 0x75bcc8, 0xdec690, 0x94c9d8, 0x437680, 0x4cabc2];
  function hexPlate(depth,color,opacity=1){const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.035,bevelThickness:.02,bevelSegments:2,steps:1});g.translate(0,0,-depth/2);return new THREE.Mesh(g,mat(color,{transparent:opacity<1,opacity,side:THREE.DoubleSide,depthWrite:opacity===1}))}
  for(let i=0;i<layerIds.length;i++){
    const g=new THREE.Group();g.userData.layer=i;detail.add(g);
    if(i===0){
      const positions=[],indices=[];
      positions.push(0,0,.5);
      for(let j=0;j<6;j++){let a=j*Math.PI/3+Math.PI/6;positions.push(Math.cos(a),Math.sin(a),0)}
      for(let j=0;j<6;j++)indices.push(0,j+1,(j+1)%6+1);
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
      const cap=new THREE.Mesh(geo,mat(layerColors[i],{transparent:true,opacity:.78,side:THREE.DoubleSide}));g.add(cap);g.userData.cap=cap;
      g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xc2ffff})));
    }else if(i===1||i===4||i===5){
      const outer=new THREE.Shape();for(let k=0;k<6;k++){let a=k*Math.PI/3+Math.PI/6;k?outer.lineTo(Math.cos(a),Math.sin(a)):outer.moveTo(Math.cos(a),Math.sin(a))}outer.closePath();
      const hole=new THREE.Path();for(let k=5;k>=0;k--){let a=k*Math.PI/3+Math.PI/6;k===5?hole.moveTo(Math.cos(a)*.88,Math.sin(a)*.88):hole.lineTo(Math.cos(a)*.88,Math.sin(a)*.88)}hole.closePath();outer.holes.push(hole);
      const frame=new THREE.Mesh(new THREE.ExtrudeGeometry(outer,{depth:i===1?.22:.12,bevelEnabled:false}),mat(layerColors[i],{transparent:i===1,opacity:i===1?.45:1}));g.add(frame);
      if(i===1){const air=hexPlate(.01,layerColors[i],.1);g.add(air)}
    }else{g.add(hexPlate(i===2?.18:.05,layerColors[i],i===3?.3:1));}
    if(i===2){for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++){const px=x*.23,py=y*.26+(x%2)*.13;if(Math.hypot(px,py)>.77)continue;const honey=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({length:6},(_,j)=>new THREE.Vector3(px+Math.cos(j*Math.PI/3)*.125,py+Math.sin(j*Math.PI/3)*.125,.11))),new THREE.LineBasicMaterial({color:0x8b774e}));g.add(honey)}}
    g.scale.setScalar(1.8);layers.push(g);
  }
  const effects = createTechnologyEffects(detail, shape);
  const information = document.createElement('div');
  information.id = 'technology-info';
  information.hidden = true;
  information.innerHTML = '<p aria-live="polite"></p><label hidden><span></span><select></select></label>';
  document.querySelector('#modes').after(information);
  const description = information.querySelector('p');
  const optionLabel = information.querySelector('label');
  const optionSelect = information.querySelector('select');
  const controls = document.createElement('section');
  controls.id = 'adaptive-controls';
  controls.hidden = true;
  controls.innerHTML = '<div class="control-heading"><span id="adaptive-label">CONSTRUCTION</span><span class="live-dot">LIVE MODEL</span></div><div id="layer-controls"><button id="show-all-layers" class="thermal-toggle" aria-pressed="true">ALL LAYERS</button></div><div id="context-controls"><div id="form-name"></div><p id="form-description"></p><div class="form-tags" id="form-tags"></div><p class="concept-note">CONCEPT PROTOTYPE. Thermal performance is not engineering-validated.</p></div>';
  document.body.appendChild(controls);
  const allLayers = controls.querySelector('#show-all-layers');
  allLayers.onclick = () => selectFunction(null);

  //1.9 version
  const formInfo = {
    ROOFTOP: [
      'ARCHITECTURAL POTENTIAL',
      'Set within a live-scanned Toronto streetscape, ADAPT reimagines the spherical observation pod of the CN Tower with a modular hexagonal envelope. This concept shows how the material could extend beyond compact shelters to become part of premium architecture and defining urban landmarks.',
      ['SHARED SPACE', 'GLASS ENVELOPE', 'METAL FRAME']
    ],

    WINTER: [
      'EXTREME ADAPTABILITY',
      'When winter conditions make outdoor recreation difficult, ADAPT transforms its enclosed pod into a warm, beach-inspired retreat. By creating an indoor environment tailored to specific activities, it allows people to enjoy experiences such as gardening, exercise, and relaxation beyond their usual season. Rather than simply recreating nature, ADAPT provides the conditions and atmosphere needed to keep these activities accessible throughout the year.',
      ['ENCLOSED FORM', 'INSULATED LINING']
    ],

    PARK: [
      'EASE OF USE',
      'ADAPT can also take the form of a compact, easy-to-use shelter for parks and outdoor settings. Its modular components are designed to be assembled into a practical enclosed space, offering a flexible place to rest, gather, or take part in activities away from permanent buildings.',
      ['A-FRAME', 'TILED ENVELOPE']
    ],

    HIGHWAY: [
      'VERSATILITY',
      'Integrated with a mobile base, ADAPT can become a transportable living or recreation space. The same modular envelope can travel between locations and support different uses along the way, showing how the system can move beyond fixed architecture and adapt to life on the road.',
      ['DRIVING CAB', 'MODULAR REAR SHELL']
    ]
  };




  function selectFunction(key) {
    selected = key;
    selectedAt = performance.now();
    document.body.dataset.layerView = key ?? 'all';
    allLayers.setAttribute('aria-pressed', String(!key));
    effects.show(key);
    information.hidden = !key;
    description.textContent = key ? technologyLayers[key][1] : '';
    const options = key === 'DAYLIGHT' ? ['Clear', 'Diffused', 'Shaded']
      : key === 'AIR' ? ['Low', 'Medium', 'High'] : [];
    optionLabel.hidden = options.length === 0;
    if (options.length) {
      optionLabel.firstElementChild.textContent = key === 'DAYLIGHT' ? 'Panel state' : 'Ventilation speed';
      optionSelect.replaceChildren(...options.map(value => new Option(value)));
      optionSelect.onchange = () => {
        if (key === 'DAYLIGHT') effects.setDaylight(optionSelect.value);
        else effects.setAir(optionSelect.value);
      };
      optionSelect.onchange();
    }
    document.querySelectorAll('#modes [aria-pressed]').forEach(button => {
      const active = button.dataset.action === key;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (key) effects.tick(key, reducedMotion.matches && key === 'CONNECTION' ? 2 : 0);
  }
  function context(type){
    setMode(type);
    document.body.dataset.applicationView='exterior';
    onApplicationView?.(mode);
    document.getElementById('form-name').textContent=formInfo[type][0];document.getElementById('form-description').textContent=formInfo[type][1];document.getElementById('form-tags').replaceChildren(...formInfo[type][2].map(t=>{const el=document.createElement('span');el.textContent=t;return el}));
  }
  function setView(next){
    selectFunction(null);
    if(next!=='applications')delete document.body.dataset.applicationView;
    if(next!=='structure')delete document.body.dataset.layerView;
    view=next;active=next==='structure'||next==='applications';root.visible=active;domeRoot.visible=!active;
    habitat.visible=next==='applications';detail.visible=next==='structure';controls.hidden=!active;
    document.getElementById('layer-controls').hidden=next!=='structure';document.getElementById('context-controls').hidden=next!=='applications';
    document.getElementById('adaptive-label').textContent=next==='structure'?'CONSTRUCTION':'ENVIRONMENT ADAPTATION';
    if(next==='applications')context(mode);
  }
  function layerOffset(index) {
    if (selected === layerIds[index]) return 0;
    if (selected) return -.84 - index * .12;
    return .68 - index * .27;
  }

  function layerBounds() {
    const bounds = new THREE.Box3();
    detail.updateWorldMatrix(true, false);
    for (const [index, layer] of layers.entries()) {
      const position = new THREE.Vector3(0, 0, layerOffset(index));
      const matrix = new THREE.Matrix4().compose(position, layer.quaternion, layer.scale)
        .premultiply(detail.matrixWorld);
      layer.traverse(object => {
        if (!object.geometry) return;
        object.geometry.computeBoundingBox();
        object.updateMatrix();
        bounds.union(object.geometry.boundingBox.clone().applyMatrix4(matrix.clone().multiply(object.matrix)));
      });
    }
    const featureBounds = effects.bounds(selected);
    if (featureBounds) bounds.union(featureBounds);
    return bounds;
  }
  function tick(now){
    const dt=Math.min(.05,(now-lastTime)/1000||.016);lastTime=now;
    if(!active)return;
    detail.visible = view === 'structure';
    if(view==='applications'){


      //1.7 version
      // ROOFTOP 使用独立的 CN Tower 模型
      habitat.visible =
      mode !== 'ROOFTOP' &&
      mode !== 'WINTER';


      const showOriginal =
        mode === 'WINTER' && fullDomeLoaded;

      const sizing = SCENE_SIZING[mode];

      originalHabitat.scale.set(
        sizing.halfWidth / 5,
        sizing.height / 4.9,
        sizing.halfDepth / 5
      );

      surfacePanels.visible = !showOriginal;
      originalHabitat.visible = showOriginal;
 
    }else{


      const time = reducedMotion.matches ? (selected === 'CONNECTION' ? 2 : 0)
        : Math.max(0, (now - selectedAt) / 1000);
      effects.tick(selected, time);
      layers.forEach((layer, index) => {
        const emphasized = selected === layerIds[index];
        const offset = layerOffset(index);
        layer.position.z = reducedMotion.matches ? offset : THREE.MathUtils.damp(layer.position.z, offset, 8, dt);
        layer.traverse(object => {
          if (object.userData.selectionOutline) object.visible = emphasized;
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            if (!material) continue;
            material.userData.originalAppearance ??= {
              opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite
            };
            const appearance = material.userData.originalAppearance;
            const faded = Boolean(selected && !emphasized);
            material.opacity = faded ? Math.min(.16, appearance.opacity) : appearance.opacity;
            const transparent = faded || appearance.transparent;
            if (material.transparent !== transparent) {
              material.transparent = transparent;
              material.needsUpdate = true;
            }
            material.depthWrite = !faded && appearance.depthWrite;
          }
        });
      });
    }
  }
  // The three supplied Blender parts keep their evaluated Solidify / Array geometry.
  // Two proposed environmental layers supplement this source assembly.
  let sourceLoaded=false;
  async function loadSourceModule(){
    const gltf=await new GLTFLoader().loadAsync('./public/models/single-module.glb');
    gltf.scene.updateMatrixWorld(true);
    const sourceParts=new Map();
    gltf.scene.traverse(object=>{if(object.isMesh)sourceParts.set(object.name,object)});
    const mappings=[['Dome_Frame009',4],['Dome_Frame010',0],['Dome_Frame012',3]];
    let paneMaterial=null;
    const cloneMaterial=material=>Array.isArray(material)?material.map(m=>m.clone()):material.clone();
    for(const [name,layerIndex] of mappings){
      const original=sourceParts.get(name)||[...sourceParts.values()].find(m=>m.name.replaceAll('.','')===name);
      if(!original)throw new Error('Missing source part '+name);
      const geometry=original.geometry.clone().applyMatrix4(original.matrixWorld);
      geometry.computeBoundingBox();geometry.translate(...geometry.boundingBox.getCenter(new THREE.Vector3()).negate().toArray());
      geometry.rotateX(Math.PI/2);geometry.rotateY(-.25);geometry.computeBoundingBox();
      const size=geometry.boundingBox.getSize(new THREE.Vector3());geometry.scale(2/Math.max(size.x,size.y),2/Math.max(size.x,size.y),2/Math.max(size.x,size.y));
      const group=layers[layerIndex];disposeGroup(group);
      group.add(new THREE.Mesh(geometry,cloneMaterial(original.material)));
      const selectionOutline=new THREE.LineSegments(new THREE.EdgesGeometry(geometry,35),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.65}));
      selectionOutline.userData.selectionOutline=true;selectionOutline.visible=false;group.add(selectionOutline);
      if(layerIndex===0){
        paneMaterial=original.material;
      }
    }
    originalPanelMaterial=paneMaterial;
    disposeGroup(surfacePanels);buildSurfacePanels(surfacePanels,mode,originalPanelMaterial);
    sourceLoaded=true;
    window.dispatchEvent(new Event('adapt-module-ready'));
    controls.querySelector('.live-dot').textContent='BLENDER SOURCE';
  }
  loadSourceModule().catch(error=>{console.error('Source module could not load:',error);controls.querySelector('.live-dot').textContent='CONCEPT FALLBACK'});
  new GLTFLoader().loadAsync('./public/models/source-dome.glb').then(gltf=>{
    const model=gltf.scene;
    model.traverse(o=>{if(o.isMesh&&o.name.toLowerCase().includes('panels'))applyPanelPalette(o)});
    const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3());
    model.scale.setScalar(10/Math.max(size.x,size.z));
    const normalized=new THREE.Box3().setFromObject(model),center=normalized.getCenter(new THREE.Vector3());
    model.position.set(-center.x,-normalized.min.y,-center.z);
    originalHabitat.add(model);fullDomeLoaded=true;
  }).catch(error=>console.error('Original complete dome could not load:',error));
  return {setView,context,tick,selectFunction,root,detail,layerBounds,mode:()=>mode,sourceLoaded:()=>sourceLoaded,refitView:()=>onApplicationView?.(mode)};
}
