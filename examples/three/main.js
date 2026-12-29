import { objectOf } from "@johnmorrisdotca/tatemono-towers/three";
import * as THREE from "three";

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("scene"), antialias: true });
const scene = new THREE.Scene();
scene.add(objectOf("eiffel-tower", "light"), new THREE.HemisphereLight("#e4ecfa", "#8c7d68", 2.3));
const sun = new THREE.DirectionalLight("#fff1da", 4);
sun.position.set(-200, 400, 300);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000);
camera.position.set(500, 200, 500);
camera.lookAt(0, 165, 0);
renderer.render(scene, camera);
