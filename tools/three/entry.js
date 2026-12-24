// The parts of three.js (MIT licence, https://threejs.org) that the game uses, bundled by bundle.sh into
// src/vendor/three.min.js as one script that sets globalThis.THREE.
// (left out on purpose: shadow maps, bones in the graphics card and the ready-made passes. See the head of src/gfx.js)
export {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Color, FogExp2, HemisphereLight, DirectionalLight, PointLight,
  BufferGeometry, BufferAttribute, Float32BufferAttribute, Uint16BufferAttribute, Uint32BufferAttribute, InstancedMesh, Mesh, Group, Object3D, Points,
  MeshBasicMaterial, MeshToonMaterial, ShaderMaterial,
  CanvasTexture, Texture, DataTexture,
  ConeGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, CircleGeometry, TorusGeometry, LatheGeometry, ExtrudeGeometry, ShapeGeometry,
  Shape, Path, CatmullRomCurve3,
  Matrix3, Matrix4, Vector2, Vector3, Vector4, Quaternion, Euler, Box3, Sphere, Frustum, MathUtils,
  SRGBColorSpace, LinearSRGBColorSpace, NoToneMapping, CustomToneMapping,
  DoubleSide, FrontSide, BackSide, AdditiveBlending, NormalBlending, MultiplyBlending, NearestFilter, LinearFilter, RepeatWrapping, ClampToEdgeWrapping,
  EqualStencilFunc, IncrementStencilOp, ShaderChunk, WebGLRenderTarget, HalfFloatType, UnsignedByteType, RGBAFormat, RGFormat, DynamicDrawUsage,
} from 'three';
export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
