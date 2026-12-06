// API publique du noyau. Les autres dossiers n'importent QUE ce fichier (jamais un fichier interne).
// Types documentés en JSDoc (@typedef) : voir plus bas (le contrat détaillé est dans docs/CONTRACT.md).
export { boot } from './boot.js';
export { createEventBus } from './events.js';
// Réglages et sauvegarde : exportés pour le menu principal (menu/menu.js) et les pages annexes (demandes 2-1 et 9-1-export-createsave).
export { createSettings } from './settings.js';
export { createSave } from './save.js';
export { API_VERSION } from './api-version.js';
// Couleurs : règle unique de Road World (voir color.js et docs/requests/1-chef-couleurs.md).
export { color, setColor, colorArray, toScreenHex } from './color.js';

/**
 * Déclare un jeu (voir docs/CONTRACT.md §2). À exporter par défaut depuis games/<id>/game.js.
 * @param {GameDefinition} def
 * @returns {GameDefinition}
 */
export function defineGame(def) {
  for (const k of ['id', 'title', 'init', 'update']) if (!def[k]) throw new Error('defineGame : « ' + k + ' » manquant');
  return def;
}

/**
 * @typedef {Object} GameDefinition
 * @property {string} id  identifiant du jeu (clé de sauvegarde « roadworld.<id> »)
 * @property {string} title
 * @property {(ctx:Ctx)=>any} [register]  appelée AVANT le chargement des assets : c'est ici qu'on enregistre les manifestes (ctx.loader.register(manifest, import.meta.url))
 * @property {string[]} [assets]  ids du manifeste, chargés derrière l'écran de chargement (ils doivent avoir été enregistrés par register)
 * @property {Object<string,string[]>} [bindings]  { action: [touches] } (voir Input)
 * @property {number} [saveSchema]  version du format de sauvegarde (défaut 1)
 * @property {Object<number,(old:object)=>object>} [saveMigrations]  { 2: ancien => nouveau, … }
 * @property {(ctx:Ctx)=>any} init
 * @property {()=>void} [start]
 * @property {(dt:number)=>void} update  dt = 1/60 constant ; jamais appelé en pause
 * @property {(alpha:number)=>void} [render]  alpha ∈ [0,1[ pour interpoler
 */

/**
 * @typedef {Object} Ctx  Contexte créé par boot(), passé à game.init(ctx) et aux createXxx(ctx, …).
 * @property {string} apiVersion
 * @property {object} THREE  Three.js r128 (global window.THREE)
 * @property {object} renderer  THREE.WebGLRenderer unique (sortie sRGB, ombres PCF)
 * @property {object} scene
 * @property {object} camera  peut changer : ctx.setCamera(cam) ; relis-le, ne le garde pas
 * @property {HTMLCanvasElement} canvas
 * @property {HTMLElement} container
 * @property {{on:(name:string,fn:Function)=>(()=>void), off:(name:string,fn:Function)=>void, emit:(name:string,payload?:any)=>void}} events
 * @property {Settings} settings
 * @property {Save} save  sauvegarde du jeu en cours (disponible dans init)
 * @property {Input} input
 * @property {Loader} loader
 * @property {Perf} perf
 * @property {Audio} audio
 * @property {Origin} origin
 * @property {Gpu} gpu
 * @property {object} ui  interface (mission 2) : hud, pause, loading, toast, modal, banknote, gameOver
 * @property {(hex:number|string)=>object} color  voir color.js
 * @property {boolean} debug  ?debug dans l'URL
 * @property {boolean} paused
 * @property {{now:number, dt:number, scale:number}} time  temps de simulation (pas fixe 1/60)
 * @property {(...args:any[])=>void} log
 * @property {(camera:object)=>void} setCamera
 * @property {()=>void} pause
 * @property {()=>void} resume
 * @property {()=>void} quitToMenu
 * @property {()=>void} requestRender  à appeler si tu modifies la scène PENDANT la pause (sinon le décor n'y est redessiné qu'une fois par seconde)
 */

/**
 * @typedef {Object} Settings  Réglages communs aux trois jeux (roadworld.settings.v1), toujours validés.
 * @property {(key:string)=>any} get
 * @property {(key:string, value:any)=>void} set  émet settings:change {key, value}
 * @property {()=>object} all
 * @property {()=>void} reset
 * @property {()=>object} defaults
 * @property {()=>void} flush
 * Clés : quality ('auto'|'low'|'medium'|'high'), resolutionScale (0.5–1), fpsCap (30|60|0), volume {master,music,sfx},
 * showFps, reducedMotion, language, keybinds { jeu: { action: [touches] } }.
 */

/**
 * @typedef {Object} Save  Sauvegarde du jeu en cours (roadworld.<id>), copie de secours automatique.
 * @property {(key:string, fallback?:any)=>any} get
 * @property {(key:string)=>boolean} has
 * @property {(key:string, value:any)=>void} set
 * @property {(key:string, fn:(old:any)=>any, fallback?:any)=>void} update
 * @property {()=>boolean} flush
 * @property {()=>string} export
 * @property {(json:string)=>void} import  lève une Error en français si le fichier ne convient pas
 * @property {()=>boolean} restoreBackup
 * @property {()=>void} clear
 * @property {()=>{recovered:boolean, newerThanGame:boolean, error:string, bytes:number}} status
 */

/**
 * @typedef {Object} Input  Entrées par actions (voir input.js).
 * @property {(map:Object<string,string[]>)=>void} bind
 * @property {(action:string, keys:string[], silent?:boolean)=>void} rebind  mémorisé dans settings.keybinds
 * @property {(action?:string)=>void} resetBindings
 * @property {(action:string)=>boolean} down
 * @property {(action:string)=>boolean} pressed  front montant depuis la dernière étape
 * @property {(neg:string, pos:string)=>number} axis  -1..1 (analogique avec une manette)
 * @property {(action:string)=>number} analog  0..1
 * @property {(cb:(key:string)=>void)=>(()=>void)} listen  capture la prochaine touche (réassignation)
 * @property {()=>Array<{action:string,label:string,keys:string[],pad:string}>} describe
 * @property {(el?:HTMLElement)=>void} lockPointer
 * @property {()=>void} unlockPointer
 * @property {boolean} pointerLocked
 * @property {boolean} gamepadConnected
 * @property {{x:number,y:number,dx:number,dy:number,buttons:number}} mouse
 */

/**
 * @typedef {Object} Loader  Chargeur de ressources par manifeste (voir loader.js).
 * @property {(manifest:Object<string,{type:'gltf'|'texture'|'json'|'audio',url:string,data?:boolean}>, baseUrl?:string)=>void} register
 * @property {(ids:string[], onProgress?:(p:number,id:string)=>void)=>Promise<void>} load
 * @property {(id:string)=>any} get
 * @property {(id:string)=>object|null} gltf  copie (géométries et matériaux partagés avec le cache)
 * @property {(id:string)=>object[]} animations
 * @property {(object3D:object, camera?:object, options?:{scene?:object, shadows?:boolean})=>void} warm
 * @property {(objects:object[], camera?:object, onProgress?:(p:number)=>void)=>Promise<void>} warmMany
 * @property {(key:string, factory:()=>any)=>any} shared
 * @property {(size?:number)=>object} radialGradient
 * @property {(id:string)=>void} dispose
 * @property {()=>void} disposeAll
 */

/**
 * @typedef {Object} Perf  Performances (voir perf.js).
 * @property {string} quality  'low' | 'medium' | 'high' (palier en cours)
 * @property {boolean} auto
 * @property {number} resolutionScale
 * @property {{pixelRatio:number,shadowMapSize:number,shadowDistance:number,viewDistance:number,density:number,particles:number,maxCars:number,maxPeople:number}} tier
 * @property {{fps:number,frameMs:number,drawCalls:number,triangles:number,geometries:number,textures:number}} stats
 * @property {(q:'auto'|'low'|'medium'|'high')=>void} setQuality
 * @property {(fn:()=>(boolean|void), priority?:number)=>(()=>void)} schedule  fn renvoie true pour être rappelée ; la valeur renvoyée annule
 * @property {number} pending
 */

/**
 * @typedef {Object} Audio  Audio procédural (voir audio.js). Rien ne sonne avant un premier geste du joueur.
 * @property {(id:string, opts?:{volume?:number,rate?:number,bus?:'sfx'|'music',intensity?:number,delay?:number})=>boolean} play
 * @property {(freq?:number, dur?:number, opts?:object)=>boolean} beep
 * @property {(opts?:{volume?:number})=>{set:(speed01:number,throttle01:number)=>void, stop:()=>void}} engine
 * @property {(id:string, opts?:{volume?:number,fade?:number})=>boolean} music
 * @property {(fade?:number)=>void} stopMusic
 * @property {()=>void} unlock
 * @property {boolean} ready
 */

/**
 * @typedef {Object} Origin  Origine flottante : monde = scène + décalage (voir origin.js).
 * @property {number} x  décalage en X
 * @property {number} z  décalage en Z
 * @property {number} step  distance de recentrage (1000 m)
 * @property {(x:number, z:number)=>boolean} update  position de SCÈNE du joueur ; true si recentrage (émet world:rebase {dx,dz})
 * @property {(x:number, z:number, out?:{x:number,z:number})=>{x:number,z:number}} toScene  monde → scène
 * @property {(x:number, z:number, out?:{x:number,z:number})=>{x:number,z:number}} toWorld  scène → monde
 * @property {(objects:object|object[], payload:{dx:number,dz:number})=>void} shift
 * @property {()=>void} reset
 */

/**
 * @typedef {Object} Gpu  Résultat de la détection du GPU (voir gpu.js).
 * @property {string} renderer
 * @property {string} vendor
 * @property {boolean} integrated
 * @property {boolean} software  rendu logiciel (très lent)
 * @property {'low'|'medium'|'high'} tier  palier de départ conseillé
 */
